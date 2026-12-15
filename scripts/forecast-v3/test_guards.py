"""Tests for the V3 guards against runaway LEAR values, with synthetic numbers.
Run: python -I scripts/forecast-v3/test_guards.py

Background: on 8 December 2026 the live DK1 LEAR gave about -70 kr/kWh for some hours and V3 uploaded DK1 values down
to -35 kr/kWh. Three guards: LEAR keeps inputs and outputs near its training range, the ensemble drops LEAR where it
is impossible or far from LightGBM, and the daily job refuses to publish values no market could clear."""
import os, sys
from datetime import date, timedelta
import numpy as np, pandas as pd
sys.path.insert(0, os.path.dirname(__file__))
import backtest
from daily import output_problems

rng = np.random.default_rng(7)
N_EXTRA = 4  # after the 73 price columns: a moving input, a constant (holiday never seen), two noise inputs


def synthetic_table(days=90):
    table, start = {}, date(2026, 9, 1)
    for k in range(days):
        level = 1000 + 300 * np.sin(k / 9) + rng.normal(0, 40)
        prices = level + rng.normal(0, 60, 73)
        moving = rng.normal(0, 1)
        x = np.concatenate([prices, [moving, 0.0, rng.normal(), rng.normal()]])
        y = level + 120 * moving + rng.normal(0, 30, 24)
        table[start + timedelta(k)] = (x, y)
    return table


table = synthetic_table()
train = sorted(table)
predict = backtest.lear_fit(table, train)
ys = np.array([table[d][1] for d in train])

# 1. A normal day predicts like the training data.
normal = predict(table[train[-1]][0])
assert np.all(np.isfinite(normal)) and ys.min() - 500 < normal.min() and normal.max() < ys.max() + 500, normal

# 2. An input that never moved in training (holiday flag always 0) now set: it carries no weight, no explosion.
x = table[train[-1]][0].copy(); x[73 + 1] = 1.0
assert np.allclose(predict(x), normal), "a constant training input must not change the forecast"

# 3. Inputs far outside the training range (a broken weather or price value): bounded, never absurd.
x = table[train[-1]][0].copy(); x[73] = -1e6; x[:73] = -1e7
wild = predict(x)
spread = ys.max() - ys.min()
assert np.all(np.isfinite(wild)) and wild.min() > ys.min() - 3 * spread and wild.max() < ys.max() + 3 * spread, wild
# ... and the run can name what was held back.
assert any("price_issue_day_h0" in e for e in predict.events), predict.events
assert predict(table[train[-1]][0]) is not None and predict.events == [], predict.events

# 4. Ensemble: LEAR is used when sane, dropped when impossible or far from LightGBM, LightGBM alone when missing.
df = pd.DataFrame({"area": "DK1", "issue": "2026-12-08", "day": "2026-12-10", "at": np.arange(5) * 3_600_000,
                   "actual": np.nan, "lgbm": [1200.0, 1200.0, 1200.0, 1200.0, 1200.0],
                   "lear": [1000.0, -90000.0, 4300.0, np.nan, -3000.0], "q10": 1000.0, "q90": 1400.0})
out = backtest.postprocess(df).sort_values("at")
assert out.ensemble.tolist() == [1100.0, 1200.0, 1200.0, 1200.0, 1200.0], out.ensemble.tolist()
assert out.lear_used.tolist() == [True, False, False, False, False]  # -3,000 vs 1,200 is a 4,200 gap: dropped
# Real negative prices stay possible when both models agree on them.
neg = df.assign(lgbm=-200.0, lear=-500.0)
assert (backtest.postprocess(neg).ensemble == -350.0).all()

# 5. Earlier logged runs with runaway LEAR (history) are cleaned too, so they do not skew the level correction.
hist = pd.DataFrame({"area": "DK1", "issue": [(date(2026, 11, 20) + timedelta(k)).isoformat() for k in range(10)],
                     "day": [(date(2026, 11, 21) + timedelta(k)).isoformat() for k in range(10)],
                     "at": [k * 86_400_000 for k in range(10)], "actual": 1000.0, "lgbm": 1000.0,
                     "lear": [1000.0] * 9 + [-70000.0], "q10": 900.0, "q90": 1100.0})
assert (backtest.postprocess(hist).ensemble == 1000.0).all()


# 6. The daily job refuses to publish impossible values or missing hours, and passes a normal day.
def day(values, lead=2, area="DK1"):
    v = np.array(values, dtype=float)
    return pd.DataFrame({"lead": lead, "area": area, "ensemble_level": v, "p10_level": v - 100, "p90_level": v + 100})


assert output_problems(day([1200.0] * 24)) == []
assert output_problems(day([-300.0] * 24)) == []  # a windy night with negative prices is allowed
bad = output_problems(day([1200.0] * 23 + [-38656.0]))
assert len(bad) >= 1 and "outside" in bad[0], bad
assert any("only 12 hours" in p for p in output_problems(day([1200.0] * 12)))
assert output_problems(day([1200.0] * 23 + [np.nan]))
print("PASS V3 guards: LEAR bounded for constant and out-of-range inputs, ensemble fallback, history cleaned, "
      "publish check (8 December 2026 case).")
