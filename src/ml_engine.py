import math
from typing import Any, Dict, List

import numpy as np
import pandas as pd
from sklearn.linear_model import Ridge


def next_quarter(year: int, season: int, steps: int = 1) -> tuple[int, int]:
    """依民國年與季別（1~4）向後推算 steps 季。"""
    total_q = year * 4 + (season - 1) + steps
    return total_q // 4, (total_q % 4) + 1


def _quarter_index(years: np.ndarray, seasons: np.ndarray) -> np.ndarray:
    """轉換為真實連續日曆季數，缺季時不會壓縮時間軸。"""
    return years.astype(int) * 4 + (seasons.astype(int) - 1)


def _build_trend_features(t_rel: np.ndarray, seasons: np.ndarray) -> np.ndarray:
    """建立真實時間座標與季度週期特徵矩陣。"""
    t = t_rel.astype(float)
    q1 = (seasons == 1).astype(float)
    q2 = (seasons == 2).astype(float)
    q3 = (seasons == 3).astype(float)
    return np.column_stack([t, q1, q2, q3])


def _core_predict(
    df: pd.DataFrame,
    value_col: str,
    horizon: int,
    decay: float = 0.86,
    alpha: float = 5.0,
) -> tuple[np.ndarray, float]:
    """
    核心預測函式（線上預測與多步滾動回測共用完全同一套邏輯）：
    1. 以真實日曆季數為時間座標，缺季不壓縮斜率。
    2. 僅對極低樣本季（<30 筆）做可靠度降權，避免過去暴量多頭季主導斜率。
    3. 以最後一筆完整季為基準平滑外推增量斜率（clamped_slope），完全消除截距跳階。
    """
    y_raw = df[value_col].astype(float).to_numpy()
    years = df["year"].astype(int).to_numpy()
    seasons = df["season"].astype(int).to_numpy()

    q_abs = _quarter_index(years, seasons)
    t_rel = (q_abs - q_abs[0]).astype(float)
    t_last = float(t_rel[-1])

    y_log = np.log(np.clip(y_raw, 1.0, None))

    weights = np.power(decay, t_last - t_rel)
    if "volume" in df.columns:
        vol = np.clip(df["volume"].astype(float).to_numpy(), 1.0, None)
        reliability = np.minimum(vol, 30.0) / 30.0
        weights = weights * np.maximum(reliability, 0.25)

    X = _build_trend_features(t_rel, seasons)
    model = Ridge(alpha=alpha)
    model.fit(X, y_log, sample_weight=weights)

    fitted_log = model.predict(X)
    last_actual_log = float(y_log[-1])
    last_fitted_log = float(fitted_log[-1])
    anchor_gap = last_actual_log - last_fitted_log

    residuals = y_log - fitted_log
    weighted_var = float(np.average(residuals ** 2, weights=weights))
    in_sample_sigma = max(math.sqrt(weighted_var), 0.025)

    long_slope = float(model.coef_[0])

    # 融合近 4～5 季實質斜率，反映近期降溫或盤整，而非純粹外推早年多頭
    recent_slope = long_slope
    if len(df) >= 5:
        lookback_idx = max(0, len(df) - 5)
        dt_recent = float(t_rel[-1] - t_rel[lookback_idx])
        if dt_recent > 0:
            recent_slope = float((y_log[-1] - y_log[lookback_idx]) / dt_recent)

    blended_slope = 0.50 * long_slope + 0.50 * recent_slope
    clamped_slope = float(np.clip(blended_slope, -0.025, 0.025))

    q_coefs = model.coef_[1:4]
    last_year = int(years[-1])
    last_season = int(seasons[-1])
    last_seasonal = float(q_coefs[last_season - 1]) if last_season in (1, 2, 3) else 0.0

    # 增量阻尼外推（以 last_fitted_log 為錨點加上季節性差值與阻尼斜率，確保 h=0 嚴格連續）
    damping = 0.72
    cum_damped_steps = 0.0
    future_preds: List[float] = []

    for h in range(1, horizon + 1):
        _, f_season = next_quarter(last_year, last_season, h)
        cum_damped_steps += damping ** (h - 1)
        seasonal_effect = float(q_coefs[f_season - 1]) if f_season in (1, 2, 3) else 0.0
        raw_future_log = last_fitted_log + clamped_slope * cum_damped_steps + (seasonal_effect - last_seasonal)
        adj_future_log = raw_future_log + anchor_gap * (0.60 ** h)
        future_preds.append(round(float(np.exp(adj_future_log)), 2))

    return np.array(future_preds, dtype=float), in_sample_sigma


