type AmountFilter = {
  min: number | null;
  max: number | null;
  error: string | null;
};

function parseBound(input: string): number | null {
  const value = input.trim();
  if (!value) return null;
  // Accept unsigned or signed amounts with a dot or comma decimal separator.
  // Group separators are excluded so e.g. 1,000 cannot be read as one dollar.
  if (!/^[+-]?(?:\d+(?:[.,]\d{0,2})?|[.,]\d{1,2})$/.test(value)) return NaN;
  return Number(value.replace(",", "."));
}

export function parseAmountFilter(minimum: string, maximum: string): AmountFilter {
  const min = parseBound(minimum);
  const max = parseBound(maximum);
  const valueError = "Enter a valid amount with up to two decimal places and no thousands separator.";
  if (min !== null && !Number.isFinite(min)) {
    return { min: null, max: null, error: "Minimum amount: " + valueError };
  }
  if (max !== null && !Number.isFinite(max)) {
    return { min: null, max: null, error: "Maximum amount: " + valueError };
  }
  if (min !== null && max !== null && min > max) {
    return { min: null, max: null, error: "Minimum amount must be less than or equal to maximum amount." };
  }
  return { min, max, error: null };
}
