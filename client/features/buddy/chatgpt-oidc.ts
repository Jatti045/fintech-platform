import { toByteArray } from "base64-js";
import { BuddyError } from "./types";

export const OPENAI_ISSUER = "https://auth.openai.com";
export const RESPONSES_RESOURCE = "https://api.openai.com/v1";
export const CHATGPT_PLAN_SCOPE = "chatgpt.tokens.use.direct";
export const SCOPES = `openid profile email offline_access resource.invoke ${CHATGPT_PLAN_SCOPE}`;
export const CALLBACK_PATH = "/fundleaf/chatgpt/callback";
export const INITIAL_CLIENT_ID = "dynamic_agent_client";
export const clientIdIsValid = (id: string) => /^oaiapp_[a-zA-Z0-9_-]{1,160}$/.test(id);

export function parseCallback(target: string, state: string, registeredClient: string | null) {
  if (!target.startsWith(`${CALLBACK_PATH}?`) || target.includes("#") || target.length > 8192) {
    throw new BuddyError("connect");
  }
  const fields = new URLSearchParams(target.slice(CALLBACK_PATH.length + 1));
  const single = (name: string) => {
    const values = fields.getAll(name);
    if (values.length > 1) throw new BuddyError("connect");
    return values[0] ?? null;
  };
  const issuer = single("iss");
  if (single("state") !== state || (issuer !== null && issuer !== OPENAI_ISSUER)) {
    throw new BuddyError("connect");
  }
  const error = single("error");
  if (error) throw new BuddyError(error === "access_denied" ? "cancelled" : "connect");
  const code = single("code");
  const issued = single("client_id");
  const clientId = registeredClient ?? issued;
  if (!code || !clientId || !clientIdIsValid(clientId) || (issued && issued !== clientId)) {
    throw new BuddyError("connect");
  }
  return { code, clientId };
}

export type IdentityKey = {
  kty: string;
  kid: string;
  alg?: string;
  use?: string;
  key_ops?: string[];
  n: string;
  e: string;
};

type VerifySignature = (n: string, e: string, input: string, signature: string) => Promise<boolean>;
const BASE64URL = /^[A-Za-z0-9_-]+$/;

function decodeSection(encoded: string) {
  const base64 = encoded.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
  const bytes = toByteArray(padded);
  return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
}

export async function verifyIdentity(
  idToken: string,
  keys: IdentityKey[],
  clientId: string,
  nonce: string,
  verifySignature: VerifySignature,
  now = Math.floor(Date.now() / 1_000),
): Promise<{ subject: string; email?: string }> {
  try {
    const parts = idToken.split(".");
    if (idToken.length > 24_000 || parts.length !== 3 || parts.some((part) => !BASE64URL.test(part))) {
      throw new BuddyError("connect");
    }
    const [header, payload, signature] = parts;
    const { alg, kid, crit } = decodeSection(header);
    if (alg !== "RS256" || typeof kid !== "string" || crit !== undefined) throw new BuddyError("connect");
    const matching = keys.filter((key) =>
      key.kid === kid && key.kty === "RSA" && (!key.alg || key.alg === "RS256")
      && (!key.use || key.use === "sig") && (!key.key_ops || key.key_ops.includes("verify"))
      && typeof key.n === "string" && key.n.length <= 684 && BASE64URL.test(key.n)
      && typeof key.e === "string" && key.e.length <= 6 && BASE64URL.test(key.e));
    if (matching.length !== 1 || !await verifySignature(matching[0].n, matching[0].e, `${header}.${payload}`, signature)) {
      throw new BuddyError("connect");
    }

    const claims = decodeSection(payload);
    const audience = typeof claims.aud === "string" ? [claims.aud] : claims.aud;
    if (claims.iss !== OPENAI_ISSUER || !Array.isArray(audience) || !audience.includes(clientId)
      || audience.some((entry: unknown) => typeof entry !== "string")
      || ((audience.length > 1 || claims.azp !== undefined) && claims.azp !== clientId)
      || claims.nonce !== nonce || typeof claims.sub !== "string" || !claims.sub || claims.sub.length > 256
      || !Number.isSafeInteger(claims.exp) || claims.exp <= now - 5
      || !Number.isSafeInteger(claims.iat) || claims.iat > now + 5
      || (claims.nbf !== undefined && (!Number.isSafeInteger(claims.nbf) || claims.nbf > now + 5))) {
      throw new BuddyError("connect");
    }
    return {
      subject: claims.sub,
      email: claims.email_verified === true && typeof claims.email === "string"
        ? claims.email.slice(0, 254)
        : undefined,
    };
  } catch {
    throw new BuddyError("connect");
  }
}
