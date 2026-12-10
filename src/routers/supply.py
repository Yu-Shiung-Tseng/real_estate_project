from typing import Any, Optional

from fastapi import APIRouter, Query
from sqlalchemy import text

from core import DATE_YM_PATTERN, api_cache, engine

router = APIRouter(tags=["Supply"])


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


@router.get("/api/supply/summary")
def get_supply_summary(
    city: str = "臺南市",
    district: str = "all",
    max_date: Optional[str] = Query(None, pattern=DATE_YM_PATTERN),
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


@router.get("/api/supply/overview")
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
