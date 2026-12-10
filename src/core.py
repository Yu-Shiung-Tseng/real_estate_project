import os
import re
import socket
import threading
import time
from collections import OrderedDict
from pathlib import Path
from typing import Any, List, Optional

from dotenv import load_dotenv
from fastapi import HTTPException
from sqlalchemy import create_engine, text

_ROOT_ENV = Path(__file__).resolve().parent.parent / ".env"
if _ROOT_ENV.exists():
    load_dotenv(dotenv_path=_ROOT_ENV)
else:
    load_dotenv()


def _resolve_database_url() -> str:
    raw_url = os.getenv("DATABASE_URL")
    if not raw_url:
        raise ValueError("⚠️ 環境變數 DATABASE_URL 尚未設定！請檢查 .env 檔或環境設定。")
    # 本機執行 pytest 時無法解析 Docker 內部主機名稱 db，自動改連本機映射埠 127.0.0.1:5433
    if "@db:5432/" in raw_url:
        try:
            socket.gethostbyname("db")
        except OSError:
            return raw_url.replace("@db:5432/", "@127.0.0.1:5433/")
    return raw_url


DB_URL = _resolve_database_url()
engine = create_engine(DB_URL, pool_pre_ping=True, pool_size=10, max_overflow=15)

DATE_YM_PATTERN = r"^\d{4}-(0[1-9]|1[0-2])$"
_DATE_YM_RE = re.compile(DATE_YM_PATTERN)


def validate_ym_date(val: Optional[str], field_name: str) -> Optional[str]:
    if val is None or val == "":
        return None
    cleaned = val.strip()
    if not _DATE_YM_RE.match(cleaned):
        raise HTTPException(
            status_code=422,
            detail=f"{field_name} 格式錯誤，請使用 YYYY-MM（例如 2022-01）",
        )
    return cleaned


class BoundedTTLCache:
    """執行緒安全的記憶體 LRU+TTL 快取（每季更新一次的統計資料非常適合快取）。"""

    def __init__(self, max_size: int = 512, ttl_seconds: int = 3600):
        self.max_size = max_size
        self.ttl_seconds = ttl_seconds
        self._store: OrderedDict[Any, tuple[float, Any]] = OrderedDict()
        self._lock = threading.Lock()

    def get(self, key: Any) -> Optional[Any]:
        now = time.monotonic()
        with self._lock:
            item = self._store.get(key)
            if item is None:
                return None
            expires_at, value = item
            if now >= expires_at:
                del self._store[key]
                return None
            self._store.move_to_end(key)
            return value

    def set(self, key: Any, value: Any) -> None:
        expires_at = time.monotonic() + self.ttl_seconds
        with self._lock:
            self._store[key] = (expires_at, value)
            self._store.move_to_end(key)
            while len(self._store) > self.max_size:
                self._store.popitem(last=False)


api_cache = BoundedTTLCache(max_size=512, ttl_seconds=3600)

PURE_AVG_SQL = (
    "COALESCE("
    "ROUND(AVG({p}unit_price_per_ping) FILTER (WHERE {p}has_unsplit_berth = FALSE), 2), "
    "ROUND(AVG({p}unit_price_per_ping), 2), "
    "0)"
)
PURE_MEDIAN_SQL = (
    "COALESCE("
    "ROUND((PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY {p}unit_price_per_ping) "
    "FILTER (WHERE {p}has_unsplit_berth = FALSE))::numeric, 2), "
    "ROUND((PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY {p}unit_price_per_ping))::numeric, 2), "
    "0)"
)


