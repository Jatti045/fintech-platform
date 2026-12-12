import { parseAmountFilter } from "@/utils/transaction/amountFilter";

test.each([
  ["", "   ", null, null],
  ["0", "0", 0, 0],
  [" -12,50 ", "25.75", -12.5, 25.75],
  ["", ",25", null, 0.25],
])("parses minimum %s and maximum %s consistently", (minimum, maximum, min, max) => {
  expect(parseAmountFilter(minimum, maximum)).toEqual({ min, max, error: null });
});

test.each(["letters", "Infinity", "0x20", "1e3", "1,000", "$25", "1 000,00"])(
  "rejects malformed or ambiguous amount %s",
  (value) => {
    expect(parseAmountFilter(value, "50")).toEqual({
      min: null, max: null, error: expect.stringMatching(/^Minimum amount:/),
    });
  },
);

test("rejects inverted ranges and identifies malformed maximum", () => {
  expect(parseAmountFilter("50", "10")).toMatchObject({ min: null, max: null, error: expect.stringMatching(/less than/) });
  expect(parseAmountFilter("1", "bad")).toMatchObject({ min: null, max: null, error: expect.stringMatching(/^Maximum amount:/) });
});