def _fit_and_backtest(
    df: pd.DataFrame,
    value_col: str,
    horizon: int,
) -> tuple[np.ndarray, float, float, int]:
    """執行預測與口徑一致之多步滾動原點回測（h = 1..horizon）。"""
    preds, in_sample_sigma = _core_predict(df, value_col, horizon)

    n = len(df)
    q_abs_all = _quarter_index(df["year"].to_numpy(), df["season"].to_numpy())
    price_by_q = {int(q): float(v) for q, v in zip(q_abs_all, df[value_col].astype(float).to_numpy())}

    horizon_apes: List[float] = []
    step_norm_log_errors: List[float] = []
    backtest_horizon_used = horizon

    min_train = 8
    if n >= min_train + horizon:
        start_cut = max(min_train, n - horizon - 3)
        end_cut = n - horizon
        for cut in range(start_cut, end_cut + 1):
            sub_df = df.iloc[:cut].reset_index(drop=True)
            bt_preds, _ = _core_predict(sub_df, value_col, horizon)
            base_q = int(q_abs_all[cut - 1])
            for h_idx in range(horizon):
                h = h_idx + 1
                actual = price_by_q.get(base_q + h)
                if actual and actual > 0:
                    pred_v = float(bt_preds[h_idx])
                    err_log = abs(math.log(actual) - math.log(max(pred_v, 1.0)))
                    step_norm_log_errors.append(err_log / math.sqrt(h))
                    if h == horizon:
                        horizon_apes.append(abs(actual - pred_v) / actual * 100.0)

    if not horizon_apes and n >= 7:
        backtest_horizon_used = 1
        for cut in range(max(5, n - 4), n):
            sub_df = df.iloc[:cut].reset_index(drop=True)
            bt_preds, _ = _core_predict(sub_df, value_col, 1)
            actual = float(df[value_col].iloc[cut])
            if actual > 0:
                pred_v = float(bt_preds[0])
                horizon_apes.append(abs(actual - pred_v) / actual * 100.0)
                step_norm_log_errors.append(abs(math.log(actual) - math.log(max(pred_v, 1.0))))

    if horizon_apes:
        mape_pct = float(np.mean(horizon_apes))
    else:
        mape_pct = round(in_sample_sigma * 100.0, 2)

    if step_norm_log_errors:
        oos_sigma = math.sqrt(float(np.mean(np.square(step_norm_log_errors))))
        calibrated_sigma = max(in_sample_sigma, min(oos_sigma, 0.12))
    else:
        calibrated_sigma = in_sample_sigma

    return preds, calibrated_sigma, round(min(mape_pct, 35.0), 2), backtest_horizon_used


