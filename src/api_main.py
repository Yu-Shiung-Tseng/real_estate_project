import os
import re
import threading
import time
from collections import OrderedDict
from typing import Any, List, Optional

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import create_engine, text

from ml_engine import forecast_quarterly_trend

load_dotenv()

app = FastAPI(title="台灣房價儀表板 API")

# ==========================================
# 1. 安全 CORS 設定（限縮允許來源，防止第三方網站濫用）
# ==========================================
DEFAULT_ALLOWED_ORIGINS = [
    "https://doban.uk",
    "https://www.doban.uk",
    "http://localhost",
    "http://localhost:80",
    "http://localhost:5173",
    "http://127.0.0.1",
]
allowed_origins_env = os.getenv("ALLOWED_ORIGINS", "")
ALLOWED_ORIGINS = [o.strip() for o in allowed_origins_env.split(",") if o.strip()] or DEFAULT_ALLOWED_ORIGINS

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=False,
    allow_methods=["GET", "OPTIONS"],
    allow_headers=["Content-Type"],
)

DB_URL = os.getenv("DATABASE_URL")
if not DB_URL:
    raise ValueError("⚠️ 環境變數 DATABASE_URL 尚未設定！請檢查 .env 檔或環境設定。")

engine = create_engine(DB_URL, pool_pre_ping=True, pool_size=10, max_overflow=15)

DATE_YM_PATTERN = r"^\d{4}-(0[1-9]|1[0-2])$"
_DATE_YM_RE = re.compile(DATE_YM_PATTERN)


def _validate_ym_date(val: Optional[str], field_name: str) -> Optional[str]:
    if val is None or val == "":
        return None
    cleaned = val.strip()
    if not _DATE_YM_RE.match(cleaned):
        raise HTTPException(
            status_code=422,
            detail=f"{field_name} 格式錯誤，請使用 YYYY-MM（例如 2022-01）",
        )
    return cleaned


# ==========================================
# 2. 執行緒安全的記憶體 TTL 快取（每季更新一次的統計資料非常適合快取）
# ==========================================
class BoundedTTLCache:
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


@app.get("/api/health")
def health_check():
    """健康檢查端點（供 Docker healthcheck 與監控探測使用）"""
    return {"status": "ok"}


@app.get("/api/districts")
def get_districts(city: str):
    """根據精確的 city 欄位回傳行政區清單"""
    city_clean = city.strip()
    cache_key = ("districts", city_clean)
    cached = api_cache.get(cache_key)
    if cached is not None:
        return cached

    query = """
        SELECT DISTINCT township
        FROM housing_data_clean
        WHERE city = :city AND township IS NOT NULL
        ORDER BY township
    """
    with engine.connect() as conn:
        result = conn.execute(text(query), {"city": city_clean})
        data = [row[0] for row in result if row[0]]
    api_cache.set(cache_key, data)
    return data


PURE_AVG_SQL = "COALESCE(ROUND(AVG({p}unit_price_per_ping) FILTER (WHERE {p}has_unsplit_berth = FALSE), 2), ROUND(AVG({p}unit_price_per_ping), 2), 0)"
PURE_MEDIAN_SQL = "COALESCE(ROUND((PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY {p}unit_price_per_ping) FILTER (WHERE {p}has_unsplit_berth = FALSE))::numeric, 2), ROUND((PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY {p}unit_price_per_ping))::numeric, 2), 0)"


def build_filter_query(
    city: Optional[str],
    district: Optional[str],
    min_price: Optional[float],
    max_price: Optional[float],
    min_age: Optional[float],
    max_age: Optional[float],
    building_types: List[str],
    min_date: Optional[str] = None,
    max_date: Optional[str] = None,
    tx_type: str = "all",
    prefix: str = "",
    param_prefix: str = "",
):
    """統一處理過濾條件，支援成屋／預售分離（tx_type）與獨立參數前綴避免 CTE 碰撞"""
    filters = [
        f"{prefix}is_special_transaction = FALSE",
        f"{prefix}transaction_western_date IS NOT NULL",
    ]
    params = {}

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
    min_date_clean = _validate_ym_date(min_date, "min_date")
    max_date_clean = _validate_ym_date(max_date, "max_date")
    if min_date_clean:
        k = f"{param_prefix}min_date"
        filters.append(f"{prefix}transaction_western_date >= TO_DATE(:{k}, 'YYYY-MM')")
        params[k] = min_date_clean
    if max_date_clean:
        k = f"{param_prefix}max_date"
        filters.append(f"{prefix}transaction_western_date < TO_DATE(:{k}, 'YYYY-MM') + INTERVAL '1 month'")
        params[k] = max_date_clean

    return " AND ".join(filters), params


