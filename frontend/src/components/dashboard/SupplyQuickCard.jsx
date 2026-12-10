import React from "react";
import { Link } from "react-router-dom";

export function SupplyQuickCard({ scopeTitle, supplySummary, isLoading }) {
  const nbInfo = supplySummary?.newbuild;
  const vcInfo = supplySummary?.vacancy;

  return (
    <div className="rounded border border-[#DEDBD2] bg-white">
      <div className="flex items-center justify-between border-b border-[#DEDBD2] bg-[#F4F2EC] px-3.5 py-2.5">
        <h3 className="text-xs font-bold text-[#141923]">新成屋與空屋（{scopeTitle}）</h3>
        <Link
          to="/dashboard/risk-watch#supply-section"
          className="text-xs font-semibold text-[#0F4C5C] hover:underline"
        >
          走勢 →
        </Link>
      </div>

      <div className="divide-y divide-[#DEDBD2]">
        <div className="px-3.5 py-3">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[#3F4959]">待售新成屋</span>
            <span className="text-[#596374] tabular-nums">{nbInfo?.period_label || "—"}</span>
          </div>
          {isLoading ? (
            <p className="mt-1 text-xs text-[#596374]">載入中...</p>
          ) : nbInfo ? (
            <div className="mt-1 flex items-baseline justify-between tabular-nums">
              <span className="text-lg font-bold text-[#141923]">
                {nbInfo.unsold_count.toLocaleString()}{" "}
                <span className="text-xs font-normal text-[#596374]">宅</span>
              </span>
              {nbInfo.qoq_pct !== null && (
                <span
                  className={`text-xs font-semibold ${
                    nbInfo.qoq_pct > 0 ? "text-[#B91C1C]" : "text-[#3F4959]"
                  }`}
                >
                  季 {nbInfo.qoq_pct > 0 ? `+${nbInfo.qoq_pct}%` : `${nbInfo.qoq_pct}%`}
                </span>
              )}
            </div>
          ) : (
            <p className="mt-1 text-xs text-[#596374]">無紀錄</p>
          )}
        </div>

        <div className="px-3.5 py-3">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[#3F4959]">低度使用空屋</span>
            <span className="text-[#596374] tabular-nums">{vcInfo?.period_label || "—"}</span>
          </div>
          {isLoading ? (
            <p className="mt-1 text-xs text-[#596374]">載入中...</p>
          ) : vcInfo ? (
            <div className="mt-1 flex items-baseline justify-between tabular-nums">
              <span className="text-lg font-bold text-[#141923]">
                {vcInfo.vacant_count.toLocaleString()}{" "}
                <span className="text-xs font-normal text-[#596374]">宅</span>
              </span>
              <span className="text-sm font-bold text-[#B91C1C]">
                {vcInfo.vacant_rate != null ? `${vcInfo.vacant_rate}%` : "—"}
                {vcInfo.rate_delta_pp !== null && (
                  <span className="ml-1 text-xs font-normal text-[#596374]">
                    ({vcInfo.rate_delta_pp > 0 ? `+${vcInfo.rate_delta_pp}` : vcInfo.rate_delta_pp}pp)
                  </span>
                )}
              </span>
            </div>
          ) : (
            <p className="mt-1 text-xs text-[#596374]">無紀錄</p>
          )}
        </div>
      </div>

      <div className="border-t border-[#ECEAE2] px-3.5 py-2 text-xs text-[#596374]">
        內政部不動產資訊平台第二版口徑
      </div>
    </div>
  );
}

export default SupplyQuickCard;
