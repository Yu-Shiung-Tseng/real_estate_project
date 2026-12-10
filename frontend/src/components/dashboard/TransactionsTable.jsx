import React, { useEffect, useMemo, useState } from "react";
import {
  MagnifyingGlassIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ArrowsUpDownIcon,
} from "@heroicons/react/24/outline";

export function TransactionsTable({ detailList = [], totalCount = 0, avgPrice = 0 }) {
  const [searchTerm, setSearchTerm] = useState("");
  const [sortConfig, setSortConfig] = useState({ key: null, direction: "desc" });
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 15;

  useEffect(() => {
    setCurrentPage(1);
  }, [detailList]);

  const filteredData = useMemo(() => {
    const kw = searchTerm.trim().toLowerCase();
    if (!kw) return detailList;
    return detailList.filter((item) =>
      item.address ? item.address.toLowerCase().includes(kw) : false
    );
  }, [detailList, searchTerm]);

  const handleSort = (key) => {
    setSortConfig((prev) => ({
      key,
      direction: prev.key === key && prev.direction === "desc" ? "asc" : "desc",
    }));
  };

  const sortedData = useMemo(() => {
    if (!sortConfig.key) return filteredData;
    return [...filteredData].sort((a, b) => {
      const aVal = a[sortConfig.key] || 0;
      const bVal = b[sortConfig.key] || 0;
      return sortConfig.direction === "asc" ? aVal - bVal : bVal - aVal;
    });
  }, [filteredData, sortConfig]);

  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentItems = sortedData.slice(indexOfFirstItem, indexOfLastItem);
  const totalPages = Math.ceil(sortedData.length / itemsPerPage);

  return (
    <section aria-label="成交明細" className="min-w-0 rounded border border-[#DEDBD2] bg-white">
      <div className="flex flex-col justify-between gap-3 border-b border-[#DEDBD2] bg-[#F4F2EC] px-4 py-3 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-baseline gap-2 min-w-0">
          <h2 className="text-base font-bold text-[#141923]">成交明細</h2>
          <span className="text-xs text-[#596374] tabular-nums">
            {totalCount > detailList.length && detailList.length > 0
              ? `顯示最新 ${detailList.length.toLocaleString()} 筆（總計 ${totalCount.toLocaleString()} 筆）`
              : `共 ${detailList.length.toLocaleString()} 筆`}
          </span>
        </div>

        <div className="relative w-full sm:w-64">
          <MagnifyingGlassIcon className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#596374]" />
          <input
            type="text"
            aria-label="搜尋路名或地址"
            placeholder="搜尋路名或地址..."
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setCurrentPage(1);
            }}
            className="h-8 w-full rounded border border-[#C9C4B8] bg-white pl-8 pr-2.5 text-xs text-[#141923] placeholder:text-[#596374] focus:border-[#0F4C5C] focus:outline-none"
          />
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[880px] table-auto text-left text-[13px]">
          <thead>
            <tr className="border-b border-[#DEDBD2] bg-[#F4F2EC] text-xs font-semibold text-[#3F4959]">
              <th className="py-2.5 px-3.5">交易日期</th>
              <th className="py-2.5 px-3.5">地址</th>
              <th className="py-2.5 px-3.5">型態</th>
              <th className="py-2.5 px-3.5">屋齡</th>
              <th className="py-2.5 px-3.5 text-right">
                <button
                  type="button"
                  onClick={() => handleSort("total_price")}
                  className="inline-flex items-center gap-1 font-semibold text-[#3F4959] hover:text-[#0F4C5C]"
                >
                  總價 (元)
                  <ArrowsUpDownIcon
                    className={`h-3.5 w-3.5 ${
                      sortConfig.key === "total_price" ? "text-[#0F4C5C]" : "text-[#8A94A3]"
                    }`}
                  />
                </button>
              </th>
              <th className="py-2.5 px-3.5 text-right">
                <button
                  type="button"
                  onClick={() => handleSort("unit_price_per_ping")}
                  className="inline-flex items-center gap-1 font-semibold text-[#3F4959] hover:text-[#0F4C5C]"
                >
                  單價 (萬/坪)
                  <ArrowsUpDownIcon
                    className={`h-3.5 w-3.5 ${
                      sortConfig.key === "unit_price_per_ping"
                        ? "text-[#0F4C5C]"
                        : "text-[#8A94A3]"
                    }`}
                  />
                </button>
              </th>
              <th className="py-2.5 px-3.5 text-right">坪數</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#ECEAE2]">
            {currentItems.length > 0 ? (
              currentItems.map((item, idx) => {
                const isLowPrice =
                  !item.has_unsplit_berth &&
                  item.unit_price_per_ping &&
                  avgPrice &&
                  item.unit_price_per_ping < avgPrice * 0.7;
                const rowKey =
                  item.serial_number ||
                  `${item.transaction_western_date}-${item.address}-${item.total_price}-${idx}`;
                return (
                  <tr key={rowKey} className="hover:bg-[#F6F5F1] transition-colors">
                    <td className="py-2.5 px-3.5 text-[#3F4959] tabular-nums whitespace-nowrap">
                      {item.transaction_western_date}
                    </td>
                    <td className="py-2.5 px-3.5 font-medium text-[#141923]">
                      <span>{item.address}</span>
                      {item.is_presale && (
                        <span className="ml-2 text-xs font-semibold text-[#0F4C5C]">[預售]</span>
                      )}
                      {item.has_unsplit_berth && (
                        <span className="ml-2 text-xs text-[#596374]">[未拆車位]</span>
                      )}
                      {isLowPrice && (
                        <span className="ml-2 text-xs font-semibold text-[#B91C1C]">
                          [低於均價3成]
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3.5 text-[#3F4959] whitespace-nowrap">
                      {item.building_state}
                    </td>
                    <td className="py-2.5 px-3.5 text-[#3F4959] tabular-nums whitespace-nowrap">
                      {item.is_presale
                        ? "預售"
                        : item.building_age_at_transaction != null
                        ? `${item.building_age_at_transaction} 年`
                        : "—"}
                    </td>
                    <td className="py-2.5 px-3.5 text-right font-semibold text-[#B91C1C] tabular-nums whitespace-nowrap">
                      {item.total_price?.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3.5 text-right font-bold text-[#141923] tabular-nums whitespace-nowrap">
                      {item.unit_price_per_ping?.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3.5 text-right text-[#3F4959] tabular-nums whitespace-nowrap">
                      {item.building_pings} 坪
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan="7" className="px-4 py-12 text-center text-sm text-[#596374]">
                  查無符合條件的成交紀錄
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#DEDBD2] px-4 py-2.5 text-xs text-[#3F4959]">
          <span className="tabular-nums">
            第 {indexOfFirstItem + 1}–{Math.min(indexOfLastItem, sortedData.length)} 筆，共{" "}
            {sortedData.length.toLocaleString()} 筆
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="inline-flex items-center gap-1 rounded border border-[#C9C4B8] bg-white px-2.5 py-1 font-medium text-[#141923] hover:bg-[#F4F2EC] disabled:opacity-40"
            >
              <ChevronLeftIcon className="h-3.5 w-3.5" /> 上一頁
            </button>
            <span className="font-semibold text-[#141923] tabular-nums">
              {currentPage} / {totalPages}
            </span>
            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="inline-flex items-center gap-1 rounded border border-[#C9C4B8] bg-white px-2.5 py-1 font-medium text-[#141923] hover:bg-[#F4F2EC] disabled:opacity-40"
            >
              下一頁 <ChevronRightIcon className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

export default TransactionsTable;
