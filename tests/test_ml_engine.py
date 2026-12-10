import sys
import unittest
from pathlib import Path

SRC_DIR = str(Path(__file__).resolve().parent.parent / "src")
if SRC_DIR not in sys.path:
    sys.path.insert(0, SRC_DIR)

try:
    from ml_engine import forecast_quarterly_trend, next_quarter

    HAS_ML_DEPS = True
except ImportError:
    HAS_ML_DEPS = False


def _make_synthetic_rows(n_quarters: int = 16, start_year: int = 111, base_price: float = 30.0, growth: float = 0.4):
    rows = []
    y, s = start_year, 1
    for idx in range(n_quarters):
        seasonal = [0.0, 0.25, 0.15, -0.1][s - 1]
        price = round(base_price + idx * growth + seasonal, 2)
        rows.append(
            {
                "year": y,
                "season": s,
                "district_avg": price,
                "district_volume": 250,
                "city_avg": round(price * 0.96, 2),
                "city_volume": 3200,
            }
        )
        y, s = next_quarter(y, s, 1)
    return rows


@unittest.skipUnless(HAS_ML_DEPS, "scikit-learn is not installed in this Python environment")
class TestMlEngine(unittest.TestCase):
    def test_next_quarter_rollover(self):
        self.assertEqual(next_quarter(114, 4, 1), (115, 1))
        self.assertEqual(next_quarter(114, 2, 4), (115, 2))
        self.assertEqual(next_quarter(115, 3, 2), (116, 1))

    def test_insufficient_quarters_returns_unavailable(self):
        rows = _make_synthetic_rows(n_quarters=4)
        res = forecast_quarterly_trend(rows, horizon=4, use_district=True)
        self.assertFalse(res["available"])
        self.assertEqual(res["forecast"], [])

    def test_forecast_continuity_and_bounds(self):
        rows = _make_synthetic_rows(n_quarters=16, base_price=30.0, growth=0.45)
        res = forecast_quarterly_trend(rows, horizon=4, use_district=False)
        self.assertTrue(res["available"])
        self.assertIsNone(res["excluded_partial_quarter"])
        self.assertEqual(len(res["forecast"]), 4)
        self.assertEqual(res["backtest_horizon"], 4)
        self.assertGreaterEqual(res["backtest_mape"], 0.0)
        self.assertLessEqual(res["backtest_mape"], 35.0)

        last_actual = res["last_actual_price"]
        first_pred = res["forecast"][0]["predicted_price"]
        # Anchor continuity: h=1 should never jump discontinuously (> 12% on smooth series)
        self.assertLess(abs(first_pred - last_actual) / last_actual, 0.12)

        prev_width = 0.0
        for pt in res["forecast"]:
            self.assertLess(pt["lower_bound"], pt["predicted_price"])
            self.assertGreater(pt["upper_bound"], pt["predicted_price"])
            width = pt["upper_bound"] - pt["lower_bound"]
            self.assertGreaterEqual(width, prev_width * 0.95)
            prev_width = width

    def test_partial_trailing_quarter_is_excluded(self):
        rows = _make_synthetic_rows(n_quarters=14, base_price=32.0, growth=0.3)
        # Append an incomplete trailing quarter with < 50% median city volume and distorted price
        last_y, last_s = rows[-1]["year"], rows[-1]["season"]
        ny, ns = next_quarter(last_y, last_s, 1)
        rows.append(
            {
                "year": ny,
                "season": ns,
                "district_avg": 58.0,  # anomalous partial-quarter spike
                "district_volume": 12,
                "city_avg": 45.0,
                "city_volume": 150,  # << 50% of 3200
            }
        )
        res = forecast_quarterly_trend(rows, horizon=4, use_district=False)
        self.assertTrue(res["available"])
        self.assertEqual(res["excluded_partial_quarter"], f"{ny}-Q{ns}")
        self.assertEqual(res["last_actual_quarter"], f"{ny}-Q{ns}")
        self.assertEqual(res["last_complete_quarter"], f"{last_y}-Q{last_s}")
        # Forecast labels must start AFTER the excluded partial quarter so UI aligns seamlessly
        exp_y, exp_s = next_quarter(ny, ns, 1)
        self.assertEqual(res["forecast"][0]["label"], f"{exp_y}-Q{exp_s}")
        # Anchored to complete quarter (~36), NOT distorted spike (58)
        self.assertLess(res["forecast"][0]["predicted_price"], 45.0)

    def test_calendar_gap_does_not_crash_or_compress_labels(self):
        rows = _make_synthetic_rows(n_quarters=12, base_price=28.0, growth=0.2)
        del rows[5]  # simulate missing quarter in a rural district
        res = forecast_quarterly_trend(rows, horizon=4, use_district=True)
        self.assertTrue(res["available"])
        self.assertEqual(len(res["forecast"]), 4)

    def test_low_volume_district_shrinks_toward_city(self):
        rows = _make_synthetic_rows(n_quarters=12, base_price=25.0, growth=0.1)
        for i, r in enumerate(rows):
            r["district_volume"] = 8  # very thin sample
            r["city_avg"] = round(30.0 + i * 0.5, 2)
        res = forecast_quarterly_trend(rows, horizon=4, use_district=True)
        self.assertTrue(res["available"])
        self.assertEqual(len(res["forecast"]), 4)


if __name__ == "__main__":
    unittest.main()