def forecast_quarterly_trend(
    rows: List[Dict[str, Any]],
    horizon: int = 4,
    use_district: bool = False,
) -> Dict[str, Any]:
    """
    根據歷史實際交易季度走勢，推估未來 horizon 季單價方向與 80% 預測區間。
    若最新一季為「尚未完整申報之尾季」（成交量低於前 4 季中位數 50%），會自動排除該尾季以免扭曲趨勢與錨點。
    """
    if not rows:
        return {
            "available": False,
            "reason": "歷史季度資料不足，無法建立趨勢推估",
            "forecast": [],
        }

    df = pd.DataFrame(rows)
    df["year"] = df["year"].astype(int)
    df["season"] = df["season"].astype(int)
    df["district_avg"] = pd.to_numeric(df["district_avg"], errors="coerce")
    df["city_avg"] = pd.to_numeric(df["city_avg"], errors="coerce")
    df["district_volume"] = pd.to_numeric(df.get("district_volume", 1), errors="coerce").fillna(1)
    df["city_volume"] = pd.to_numeric(df.get("city_volume", 1), errors="coerce").fillna(1)
    df = df.dropna(subset=["district_avg", "city_avg"]).sort_values(["year", "season"]).reset_index(drop=True)

    # 紀錄原始最新一季標籤供前端對齊，同時偵測不完整申報尾季
    raw_last_label = f"{int(df['year'].iloc[-1])}-Q{int(df['season'].iloc[-1])}" if len(df) > 0 else ""
    excluded_partial_quarter = None
    if len(df) >= 6:
        prev_4_city_med = float(df["city_volume"].iloc[-5:-1].median())
        last_city_vol = float(df["city_volume"].iloc[-1])
        if prev_4_city_med > 20 and last_city_vol < prev_4_city_med * 0.50:
            excluded_partial_quarter = raw_last_label
            df = df.iloc[:-1].reset_index(drop=True)

    if len(df) > 28:
        df = df.tail(28).reset_index(drop=True)

    if len(df) < 5:
        return {
            "available": False,
            "reason": "符合條件的完整歷史季數少於 5 季，暫不提供趨勢推估",
            "forecast": [],
        }

    target_df = df[["year", "season", "district_avg", "district_volume"]].rename(
        columns={"district_volume": "volume"}
    )
    city_df = df[["year", "season", "city_avg"]].copy()
    city_df["volume"] = 100.0

    # 若排除了不完整尾季，多預測 1 步（覆蓋該尾季＋後續 horizon 季）以與圖表完整銜接
    steps_to_predict = horizon + (1 if excluded_partial_quarter else 0)

    dist_preds, sigma_log, mape_pct, bt_horizon = _fit_and_backtest(
        target_df, value_col="district_avg", horizon=steps_to_predict
    )

    avg_recent_vol = float(df["district_volume"].tail(4).mean())
    if use_district and avg_recent_vol < 60:
        city_preds, city_sigma, _, _ = _fit_and_backtest(
            city_df, value_col="city_avg", horizon=steps_to_predict
        )
        last_city = float(df["city_avg"].iloc[-1])
        last_dist = float(df["district_avg"].iloc[-1])
        if last_city > 0 and last_dist > 0:
            city_scaled_preds = last_dist * (city_preds / last_city)
            shrink_weight = avg_recent_vol / (avg_recent_vol + 25.0)
            dist_preds = shrink_weight * dist_preds + (1.0 - shrink_weight) * city_scaled_preds
            sigma_log = shrink_weight * sigma_log + (1.0 - shrink_weight) * max(city_sigma, 0.03)

    last_year = int(df["year"].iloc[-1])
    last_season = int(df["season"].iloc[-1])
    last_actual = float(df["district_avg"].iloc[-1])

    z_score = 1.2816
    start_idx = 1 if excluded_partial_quarter else 0
    forecast_points: List[Dict[str, Any]] = []
    for offset in range(horizon):
        idx = start_idx + offset
        h = idx + 1
        f_year, f_season = next_quarter(last_year, last_season, h)
        pred_val = float(dist_preds[idx])
        band_log = z_score * sigma_log * math.sqrt(offset + 1)
        lower = round(pred_val * math.exp(-band_log), 2)
        upper = round(pred_val * math.exp(band_log), 2)
        forecast_points.append(
            {
                "year": f_year,
                "season": f_season,
                "label": f"{f_year}-Q{f_season}",
                "predicted_price": round(pred_val, 2),
                "lower_bound": max(lower, 1.0),
                "upper_bound": upper,
            }
        )

    final_pred = forecast_points[-1]["predicted_price"]
    expected_change_pct = round(((final_pred - last_actual) / last_actual) * 100.0, 2) if last_actual > 0 else 0.0

    if expected_change_pct >= 2.0:
        trend_direction = "偏多推估"
    elif expected_change_pct <= -2.0:
        trend_direction = "偏空推估"
    else:
        trend_direction = "區間盤整"

    return {
        "available": True,
        "model_name": "阻尼季節性時間序列（純依歷史價量，未含利率與政策變數）",
        "training_quarters": int(len(df)),
        "last_actual_quarter": raw_last_label,
        "last_complete_quarter": f"{last_year}-Q{last_season}",
        "excluded_partial_quarter": excluded_partial_quarter,
        "last_actual_price": round(last_actual, 2),
        "horizon_quarters": horizon,
        "final_predicted_price": final_pred,
        "expected_change_pct": expected_change_pct,
        "trend_direction": trend_direction,
        "backtest_mape": mape_pct,
        "backtest_horizon": min(bt_horizon, horizon),
        "forecast": forecast_points,
    }