def _query_quarterly_trends(
    city: str,
    district: Optional[str],
    min_age: Optional[float],
    max_age: Optional[float],
    min_date: Optional[str],
    max_date: Optional[str],
    building_types: List[str],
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


@app.get("/api/stats")
def get_stats(
    city: Optional[str] = None,
    district: Optional[str] = None,
    min_price: Optional[float] = None,
    max_price: Optional[float] = None,
    min_age: Optional[float] = None,
    max_age: Optional[float] = None,
    min_date: Optional[str] = Query(None, pattern=DATE_YM_PATTERN),
    max_date: Optional[str] = Query(None, pattern=DATE_YM_PATTERN),
    tx_type: str = Query("all", pattern="^(all|existing|presale)$"),
    building_types: List[str] = Query(None),
):
    btypes_key = tuple(sorted(building_types)) if building_types else ()
    cache_key = ("stats_v2", city, district, min_price, max_price, min_age, max_age, min_date, max_date, tx_type, btypes_key)
    cached = api_cache.get(cache_key)
    if cached is not None:
        return cached

    where_clause, params = build_filter_query(
        city, district, min_price, max_price, min_age, max_age, building_types, min_date, max_date, tx_type=tx_type
    )
    avg_sql = PURE_AVG_SQL.format(p="")
    med_sql = PURE_MEDIAN_SQL.format(p="")
    query = (
        "SELECT COUNT(*) AS total_count, "
        f"{avg_sql} AS avg_price, "
        f"{med_sql} AS median_price, "
        "COALESCE(ROUND(AVG(building_pings), 2), 0) AS avg_pings, "
        "COALESCE(ROUND(SUM(total_price) / 100000000, 2), 0) AS total_amount_yi, "
        "COALESCE(ROUND(AVG(building_age_at_transaction), 1), 0) AS avg_age, "
        "COUNT(*) FILTER (WHERE is_presale = TRUE) AS presale_count, "
        "COUNT(*) FILTER (WHERE has_unsplit_berth = TRUE) AS unsplit_berth_count "
        f"FROM housing_data_clean WHERE {where_clause}"
    )
    with engine.connect() as conn:
        result = conn.execute(text(query), params).mappings().first()
        data = dict(result) if result else {}
    api_cache.set(cache_key, data)
    return data


@app.get("/api/trends")
def get_trends(
    city: str,
    district: Optional[str] = None,
    min_age: Optional[float] = None,
    max_age: Optional[float] = None,
    min_date: Optional[str] = Query(None, pattern=DATE_YM_PATTERN),
    max_date: Optional[str] = Query(None, pattern=DATE_YM_PATTERN),
    tx_type: str = Query("all", pattern="^(all|existing|presale)$"),
    building_types: List[str] = Query(None),
):
    btypes_key = tuple(sorted(building_types)) if building_types else ()
    cache_key = ("trends_v2", city, district, min_age, max_age, min_date, max_date, tx_type, btypes_key)
    cached = api_cache.get(cache_key)
    if cached is not None:
        return cached

    data = _query_quarterly_trends(city, district, min_age, max_age, min_date, max_date, building_types, tx_type=tx_type)
    api_cache.set(cache_key, data)
    return data


@app.get("/api/transactions")
def get_transactions(
    city: Optional[str] = None,
    district: Optional[str] = None,
    min_price: Optional[float] = None,
    max_price: Optional[float] = None,
    min_age: Optional[float] = None,
    max_age: Optional[float] = None,
    min_date: Optional[str] = Query(None, pattern=DATE_YM_PATTERN),
    max_date: Optional[str] = Query(None, pattern=DATE_YM_PATTERN),
    tx_type: str = Query("all", pattern="^(all|existing|presale)$"),
    building_types: List[str] = Query(None),
    limit: int = Query(1000, ge=1, le=2000),
):
    """回傳最新成交明細（含拆車位與預售屋標記，加上 LIMIT 防護）"""
    where_clause, params = build_filter_query(
        city, district, min_price, max_price, min_age, max_age, building_types, min_date, max_date, tx_type=tx_type
    )
    params["limit"] = limit
    query = (
        "SELECT serial_number, transaction_western_date, address, building_state, total_price, "
        "unit_price_per_ping, building_pings, building_age_at_transaction, is_presale, has_unsplit_berth "
        f"FROM housing_data_clean WHERE {where_clause} "
        "ORDER BY transaction_western_date DESC LIMIT :limit"
    )
    with engine.connect() as conn:
        result = conn.execute(text(query), params).mappings().all()
        return [dict(row) for row in result]


@app.get("/api/map-data")
def get_map_data(
    city: str = "all",
    mode: str = "price",
    min_date: Optional[str] = Query(None, pattern=DATE_YM_PATTERN),
    max_date: Optional[str] = Query(None, pattern=DATE_YM_PATTERN),
    min_age: Optional[float] = None,
    max_age: Optional[float] = None,
    min_price: Optional[float] = None,
    max_price: Optional[float] = None,
    tx_type: str = Query("all", pattern="^(all|existing|presale)$"),
    building_types: List[str] = Query(None),
):
    """熱力圖 API：支援全台或單一縣市，並以拆車位純住宅均價動態計算 100% 基準線。"""
    btypes_key = tuple(sorted(building_types)) if building_types else ()
    cache_key = ("map_data_v2", city, mode, min_date, max_date, min_age, max_age, min_price, max_price, tx_type, btypes_key)
    cached = api_cache.get(cache_key)
    if cached is not None:
        return cached

    where_sql, params = build_filter_query(
        city, None, min_price, max_price, min_age, max_age, building_types, min_date, max_date, tx_type=tx_type
    )
    where_sql = f"township IS NOT NULL AND {where_sql}"

    if mode == "price":
        value_sql = "ROUND(CAST(ds.d_avg AS numeric) / NULLIF(CAST(tb.avg_val AS numeric), 0) * 100, 2)"
    else:
        value_sql = "ROUND(CAST(ds.d_vol AS numeric) / NULLIF(CAST(tb.avg_vol AS numeric), 0) * 100, 2)"

    pure_avg = PURE_AVG_SQL.format(p="")
    query = f"""
        WITH filtered_data AS (
            SELECT city, township, unit_price_per_ping, has_unsplit_berth
            FROM housing_data_clean
            WHERE {where_sql}
        ),
        target_benchmark AS (
            SELECT
                {pure_avg} AS avg_val,
                COUNT(*)::float / NULLIF(COUNT(DISTINCT (city || township)), 0) AS avg_vol
            FROM filtered_data
        ),
        districts_stats AS (
            SELECT
                (city || township) AS full_name,
                {pure_avg} AS d_avg,
                COUNT(*) AS d_vol
            FROM filtered_data
            GROUP BY city, township
        )
        SELECT
            TRIM(REPLACE(full_name, '臺', '台')) AS name,
            {value_sql} AS value,
            ds.d_vol AS actual_count
        FROM districts_stats ds CROSS JOIN target_benchmark tb
    """

    with engine.connect() as conn:
        result = conn.execute(text(query), params).mappings().all()
        data = [dict(row) for row in result]
    api_cache.set(cache_key, data)
    return data


# ==========================================
# 3. 統計趨勢 API：未來 1~8 季房價走勢推估
# ==========================================
@app.get("/api/ml/forecast")
def get_price_forecast(
    city: str,
    district: Optional[str] = None,
    min_age: Optional[float] = None,
    max_age: Optional[float] = None,
    max_date: Optional[str] = Query(None, pattern=DATE_YM_PATTERN),
    tx_type: str = Query("all", pattern="^(all|existing|presale)$"),
    building_types: List[str] = Query(None),
    horizon: int = Query(4, ge=1, le=8),
):
    """依據實際交易季度走勢，以阻尼季節性時間序列推估未來 1~8 季單價區間與多步滾動回測 MAPE。"""
    btypes_key = tuple(sorted(building_types)) if building_types else ()
    cache_key = ("ml_forecast_v2", city, district, min_age, max_age, max_date, tx_type, btypes_key, horizon)
    cached = api_cache.get(cache_key)
    if cached is not None:
        return cached

    rows = _query_quarterly_trends(city, district, min_age, max_age, None, max_date, building_types, tx_type=tx_type)
    use_district = bool(district and district.strip() != "all")
    data = forecast_quarterly_trend(rows, horizon=horizon, use_district=use_district)
    api_cache.set(cache_key, data)
    return data


# ==========================================
# 4. 預售屋解約潮 & 交屋後 3~5 年賣壓觀察 API
# ==========================================
def _format_roc_date(raw_val: Optional[str]) -> str:
    if not raw_val:
        return "-"
    s = str(raw_val).strip()
    if len(s) >= 7 and s[:7].isdigit():
        roc_y = int(s[:3])
        return f"{roc_y + 1911}-{s[3:5]}-{s[5:7]}"
    return s


@app.get("/api/risk/presale-cancellations")
def get_presale_cancellations(city: str = "all"):
    """
    統計內政部實價登錄公開之預售屋解約案件（來自 raw_housing_data.cancel_status）。
    善用部分索引 idx_raw_presale_cancel 達成毫秒級查詢。
    """
    city_clean = city.strip() if city else "all"
    cache_key = ("risk_presale_cancel", city_clean)
    cached = api_cache.get(cache_key)
    if cached is not None:
        return cached

    where_parts = ["cancel_status IS NOT NULL", "TRIM(cancel_status) <> ''"]
    params: dict[str, Any] = {}
    if city_clean != "all":
        where_parts.append("city = :city")
        params["city"] = city_clean
    where_sql = " AND ".join(where_parts)

    summary_sql = f"""
        SELECT
            COUNT(*) AS total_cancellations,
            COUNT(DISTINCT NULLIF(TRIM(project_name), '')) AS affected_projects,
            COALESCE(ROUND(SUM(total_price) / 100000000.0, 2), 0) AS total_amount_yi,
            COALESCE(ROUND(AVG(total_price) / 10000.0, 1), 0) AS avg_total_price_wan,
            MAX(CASE WHEN cancel_status ~ '^[0-9]{{7}}' THEN SUBSTRING(cancel_status FROM 1 FOR 7) END) AS latest_cancel_roc
        FROM raw_housing_data
        WHERE {where_sql}
    """

    trend_sql = f"""
        SELECT
            CAST(SUBSTRING(cancel_status FROM 1 FOR 3) AS INT) AS cancel_year,
            ((CAST(SUBSTRING(cancel_status FROM 4 FOR 2) AS INT) - 1) / 3 + 1) AS cancel_season,
            COUNT(*) AS count,
            COALESCE(ROUND(SUM(total_price) / 100000000.0, 2), 0) AS total_amount_yi
        FROM raw_housing_data
        WHERE {where_sql}
          AND cancel_status ~ '^[0-9]{{7}}'
        GROUP BY 1, 2
        ORDER BY 1, 2
    """

    group_col = "city" if city_clean == "all" else "township"
    ranking_sql = f"""
        SELECT
            COALESCE(NULLIF(TRIM({group_col}), ''), '未標示') AS area_name,
            COUNT(*) AS count,
            COUNT(DISTINCT NULLIF(TRIM(project_name), '')) AS projects,
            COALESCE(ROUND(SUM(total_price) / 100000000.0, 2), 0) AS total_amount_yi
        FROM raw_housing_data
        WHERE {where_sql}
        GROUP BY 1
        ORDER BY count DESC
        LIMIT 12
    """

    projects_sql = f"""
        SELECT
            city,
            COALESCE(township, '') AS township,
            TRIM(project_name) AS project_name,
            COUNT(*) AS cancel_count,
            COALESCE(ROUND(AVG(total_price) / 10000.0, 1), 0) AS avg_total_price_wan,
            MAX(CASE WHEN cancel_status ~ '^[0-9]{{7}}' THEN SUBSTRING(cancel_status FROM 1 FOR 7) END) AS latest_cancel_roc
        FROM raw_housing_data
        WHERE {where_sql}
          AND project_name IS NOT NULL
          AND TRIM(project_name) <> ''
        GROUP BY city, township, TRIM(project_name)
        ORDER BY cancel_count DESC, avg_total_price_wan DESC
        LIMIT 15
    """

    recent_sql = f"""
        SELECT
            city,
            COALESCE(township, '') AS township,
            COALESCE(NULLIF(TRIM(project_name), ''), '未登載建案名稱') AS project_name,
            transaction_date,
            cancel_status,
            COALESCE(ROUND(total_price / 10000.0, 1), 0) AS total_price_wan
        FROM raw_housing_data
        WHERE {where_sql}
        ORDER BY
            CASE WHEN cancel_status ~ '^[0-9]{{7}}' THEN SUBSTRING(cancel_status FROM 1 FOR 7) ELSE '0000000' END DESC,
            id DESC
        LIMIT 100
    """

    global_bounds_sql = """
        SELECT
            MIN(CAST(SUBSTRING(cancel_status FROM 1 FOR 3) AS INT) * 4 + ((CAST(SUBSTRING(cancel_status FROM 4 FOR 2) AS INT) - 1) / 3)) AS min_idx,
            MAX(CAST(SUBSTRING(cancel_status FROM 1 FOR 3) AS INT) * 4 + ((CAST(SUBSTRING(cancel_status FROM 4 FOR 2) AS INT) - 1) / 3)) AS max_idx
        FROM raw_housing_data
        WHERE cancel_status IS NOT NULL
          AND TRIM(cancel_status) <> ''
          AND cancel_status ~ '^[0-9]{7}'
    """

    with engine.connect() as conn:
        s_row = dict(conn.execute(text(summary_sql), params).mappings().first() or {})
        trend_rows_raw = [dict(r) for r in conn.execute(text(trend_sql), params).mappings().all()]
        bounds_row = dict(conn.execute(text(global_bounds_sql)).mappings().first() or {})
        ranking_rows = [dict(r) for r in conn.execute(text(ranking_sql), params).mappings().all()]
        project_rows = [dict(r) for r in conn.execute(text(projects_sql), params).mappings().all()]
        recent_rows = [dict(r) for r in conn.execute(text(recent_sql), params).mappings().all()]

    # 以全台完整連續季度為基準補 0，避免特定縣市 0 筆季度被跳過導致時間軸失真
    trend_map = {
        (int(r["cancel_year"]), int(r["cancel_season"])): {
            "cancel_year": int(r["cancel_year"]),
            "cancel_season": int(r["cancel_season"]),
            "label": f"{int(r['cancel_year'])}-Q{int(r['cancel_season'])}",
            "count": int(r["count"] or 0),
            "total_amount_yi": float(r["total_amount_yi"] or 0),
        }
        for r in trend_rows_raw
    }
    if trend_rows_raw and bounds_row.get("min_idx") is not None and bounds_row.get("max_idx") is not None:
        trend_rows = []
        for q_idx in range(int(bounds_row["min_idx"]), int(bounds_row["max_idx"]) + 1):
            y = q_idx // 4
            s = (q_idx % 4) + 1
            trend_rows.append(
                trend_map.get(
                    (y, s),
                    {
                        "cancel_year": y,
                        "cancel_season": s,
                        "label": f"{y}-Q{s}",
                        "count": 0,
                        "total_amount_yi": 0.0,
                    },
                )
            )
    else:
        trend_rows = list(trend_map.values())

    for r in ranking_rows:
        r["total_amount_yi"] = float(r["total_amount_yi"] or 0)

    for r in project_rows:
        r["avg_total_price_wan"] = float(r["avg_total_price_wan"] or 0)
        r["latest_cancel_date"] = _format_roc_date(r.pop("latest_cancel_roc", None))

    formatted_recent = []
    for r in recent_rows:
        raw_cs = str(r.get("cancel_status") or "").strip()
        cancel_date = _format_roc_date(raw_cs[:7]) if len(raw_cs) >= 7 and raw_cs[:7].isdigit() else "-"
        cancel_type = raw_cs[7:] if len(raw_cs) > 7 and raw_cs[:7].isdigit() else raw_cs
        formatted_recent.append(
            {
                "city": r["city"],
                "township": r["township"],
                "project_name": r["project_name"],
                "contract_date": _format_roc_date(r.get("transaction_date")),
                "cancel_date": cancel_date,
                "cancel_type": cancel_type or "解約",
                "total_price_wan": float(r["total_price_wan"] or 0),
            }
        )

    payload = {
        "city": city_clean,
        "summary": {
            "total_cancellations": int(s_row.get("total_cancellations") or 0),
            "affected_projects": int(s_row.get("affected_projects") or 0),
            "total_amount_yi": float(s_row.get("total_amount_yi") or 0),
            "avg_total_price_wan": float(s_row.get("avg_total_price_wan") or 0),
            "latest_cancel_date": _format_roc_date(s_row.get("latest_cancel_roc")),
        },
        "quarterly_trend": trend_rows,
        "area_ranking": ranking_rows,
        "top_projects": project_rows,
        "recent_records": formatted_recent,
    }
    api_cache.set(cache_key, payload)
    return payload


@app.get("/api/risk/grace-period-pressure")
def get_grace_period_pressure(city: str = "all"):
    """
    間接觀測「交屋後 3~5 年（寬限期常見屆滿窗口）」純成屋轉手量與同區同建物型態折價比例。
    嚴格限縮成屋（is_presale = FALSE）並扣除未拆車位稀釋，改以「同行政區 × 同建物型態均價 85%」作為較客觀的折價基準。
    """
    city_clean = city.strip() if city else "all"
    cache_key = ("risk_grace_pressure_v2", city_clean)
    cached = api_cache.get(cache_key)
    if cached is not None:
        return cached

    city_filter = ""
    params: dict[str, Any] = {}
    if city_clean != "all":
        city_filter = "AND city = :city"
        params["city"] = city_clean

    trend_sql = f"""
        SELECT
            year,
            season,
            COUNT(*) AS total_count,
            COUNT(*) FILTER (WHERE building_age_at_transaction BETWEEN 2.5 AND 5.5) AS age3_5_count,
            COALESCE(
                ROUND(AVG(unit_price_per_ping) FILTER (WHERE building_age_at_transaction BETWEEN 2.5 AND 5.5 AND has_unsplit_berth = FALSE), 2),
                ROUND(AVG(unit_price_per_ping) FILTER (WHERE building_age_at_transaction BETWEEN 2.5 AND 5.5), 2),
                0
            ) AS age3_5_avg_price
        FROM housing_data_clean
        WHERE is_special_transaction = FALSE
          AND is_presale = FALSE
          AND transaction_western_date IS NOT NULL
          AND year BETWEEN 111 AND 125
          AND season BETWEEN 1 AND 4
          {city_filter}
        GROUP BY year, season
        ORDER BY year, season
    """

    min_area_cnt = 15 if city_clean == "all" else 5
    hotspot_sql = f"""
        WITH latest_q AS (
            SELECT MAX(year * 4 + season) AS max_q
            FROM housing_data_clean
            WHERE is_special_transaction = FALSE
              AND is_presale = FALSE
              AND year BETWEEN 111 AND 125
              AND season BETWEEN 1 AND 4
        ),
        recent_new AS (
            SELECT
                city,
                township,
                CASE
                    WHEN building_state LIKE '住宅大樓%' THEN '住宅大樓'
                    WHEN building_state LIKE '華廈%' THEN '華廈'
                    WHEN building_state LIKE '公寓%' THEN '公寓'
                    WHEN building_state LIKE '透天厝%' THEN '透天厝'
                    WHEN building_state LIKE '套房%' THEN '套房'
                    ELSE '其他'
                END AS btype_group,
                unit_price_per_ping
            FROM housing_data_clean, latest_q
            WHERE is_special_transaction = FALSE
              AND is_presale = FALSE
              AND has_unsplit_berth = FALSE
              AND building_age_at_transaction BETWEEN 2.5 AND 5.5
              AND (year * 4 + season) >= (latest_q.max_q - 3)
              AND township IS NOT NULL
              AND unit_price_per_ping > 0
              {city_filter}
        ),
        type_benchmark AS (
            SELECT
                city,
                township,
                btype_group,
                AVG(unit_price_per_ping) AS type_avg_p,
                COUNT(*) AS type_cnt
            FROM recent_new
            GROUP BY city, township, btype_group
        ),
        area_summary AS (
            SELECT
                r.city,
                r.township,
                COUNT(*) AS volume_4q,
                ROUND(AVG(r.unit_price_per_ping), 2) AS avg_price,
                COUNT(*) FILTER (WHERE tb.type_cnt >= 3 AND r.unit_price_per_ping < tb.type_avg_p * 0.85) AS discount_count
            FROM recent_new r
            JOIN type_benchmark tb
              ON r.city = tb.city AND r.township = tb.township AND r.btype_group = tb.btype_group
            GROUP BY r.city, r.township
        )
        SELECT
            city,
            township,
            volume_4q,
            avg_price,
            discount_count,
            ROUND(discount_count::numeric / NULLIF(volume_4q, 0) * 100, 1) AS discount_ratio_pct
        FROM area_summary
        WHERE volume_4q >= {min_area_cnt}
        ORDER BY volume_4q DESC, discount_ratio_pct DESC
        LIMIT 12
    """

    with engine.connect() as conn:
        trend_rows_raw = [dict(r) for r in conn.execute(text(trend_sql), params).mappings().all()]
        hotspot_rows = [dict(r) for r in conn.execute(text(hotspot_sql), params).mappings().all()]

    # 確保屋齡 3~5 年轉手趨勢季度連續不跳格（缺季自動補 0）
    if trend_rows_raw:
        p_map = {}
        for r in trend_rows_raw:
            y, s = int(r["year"]), int(r["season"])
            total_c = int(r["total_count"] or 0)
            a_c = int(r["age3_5_count"] or 0)
            p_map[(y, s)] = {
                "year": y,
                "season": s,
                "label": f"{y}-Q{s}",
                "total_count": total_c,
                "age3_5_count": a_c,
                "share_pct": round((a_c / total_c * 100.0), 2) if total_c > 0 else 0.0,
                "age3_5_avg_price": float(r["age3_5_avg_price"] or 0),
            }
        min_idx = min(y * 4 + (s - 1) for (y, s) in p_map)
        max_idx = max(y * 4 + (s - 1) for (y, s) in p_map)
        trend_rows = [
            p_map.get(
                (qi // 4, (qi % 4) + 1),
                {
                    "year": qi // 4,
                    "season": (qi % 4) + 1,
                    "label": f"{qi // 4}-Q{(qi % 4) + 1}",
                    "total_count": 0,
                    "age3_5_count": 0,
                    "share_pct": 0.0,
                    "age3_5_avg_price": 0.0,
                },
            )
            for qi in range(min_idx, max_idx + 1)
        ]
    else:
        trend_rows = []

    for r in hotspot_rows:
        r["avg_price"] = float(r["avg_price"] or 0)
        r["discount_ratio_pct"] = float(r["discount_ratio_pct"] or 0)

    # 若最末季申報量低於前一季 50%，視為尚未申報完整之尾季，改以前兩完整季計算季變動避免假性暴跌
    complete_rows = trend_rows
    if len(trend_rows) >= 3 and trend_rows[-2]["total_count"] > 0:
        if trend_rows[-1]["total_count"] < trend_rows[-2]["total_count"] * 0.50:
            complete_rows = trend_rows[:-1]

    recent_4 = complete_rows[-4:] if len(complete_rows) >= 4 else complete_rows
    recent_4q_count = sum(int(r["age3_5_count"] or 0) for r in recent_4)
    recent_4q_total = sum(int(r["total_count"] or 0) for r in recent_4)
    recent_4q_share = round((recent_4q_count / recent_4q_total * 100.0), 2) if recent_4q_total > 0 else 0.0

    qoq_change_pct = 0.0
    if len(complete_rows) >= 2:
        prev_c = int(complete_rows[-2]["age3_5_count"] or 0)
        curr_c = int(complete_rows[-1]["age3_5_count"] or 0)
        if prev_c > 0:
            qoq_change_pct = round(((curr_c - prev_c) / prev_c) * 100.0, 1)

    total_hotspot_vol = sum(int(r["volume_4q"] or 0) for r in hotspot_rows)
    total_hotspot_disc = sum(int(r["discount_count"] or 0) for r in hotspot_rows)
    avg_discount_ratio = round((total_hotspot_disc / total_hotspot_vol * 100.0), 1) if total_hotspot_vol > 0 else 0.0

    payload = {
        "city": city_clean,
        "summary": {
            "recent_4q_count": recent_4q_count,
            "recent_4q_share_pct": recent_4q_share,
            "qoq_change_pct": qoq_change_pct,
            "avg_discount_ratio_pct": avg_discount_ratio,
            "latest_quarter": complete_rows[-1]["label"] if complete_rows else "-",
        },
        "quarterly_trend": trend_rows,
        "hotspot_districts": hotspot_rows,
    }
    api_cache.set(cache_key, payload)
    return payload


# ==========================================
# 5. 官方住宅供給與空屋統計 API（內政部不動產資訊平台 E1040）
#    - 待售新成屋（按季，111Q1 ~ 114Q4）
#    - 低度使用（用電）住宅／空屋（按半年，111H1 ~ 114H2）
# ==========================================
def _parse_max_date_to_roc_period(max_date: Optional[str]):
    if not max_date:
        return None, None, None
    parts = str(max_date).strip().split("-")
    if len(parts) < 2:
        return None, None, None
    try:
        w_year = int(parts[0])
        month = int(parts[1])
        roc_year = w_year - 1911
        quarter = (month - 1) // 3 + 1
        half_year = 1 if month <= 6 else 2
        return roc_year, quarter, half_year
    except ValueError:
        return None, None, None


@app.get("/api/supply/summary")
def get_supply_summary(
    city: str = "臺南市",
    district: str = "all",
    max_date: Optional[str] = None,
):
    """回傳指定縣市（或行政區）對應查詢區間之最新「待售新成屋（季）」與「低度使用空屋（半年）」快訊。"""
    city_norm = (city or "臺南市").strip().replace("台", "臺")
    dist_norm = "全區" if not district or district.strip().lower() == "all" else district.strip().replace("台", "臺")
    roc_y, target_q, target_h = _parse_max_date_to_roc_period(max_date)

    cache_key = ("supply_summary", city_norm, dist_norm, roc_y, target_q, target_h)
    cached = api_cache.get(cache_key)
    if cached is not None:
        return cached

    nb_cond = "city = :city AND township = :township"
    vc_cond = "city = :city AND township = :township"
    params: dict[str, Any] = {"city": city_norm, "township": dist_norm}

    if roc_y is not None and target_q is not None:
        nb_cond += " AND (roc_year * 4 + quarter) <= :target_qk"
        params["target_qk"] = roc_y * 4 + target_q
    if roc_y is not None and target_h is not None:
        vc_cond += " AND (roc_year * 2 + half_year) <= :target_hk"
        params["target_hk"] = roc_y * 2 + target_h

    nb_sql = f"""
        SELECT period, roc_year, quarter, unsold_count
        FROM housing_newbuild_unsold_stats
        WHERE {nb_cond}
        ORDER BY roc_year DESC, quarter DESC
        LIMIT 2
    """
    vc_sql = f"""
        SELECT period, roc_year, half_year, vacant_count, vacant_rate
        FROM housing_vacancy_stats
        WHERE {vc_cond}
        ORDER BY roc_year DESC, half_year DESC
        LIMIT 2
    """

    with engine.connect() as conn:
        nb_rows = [dict(r) for r in conn.execute(text(nb_sql), params).mappings().all()]
        vc_rows = [dict(r) for r in conn.execute(text(vc_sql), params).mappings().all()]

        # 若使用者選的截止期早於資料庫最早期（111Q1），回退取最接近一期以便仍有參考
        if not nb_rows and roc_y is not None:
            nb_rows = [
                dict(r)
                for r in conn.execute(
                    text("""
                        SELECT period, roc_year, quarter, unsold_count
                        FROM housing_newbuild_unsold_stats
                        WHERE city = :city AND township = :township
                        ORDER BY roc_year ASC, quarter ASC
                        LIMIT 1
                    """),
                    {"city": city_norm, "township": dist_norm},
                ).mappings().all()
            ]
        if not vc_rows and roc_y is not None:
            vc_rows = [
                dict(r)
                for r in conn.execute(
                    text("""
                        SELECT period, roc_year, half_year, vacant_count, vacant_rate
                        FROM housing_vacancy_stats
                        WHERE city = :city AND township = :township
                        ORDER BY roc_year ASC, half_year ASC
                        LIMIT 1
                    """),
                    {"city": city_norm, "township": dist_norm},
                ).mappings().all()
            ]

    nb_payload = None
    if nb_rows:
        cur = nb_rows[0]
        prev = nb_rows[1] if len(nb_rows) > 1 else None
        cur_cnt = int(cur["unsold_count"])
        prev_cnt = int(prev["unsold_count"]) if prev else None
        qoq_delta = (cur_cnt - prev_cnt) if prev_cnt is not None else None
        qoq_pct = round((qoq_delta / prev_cnt) * 100.0, 1) if (prev_cnt and prev_cnt > 0 and qoq_delta is not None) else None
        nb_payload = {
            "period": cur["period"],
            "period_label": f"{cur['roc_year']}年Q{cur['quarter']}",
            "unsold_count": cur_cnt,
            "prev_period": prev["period"] if prev else None,
            "qoq_delta": qoq_delta,
            "qoq_pct": qoq_pct,
        }

    vc_payload = None
    if vc_rows:
        cur = vc_rows[0]
        prev = vc_rows[1] if len(vc_rows) > 1 else None
        cur_rate = float(cur["vacant_rate"]) if cur["vacant_rate"] is not None else None
        prev_rate = float(prev["vacant_rate"]) if (prev and prev["vacant_rate"] is not None) else None
        rate_delta = round(cur_rate - prev_rate, 2) if (cur_rate is not None and prev_rate is not None) else None
        half_txt = "上半年" if int(cur["half_year"]) == 1 else "下半年"
        vc_payload = {
            "period": cur["period"],
            "period_label": f"{cur['roc_year']}{half_txt}",
            "vacant_count": int(cur["vacant_count"]),
            "vacant_rate": cur_rate,
            "prev_period": prev["period"] if prev else None,
            "rate_delta_pp": rate_delta,
        }

    payload = {
        "city": city_norm,
        "district": dist_norm,
        "newbuild": nb_payload,
        "vacancy": vc_payload,
    }
    api_cache.set(cache_key, payload)
    return payload


@app.get("/api/supply/overview")
def get_supply_overview(city: str = "all", district: str = "all"):
    """
    回傳全台、單一縣市或單一行政區之「待售新成屋（季度趨勢）」與「低度使用空屋（半年度趨勢與排行）」。
    """
    city_clean = "all" if not city or city.strip().lower() == "all" else city.strip().replace("台", "臺")
    dist_clean = "all" if not district or district.strip().lower() == "all" else district.strip().replace("台", "臺")

    cache_key = ("supply_overview", city_clean, dist_clean)
    cached = api_cache.get(cache_key)
    if cached is not None:
        return cached

    params: dict[str, Any] = {}
    if city_clean == "all":
        nb_trend_sql = """
            SELECT period, roc_year, quarter, SUM(unsold_count) AS unsold_count
            FROM housing_newbuild_unsold_stats
            WHERE township = '全區'
            GROUP BY period, roc_year, quarter
            ORDER BY roc_year, quarter
        """
        vc_trend_sql = """
            SELECT
                period, roc_year, half_year,
                SUM(vacant_count) AS vacant_count,
                ROUND(
                    SUM(vacant_count)::numeric
                    / NULLIF(SUM(CASE WHEN vacant_rate > 0 THEN vacant_count::numeric / (vacant_rate / 100.0) ELSE 0 END), 0)
                    * 100.0,
                    2
                ) AS vacant_rate
            FROM housing_vacancy_stats
            WHERE township = '全區'
            GROUP BY period, roc_year, half_year
            ORDER BY roc_year, half_year
        """
        rank_sql = """
            WITH latest_nb AS (
                SELECT period FROM housing_newbuild_unsold_stats ORDER BY roc_year DESC, quarter DESC LIMIT 1
            ),
            latest_vc AS (
                SELECT period FROM housing_vacancy_stats ORDER BY roc_year DESC, half_year DESC LIMIT 1
            )
            SELECT
                n.city AS area_name,
                n.city,
                '全區' AS township,
                n.unsold_count,
                COALESCE(v.vacant_count, 0) AS vacant_count,
                COALESCE(v.vacant_rate, 0) AS vacant_rate
            FROM housing_newbuild_unsold_stats n
            JOIN latest_nb ln ON n.period = ln.period
            LEFT JOIN housing_vacancy_stats v
                ON v.city = n.city AND v.township = '全區'
                AND v.period = (SELECT period FROM latest_vc)
            WHERE n.township = '全區'
            ORDER BY n.unsold_count DESC
            LIMIT 12
        """
        districts_list: list[str] = []
    else:
        params["city"] = city_clean
        target_town = "全區" if dist_clean == "all" else dist_clean
        params["township"] = target_town
        nb_trend_sql = """
            SELECT period, roc_year, quarter, unsold_count
            FROM housing_newbuild_unsold_stats
            WHERE city = :city AND township = :township
            ORDER BY roc_year, quarter
        """
        vc_trend_sql = """
            SELECT period, roc_year, half_year, vacant_count, vacant_rate
            FROM housing_vacancy_stats
            WHERE city = :city AND township = :township
            ORDER BY roc_year, half_year
        """
        rank_sql = """
            WITH latest_nb AS (
                SELECT period FROM housing_newbuild_unsold_stats ORDER BY roc_year DESC, quarter DESC LIMIT 1
            ),
            latest_vc AS (
                SELECT period FROM housing_vacancy_stats ORDER BY roc_year DESC, half_year DESC LIMIT 1
            )
            SELECT
                n.township AS area_name,
                n.city,
                n.township,
                n.unsold_count,
                COALESCE(v.vacant_count, 0) AS vacant_count,
                COALESCE(v.vacant_rate, 0) AS vacant_rate
            FROM housing_newbuild_unsold_stats n
            JOIN latest_nb ln ON n.period = ln.period
            LEFT JOIN housing_vacancy_stats v
                ON v.city = n.city AND v.township = n.township
                AND v.period = (SELECT period FROM latest_vc)
            WHERE n.city = :city AND n.township != '全區'
            ORDER BY n.unsold_count DESC
            LIMIT 12
        """
        districts_list = []

    with engine.connect() as conn:
        nb_trend = [dict(r) for r in conn.execute(text(nb_trend_sql), params).mappings().all()]
        vc_trend = [dict(r) for r in conn.execute(text(vc_trend_sql), params).mappings().all()]
        area_rank = [dict(r) for r in conn.execute(text(rank_sql), params).mappings().all()]
        if city_clean != "all":
            d_rows = conn.execute(
                text("""
                    SELECT DISTINCT township
                    FROM housing_newbuild_unsold_stats
                    WHERE city = :city AND township != '全區'
                    ORDER BY township
                """),
                {"city": city_clean},
            ).fetchall()
            districts_list = [r[0] for r in d_rows]

    for r in nb_trend:
        r["unsold_count"] = int(r["unsold_count"] or 0)
        r["label"] = f"{r['roc_year']}-Q{r['quarter']}"

    for r in vc_trend:
        r["vacant_count"] = int(r["vacant_count"] or 0)
        r["vacant_rate"] = float(r["vacant_rate"] or 0)
        r["label"] = f"{r['roc_year']}-H{r['half_year']}"

    for r in area_rank:
        r["unsold_count"] = int(r["unsold_count"] or 0)
        r["vacant_count"] = int(r["vacant_count"] or 0)
        r["vacant_rate"] = float(r["vacant_rate"] or 0)

    latest_nb = nb_trend[-1] if nb_trend else None
    prev_nb = nb_trend[-2] if len(nb_trend) >= 2 else None
    nb_qoq_pct = (
        round(((latest_nb["unsold_count"] - prev_nb["unsold_count"]) / prev_nb["unsold_count"]) * 100.0, 1)
        if (latest_nb and prev_nb and prev_nb["unsold_count"] > 0)
        else 0.0
    )

    latest_vc = vc_trend[-1] if vc_trend else None
    prev_vc = vc_trend[-2] if len(vc_trend) >= 2 else None
    vc_rate_delta = (
        round(latest_vc["vacant_rate"] - prev_vc["vacant_rate"], 2)
        if (latest_vc and prev_vc)
        else 0.0
    )

    payload = {
        "city": city_clean,
        "district": dist_clean,
        "districts": districts_list,
        "summary": {
            "latest_newbuild_period": latest_nb["label"] if latest_nb else "-",
            "unsold_count": latest_nb["unsold_count"] if latest_nb else 0,
            "unsold_qoq_pct": nb_qoq_pct,
            "latest_vacancy_period": (
                f"{latest_vc['roc_year']}{'上半年' if latest_vc['half_year'] == 1 else '下半年'}"
                if latest_vc else "-"
            ),
            "vacant_count": latest_vc["vacant_count"] if latest_vc else 0,
            "vacant_rate": latest_vc["vacant_rate"] if latest_vc else 0.0,
            "vacant_rate_delta_pp": vc_rate_delta,
        },
        "newbuild_quarterly_trend": nb_trend,
        "vacancy_halfyear_trend": vc_trend,
        "area_ranking": area_rank,
    }
    api_cache.set(cache_key, payload)
    return payload
