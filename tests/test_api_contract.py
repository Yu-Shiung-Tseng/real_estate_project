import json
import os
import sys
import unittest
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

SRC_DIR = str(Path(__file__).resolve().parent.parent / "src")
if SRC_DIR not in sys.path:
    sys.path.insert(0, SRC_DIR)

BASE_URL = os.getenv("TEST_API_BASE_URL", "http://127.0.0.1")

_TEST_CLIENT = None
if os.getenv("TEST_USE_INPROCESS", "").lower() in ("1", "true", "yes"):
    from fastapi.testclient import TestClient  # type: ignore

    from api_main import app  # noqa: E402

    _TEST_CLIENT = TestClient(app)


def _get(path: str, params: dict | None = None) -> tuple[int, dict | list | str, dict]:
    if _TEST_CLIENT is not None:
        resp = _TEST_CLIENT.get(path, params=params)
        try:
            body = resp.json()
        except Exception:
            body = resp.text
        return resp.status_code, body, dict(resp.headers)

    url = f"{BASE_URL.rstrip('/')}{path}"
    if params:
        url = f"{url}?{urllib.parse.urlencode(params, doseq=True)}"
    req = urllib.request.Request(url, method="GET")
    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            raw = resp.read().decode("utf-8")
            headers = {k.lower(): v for k, v in resp.headers.items()}
            try:
                body = json.loads(raw)
            except Exception:
                body = raw
            return resp.status, body, headers
    except urllib.error.HTTPError as exc:
        try:
            raw = exc.read().decode("utf-8", errors="ignore")
            headers = {k.lower(): v for k, v in exc.headers.items()}
            code = exc.code
        finally:
            exc.close()
        try:
            body = json.loads(raw)
        except Exception:
            body = raw
        return code, body, headers


