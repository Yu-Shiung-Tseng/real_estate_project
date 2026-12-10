from typing import Any, Optional

from fastapi import APIRouter
from sqlalchemy import text

from core import api_cache, engine

router = APIRouter(tags=["Risk"])


def _format_roc_date(raw_val: Optional[str]) -> str:
    if not raw_val:
        return "-"
    s = str(raw_val).strip()
    if len(s) >= 7 and s[:7].isdigit():
        roc_y = int(s[:3])
        return f"{roc_y + 1911}-{s[3:5]}-{s[5:7]}"
    return s


@router.get("/api/risk/presale-cancellations")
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


@router.get("/api/risk/grace-period-pressure")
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
