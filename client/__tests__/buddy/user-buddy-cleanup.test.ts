import apiClient from "@/config/apiClient";
import { userAPI } from "@/api/user";
import { revokeBuddyForSessionEnd } from "@/features/buddy/credentials";
import { getSessionIdentity, invalidateSession } from "@/utils/session";

jest.mock("@/config/apiClient", () => ({ __esModule: true, default: jest.fn() }));
jest.mock("@/utils/session", () => ({ getSessionIdentity: jest.fn(), invalidateSession: jest.fn() }));
jest.mock("@/features/buddy/credentials", () => ({ revokeBuddyForSessionEnd: jest.fn() }));

const identity = { userId: "fundleaf-user", token: "synthetic", generation: 8 };
const request = jest.mocked(apiClient);
const revoke = jest.mocked(revokeBuddyForSessionEnd);
const invalidate = jest.mocked(invalidateSession);

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(getSessionIdentity).mockResolvedValue(identity);
  request.mockResolvedValue({ data: { success: true, message: "Account deleted" } });
  revoke.mockResolvedValue(false);
});

it("continues deletion and reports unconfirmed OpenAI revocation if OpenAI is offline", async () => {
  await expect(userAPI.deleteAccount(identity.userId)).resolves.toMatchObject({
    success: true, buddyRevocationUnconfirmed: true,
  });
  expect(request).toHaveBeenCalledWith(expect.objectContaining({
    method: "DELETE", url: "/users/fundleaf-user", expectedSessionGeneration: identity.generation,
  }));
  expect(revoke).toHaveBeenCalledWith(identity.userId, identity.generation);
  expect(invalidate).toHaveBeenCalledWith(identity);
  expect(request.mock.invocationCallOrder[0]).toBeLessThan(revoke.mock.invocationCallOrder[0]);
  expect(revoke.mock.invocationCallOrder[0]).toBeLessThan(invalidate.mock.invocationCallOrder[0]);
});

it("preserves a ChatGPT grant and session when account deletion fails", async () => {
  request.mockResolvedValueOnce({ data: { success: false, message: "Deletion failed" } });
  await expect(userAPI.deleteAccount(identity.userId)).resolves.toMatchObject({ success: false });
  expect(revoke).not.toHaveBeenCalled();
  expect(invalidate).not.toHaveBeenCalled();
});

it("revokes device grants during explicit sign-out before clearing their encrypted storage", async () => {
  revoke.mockResolvedValueOnce(true);
  await expect(userAPI.logout()).resolves.toEqual({ buddyRevocationUnconfirmed: false });
  expect(revoke).toHaveBeenCalledWith(identity.userId, identity.generation);
  expect(invalidate).toHaveBeenCalledWith(identity);
  expect(revoke.mock.invocationCallOrder[0]).toBeLessThan(invalidate.mock.invocationCallOrder[0]);
});
