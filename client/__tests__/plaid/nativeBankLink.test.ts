import { openBankLink, type NativeBankLink, type PreparedBankLink } from "@/features/banking/nativeBankLink";

function fakeNative() {
  let callbacks: Parameters<PreparedBankLink["open"]>[1] | undefined;
  const open = jest.fn(async (_token: string, value: NonNullable<typeof callbacks>) => {
    callbacks = value;
  });
  const native: NativeBankLink = { prepare: () => ({ open }) };
  return { native, open, get callbacks() { return callbacks!; } };
}

test("a new link exchanges the token exactly once, even when exit follows success", async () => {
  const fake = fakeNative();
  const exchange = jest.fn();
  const cancel = jest.fn();

  await openBankLink(fake.native, async () => "link", () => true, exchange, cancel);
  await fake.callbacks.success("one-time-token");
  fake.callbacks.exit();
  await fake.callbacks.success("duplicate");

  expect(fake.open).toHaveBeenCalledWith("link", expect.anything(), expect.any(Function));
  expect(exchange).toHaveBeenCalledTimes(1);
  expect(exchange).toHaveBeenCalledWith("one-time-token");
  expect(cancel).not.toHaveBeenCalled();
});

test("repair completes once and does not require an exchange token", async () => {
  const fake = fakeNative();
  const repair = jest.fn();
  await openBankLink(fake.native, async () => "repair-token", () => true, () => repair("connection"), jest.fn());
  await fake.callbacks.success("");
  expect(repair).toHaveBeenCalledWith("connection");
});

test("cancellation and auth changes discard stale callbacks", async () => {
  const fake = fakeNative();
  const exchange = jest.fn();
  const cancel = jest.fn();
  let current = true;

  await openBankLink(fake.native, async () => "link", () => current, exchange, cancel);
  fake.callbacks.exit();
  await fake.callbacks.success("late");
  expect(exchange).not.toHaveBeenCalled();
  expect(cancel).toHaveBeenCalledTimes(1);

  await openBankLink(fake.native, async () => "repair", () => current, exchange, cancel);
  current = false;
  await fake.callbacks.success("after-logout");
  fake.callbacks.exit();
  expect(exchange).not.toHaveBeenCalled();
  expect(cancel).toHaveBeenCalledTimes(1);

  fake.open.mockClear();
  await openBankLink(fake.native, async () => "never open", () => current, exchange, cancel);
  expect(fake.open).not.toHaveBeenCalled();
});