class TestApiContracts(unittest.TestCase):
    def test_health_endpoint(self):
        code, body, _ = _get("/api/health")
        self.assertEqual(code, 200)
        self.assertEqual(body, {"status": "ok"})

    def test_removed_valuation_endpoints_return_404(self):
        for removed in ["/api/ml/valuation", "/api/ml/valuation-meta"]:
            code, _, _ = _get(removed)
            self.assertEqual(code, 404, f"{removed} should be removed")

    def test_invalid_date_and_tx_type_return_422(self):
        invalid_cases = [
            ("/api/stats", {"city": "臺南市", "min_date": "2024-99"}),
            ("/api/trends", {"city": "臺南市", "max_date": "invalid-date"}),
            ("/api/transactions", {"city": "臺南市", "min_date": "2024-00"}),
            ("/api/map-data", {"city": "臺南市", "max_date": "2024-13"}),
            ("/api/ml/forecast", {"city": "臺南市", "max_date": "bad"}),
            ("/api/supply/summary", {"city": "臺南市", "max_date": "2024-99"}),
            ("/api/stats", {"city": "臺南市", "tx_type": "luxury"}),
        ]
        for path, params in invalid_cases:
            with self.subTest(path=path, params=params):
                code, _, _ = _get(path, params)
                self.assertEqual(code, 422)

    def test_sql_injection_payload_is_safely_parameterized(self):
        code, body, _ = _get("/api/stats", {"city": "臺南市' OR '1'='1"})
        self.assertEqual(code, 200)
        self.assertEqual(body["total_count"], 0)

    def test_stats_tx_type_partition_and_pure_residential_sanity(self):
        base = {"city": "臺南市", "district": "新市區", "min_date": "2022-01", "max_date": "2026-09"}
        c_all, s_all, _ = _get("/api/stats", {**base, "tx_type": "all"})
        c_ex, s_ex, _ = _get("/api/stats", {**base, "tx_type": "existing"})
        c_pre, s_pre, _ = _get("/api/stats", {**base, "tx_type": "presale"})
        self.assertEqual((c_all, c_ex, c_pre), (200, 200, 200))
        self.assertGreater(s_all["total_count"], 0)
        self.assertEqual(s_ex["total_count"] + s_pre["total_count"], s_all["total_count"])
        self.assertEqual(s_all["presale_count"], s_pre["total_count"])
        # Pure residential average pings in Xinshi should be realistic (~20..60 pings, not 83+ factory skew)
        self.assertTrue(15.0 <= float(s_all["avg_pings"]) <= 65.0)
        self.assertGreater(float(s_all["median_price"]), 10.0)
        self.assertGreater(float(s_all["avg_price"]), 10.0)

    def test_transactions_schema_and_limit(self):
        code, rows, _ = _get(
            "/api/transactions",
            {"city": "臺南市", "district": "新市區", "min_date": "2022-01", "limit": 5},
        )
        self.assertEqual(code, 200)
        self.assertIsInstance(rows, list)
        self.assertEqual(len(rows), 5)
        required_keys = {
            "serial_number",
            "transaction_western_date",
            "address",
            "building_state",
            "total_price",
            "unit_price_per_ping",
            "building_pings",
            "is_presale",
            "has_unsplit_berth",
        }
        self.assertTrue(required_keys.issubset(rows[0].keys()))

    def test_trends_and_forecast_alignment(self):
        params = {"city": "臺南市", "district": "新市區", "max_date": "2026-09"}
        c_t, trends, _ = _get("/api/trends", {"min_date": "2022-01", **params})
        c_f, forecast, _ = _get("/api/ml/forecast", params)
        self.assertEqual((c_t, c_f), (200, 200))
        self.assertGreater(len(trends), 8)
        self.assertTrue(forecast["available"])
        last_trend_label = f"{trends[-1]['year']}-Q{trends[-1]['season']}"
        self.assertEqual(forecast["last_actual_quarter"], last_trend_label)
        self.assertEqual(len(forecast["forecast"]), 4)
        self.assertEqual(forecast["backtest_horizon"], 4)

    def test_map_data_price_and_volume_modes(self):
        for mode in ("price", "volume"):
            code, rows, _ = _get("/api/map-data", {"city": "臺南市", "mode": mode, "min_date": "2024-01"})
            self.assertEqual(code, 200)
            self.assertGreater(len(rows), 10)
            self.assertIn("name", rows[0])
            self.assertIn("value", rows[0])
            self.assertIn("actual_count", rows[0])

    def test_presale_cancellations_continuous_quarters_and_zero_fill(self):
        code, body, _ = _get("/api/risk/presale-cancellations", {"city": "臺南市"})
        self.assertEqual(code, 200)
        trend = body["quarterly_trend"]
        self.assertGreaterEqual(len(trend), 13)
        # Verify strictly continuous quarter indices with zero gaps
        q_indices = [r["cancel_year"] * 4 + (r["cancel_season"] - 1) for r in trend]
        self.assertEqual(q_indices, list(range(q_indices[0], q_indices[-1] + 1)))

    def test_grace_period_pressure_homogeneous_benchmark(self):
        code, body, _ = _get("/api/risk/grace-period-pressure", {"city": "all"})
        self.assertEqual(code, 200)
        summary = body["summary"]
        self.assertGreater(summary["recent_4q_count"], 1000)
        self.assertTrue(0.0 <= summary["avg_discount_ratio_pct"] <= 40.0)
        self.assertGreater(len(body["hotspot_districts"]), 0)

    def test_supply_summary_and_overview(self):
        c1, s1, _ = _get("/api/supply/summary", {"city": "臺南市", "district": "新市區", "max_date": "2026-09"})
        c2, s2, _ = _get("/api/supply/overview", {"city": "all", "district": "all"})
        self.assertEqual((c1, c2), (200, 200))
        self.assertIsNotNone(s1["newbuild"])
        self.assertIsNotNone(s1["vacancy"])
        self.assertGreater(s2["summary"]["unsold_count"], 10000)
        self.assertGreater(len(s2["area_ranking"]), 5)


if __name__ == "__main__":
    unittest.main()
