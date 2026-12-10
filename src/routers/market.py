from typing import List, Optional

from fastapi import APIRouter, Query
from sqlalchemy import text

from core import (
    DATE_YM_PATTERN,
    PURE_AVG_SQL,
    PURE_MEDIAN_SQL,
    api_cache,
    build_filter_query,
    engine,
    query_quarterly_trends,
)
from ml_engine import forecast_quarterly_trend

router = APIRouter(tags=["Market"])


@router.get("/api/districts")
def get_districts(city: str):
    """根據精確的 city 欄位回傳行政區清單。"""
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


@router.get("/api/stats")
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
    cache_key = (
        "stats_v2",
        city,
        district,
        min_price,
        max_price,
        min_age,
        max_age,
        min_date,
        max_date,
        tx_type,
        btypes_key,
    )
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


@router.get("/api/trends")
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

    data = query_quarterly_trends(
        city, district, min_age, max_age, min_date, max_date, building_types, tx_type=tx_type
    )
    api_cache.set(cache_key, data)
    return data


@router.get("/api/transactions")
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
    """回傳最新成交明細（含拆車位與預售屋標記，加上 LIMIT 防護）。"""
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


@router.get("/api/map-data")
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
    cache_key = (
        "map_data_v2",
        city,
        mode,
        min_date,
        max_date,
        min_age,
        max_age,
        min_price,
        max_price,
        tx_type,
        btypes_key,
    )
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


@router.get("/api/ml/forecast")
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

    rows = query_quarterly_trends(
        city, district, min_age, max_age, None, max_date, building_types, tx_type=tx_type
    )
    use_district = bool(district and district.strip() != "all")
    data = forecast_quarterly_trend(rows, horizon=horizon, use_district=use_district)
    api_cache.set(cache_key, data)
    return data