def build_filter_query(
    city: Optional[str],
    district: Optional[str],
    min_price: Optional[float],
    max_price: Optional[float],
    min_age: Optional[float],
    max_age: Optional[float],
    building_types: Optional[List[str]],
    min_date: Optional[str] = None,
    max_date: Optional[str] = None,
    tx_type: str = "all",
    prefix: str = "",
    param_prefix: str = "",
):
    """統一處理過濾條件，支援成屋／預售分離（tx_type）與獨立參數前綴避免 CTE 碰撞。"""
    filters = [
        f"{prefix}is_special_transaction = FALSE",
        f"{prefix}transaction_western_date IS NOT NULL",
    ]
    params: dict[str, Any] = {}

    tx_norm = (tx_type or "all").strip().lower()
    if tx_norm == "existing":
        filters.append(f"{prefix}is_presale = FALSE")
    elif tx_norm == "presale":
        filters.append(f"{prefix}is_presale = TRUE")

    if city and city.strip().lower() != "all":
        k = f"{param_prefix}city"
        filters.append(f"{prefix}city = :{k}")
        params[k] = city.strip()
    if district and district.strip().lower() != "all":
        k = f"{param_prefix}district"
        filters.append(f"{prefix}township = :{k}")
        params[k] = district.strip()
    if min_price is not None:
        k = f"{param_prefix}min_price"
        filters.append(f"{prefix}unit_price_per_ping >= :{k}")
        params[k] = min_price
    if max_price is not None:
        k = f"{param_prefix}max_price"
        filters.append(f"{prefix}unit_price_per_ping <= :{k}")
        params[k] = max_price
    if min_age is not None:
        k = f"{param_prefix}min_age"
        filters.append(f"{prefix}building_age_at_transaction >= :{k}")
        params[k] = min_age
    if max_age is not None:
        k = f"{param_prefix}max_age"
        filters.append(f"{prefix}building_age_at_transaction <= :{k}")
        params[k] = max_age
    if building_types:
        type_conditions = []
        for i, b_type in enumerate(building_types):
            param_name = f"{param_prefix}btype_{i}"
            type_conditions.append(f"{prefix}building_state LIKE :{param_name}")
            params[param_name] = f"%{b_type}%"
        filters.append(f"({' OR '.join(type_conditions)})")
    min_date_clean = validate_ym_date(min_date, "min_date")
    max_date_clean = validate_ym_date(max_date, "max_date")
    if min_date_clean:
        k = f"{param_prefix}min_date"
        filters.append(f"{prefix}transaction_western_date >= TO_DATE(:{k}, 'YYYY-MM')")
        params[k] = min_date_clean
    if max_date_clean:
        k = f"{param_prefix}max_date"
        filters.append(f"{prefix}transaction_western_date < TO_DATE(:{k}, 'YYYY-MM') + INTERVAL '1 month'")
        params[k] = max_date_clean

    return " AND ".join(filters), params


def query_quarterly_trends(
    city: str,
    district: Optional[str],
    min_age: Optional[float],
    max_age: Optional[float],
    min_date: Optional[str],
    max_date: Optional[str],
    building_types: Optional[List[str]],
    tx_type: str = "all",
):
    dist_where, dist_params = build_filter_query(
        city, district, None, None, min_age, max_age, building_types, min_date, max_date,
        tx_type=tx_type, prefix="t.", param_prefix="d_",
    )
    city_where, city_params = build_filter_query(
        city, None, None, None, min_age, max_age, building_types, min_date, max_date,
        tx_type=tx_type, prefix="c.", param_prefix="c_",
    )
    avg_t = PURE_AVG_SQL.format(p="t.")
    avg_c = PURE_AVG_SQL.format(p="c.")
    query = f"""
        WITH district_trend AS (
            SELECT
                year, season,
                {avg_t} AS avg_price,
                COUNT(*) AS volume
            FROM housing_data_clean t
            WHERE {dist_where}
              AND t.year BETWEEN 101 AND 125
              AND t.season BETWEEN 1 AND 4
            GROUP BY year, season
        ),
        city_trend AS (
            SELECT
                year, season,
                {avg_c} AS avg_price,
                COUNT(*) AS volume
            FROM housing_data_clean c
            WHERE {city_where}
              AND c.year BETWEEN 101 AND 125
              AND c.season BETWEEN 1 AND 4
            GROUP BY year, season
        )
        SELECT
            d.year, d.season,
            d.avg_price AS district_avg,
            d.volume AS district_volume,
            c.avg_price AS city_avg,
            c.volume AS city_volume
        FROM district_trend d
        JOIN city_trend c ON d.year = c.year AND d.season = c.season
        ORDER BY d.year, d.season
    """
    with engine.connect() as conn:
        all_params = {**dist_params, **city_params}
        return [dict(row) for row in conn.execute(text(query), all_params).mappings().all()]
