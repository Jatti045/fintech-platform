"""Synthetic review fixtures. Decimal proposal is not a production rounding policy."""
from decimal import Decimal
from math import isfinite
from json import dumps

for raw, scale, accepted in [
    ("0", 2, True), ("-0.01", 2, False), ("1.005", 2, False),
    ("123.45", 2, True), ("123.456", 3, True), ("100.1", 0, False),
    ("9007199254740993", 2, False), ("0.30000000000000004", 2, False)
]:
    legacy = float(raw)
    amount = Decimal(raw)
    exact = (isfinite(legacy) and amount >= 0 and
             Decimal(str(legacy)) == amount and
             amount == amount.quantize(Decimal(1).scaleb(-scale)))
    assert exact == accepted
    print(raw, scale, "legacy", legacy >= 0, "proposed", exact)

# Illustrative response size. Excludes tuple/index overhead and compression.
sample = dumps(dict(success=True, message="Transaction created", data=dict(
    id="a"*36, userId="b"*36, budgetId="c"*36, name="Synthetic purchase",
    category="Food", amount=52.31, originalCurrency="CAD", originalAmount=52.31,
    date="2026-02-01T00:00:00Z", type="EXPENSE")))
print("Bytes per snapshot", len(sample.encode()))
print("Annual raw bytes", (len(sample.encode()) + 36 + 16 + 64)*10000*5*365)
