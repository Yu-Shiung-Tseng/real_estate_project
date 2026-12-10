import sys
import time
import unittest
from pathlib import Path

from fastapi import HTTPException

SRC_DIR = str(Path(__file__).resolve().parent.parent / "src")
if SRC_DIR not in sys.path:
    sys.path.insert(0, SRC_DIR)

from core import BoundedTTLCache, build_filter_query, validate_ym_date  # noqa: E402
from routers.risk import _format_roc_date  # noqa: E402
from routers.supply import _parse_max_date_to_roc_period  # noqa: E402


class TestCoreUtilities(unittest.TestCase):
    def test_validate_ym_date_accepts_valid_and_empty(self):
        self.assertIsNone(validate_ym_date(None, "min_date"))
        self.assertIsNone(validate_ym_date("", "min_date"))
        self.assertEqual(validate_ym_date("2022-01", "min_date"), "2022-01")
        self.assertEqual(validate_ym_date(" 2026-12 ", "max_date"), "2026-12")

    def test_validate_ym_date_rejects_malformed_inputs(self):
        for bad in ["2024-00", "2024-13", "2024-1", "24-01", "not-a-date", "2024-01; DROP TABLE x"]:
            with self.subTest(bad=bad):
                with self.assertRaises(HTTPException) as ctx:
                    validate_ym_date(bad, "min_date")
                self.assertEqual(ctx.exception.status_code, 422)

    def test_bounded_ttl_cache_eviction_and_expiry(self):
        cache = BoundedTTLCache(max_size=2, ttl_seconds=60)
        cache.set("a", 1)
        cache.set("b", 2)
        self.assertEqual(cache.get("a"), 1)  # refreshes LRU order so "b" is oldest
        cache.set("c", 3)
        self.assertIsNone(cache.get("b"))
        self.assertEqual(cache.get("a"), 1)
        self.assertEqual(cache.get("c"), 3)

        short_cache = BoundedTTLCache(max_size=4, ttl_seconds=0.05)
        short_cache.set("k", "v")
        self.assertEqual(short_cache.get("k"), "v")
        time.sleep(0.08)
        self.assertIsNone(short_cache.get("k"))

    def test_build_filter_query_tx_type_and_prefixes(self):
        where_all, params_all = build_filter_query(
            city="臺南市",
            district="新市區",
            min_price=10.0,
            max_price=60.0,
            min_age=0.0,
            max_age=20.0,
            building_types=["住宅大樓", "透天厝"],
            min_date="2022-01",
            max_date="2026-09",
            tx_type="existing",
            prefix="t.",
            param_prefix="d_",
        )
        self.assertIn("t.is_special_transaction = FALSE", where_all)
        self.assertIn("t.is_presale = FALSE", where_all)
        self.assertIn("t.city = :d_city", where_all)
        self.assertIn("t.township = :d_district", where_all)
        self.assertIn("t.building_state LIKE :d_btype_0", where_all)
        self.assertIn("t.building_state LIKE :d_btype_1", where_all)
        self.assertEqual(params_all["d_city"], "臺南市")
        self.assertEqual(params_all["d_district"], "新市區")
        self.assertEqual(params_all["d_min_date"], "2022-01")
        self.assertEqual(params_all["d_max_date"], "2026-09")

        where_presale, _ = build_filter_query(
            city="all",
            district="all",
            min_price=None,
            max_price=None,
            min_age=None,
            max_age=None,
            building_types=None,
            tx_type="presale",
        )
        self.assertIn("is_presale = TRUE", where_presale)
        self.assertNotIn("city =", where_presale)

    def test_roc_date_and_supply_period_helpers(self):
        self.assertEqual(_format_roc_date("1140815"), "2025-08-15")
        self.assertEqual(_format_roc_date("1150920全部解約"), "2026-09-20")
        self.assertEqual(_format_roc_date(None), "-")

        self.assertEqual(_parse_max_date_to_roc_period("2025-12"), (114, 4, 2))
        self.assertEqual(_parse_max_date_to_roc_period("2025-03"), (114, 1, 1))
        self.assertEqual(_parse_max_date_to_roc_period(None), (None, None, None))


if __name__ == "__main__":
    unittest.main()
