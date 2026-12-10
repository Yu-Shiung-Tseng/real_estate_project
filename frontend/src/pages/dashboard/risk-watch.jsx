import React, { useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import {
  MagnifyingGlassIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from "@heroicons/react/24/outline";
import axios from "axios";
import { EChartsBox } from "@/utils/echarts";

const API_BASE_URL = import.meta.env.VITE_API_URL || "";
const api = axios.create({ baseURL: API_BASE_URL });

const CITIES = [
  "all", "基隆市", "臺北市", "新北市", "桃園市", "新竹市", "新竹縣", "苗栗縣", "臺中市",
  "彰化縣", "南投縣", "雲林縣", "嘉義市", "嘉義縣", "臺南市", "高雄市", "屏東縣",
  "宜蘭縣", "花蓮縣", "臺東縣", "澎湖縣", "金門縣", "連江縣",
];

const SELECT_CLASS =
  "h-9 rounded border border-[#C9C4B8] bg-white px-2.5 text-sm text-[#141923] focus:border-[#0F4C5C] focus:outline-none cursor-pointer";

export function RiskWatchPage() {
  const location = useLocation();
  const [selectedCity, setSelectedCity] = useState("all");
  const [selectedDistrict, setSelectedDistrict] = useState("all");

  const [cancelData, setCancelData] = useState(null);
  const [pressureData, setPressureData] = useState(null);
  const [supplyData, setSupplyData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSupplyLoading, setIsSupplyLoading] = useState(true);
  const [apiError, setApiError] = useState("");
  const [retryTick, setRetryTick] = useState(0);

  const [projectSearch, setProjectSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  useEffect(() => {
    if (location.hash === "#supply-section") {
      setTimeout(() => {
        document.getElementById("supply-section")?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 150);
    }
  }, [location.hash]);

  useEffect(() => {
    let isCancelled = false;
    setIsLoading(true);
    setApiError("");
    setCurrentPage(1);

    Promise.all([
      api.get("/api/risk/presale-cancellations", { params: { city: selectedCity } }),
      api.get("/api/risk/grace-period-pressure", { params: { city: selectedCity } }),
    ])
      .then(([cancelRes, pressureRes]) => {
        if (isCancelled) return;
        setCancelData(cancelRes.data);
        setPressureData(pressureRes.data);
      })
      .catch((err) => {
        console.error("載入解約與賣壓資料失敗:", err);
        if (!isCancelled) setApiError("資料連線失敗，請點擊重新載入。");
      })
      .finally(() => {
        if (!isCancelled) setIsLoading(false);
      });

    return () => {
      isCancelled = true;
    };
  }, [selectedCity, retryTick]);

  useEffect(() => {
    let isCancelled = false;
    setIsSupplyLoading(true);

    api
      .get("/api/supply/overview", { params: { city: selectedCity, district: selectedDistrict } })
      .then((res) => {
        if (!isCancelled) setSupplyData(res.data);
      })
      .catch((err) => {
        console.error("載入供給與空屋資料失敗:", err);
        if (!isCancelled) setApiError("新成屋與空屋資料載入失敗，請點擊重新載入。");
      })
      .finally(() => {
        if (!isCancelled) setIsSupplyLoading(false);
      });

    return () => {
      isCancelled = true;
    };
  }, [selectedCity, selectedDistrict, retryTick]);

  const handleCitySelect = (cityVal) => {
    setSelectedCity(cityVal);
    setSelectedDistrict("all");
  };

  // 圖表 1：各季預售屋解約金額（上）與件數（下）分離圖
  const cancelTrendOption = useMemo(() => {
    const rows = cancelData?.quarterly_trend || [];
    const labels = rows.map((r) => r.label);
    return {
      backgroundColor: "#FFFFFF",
      axisPointer: {
        link: [{ xAxisIndex: "all" }],
        lineStyle: { color: "#8A8478", width: 1, type: "dashed" },
      },
      tooltip: {
        trigger: "axis",
        confine: true,
        backgroundColor: "#FFFFFF",
        borderColor: "#DEDBD2",
        borderWidth: 1,
        textStyle: { color: "#141923", fontSize: 12 },
        axisPointer: { type: "line" },
        formatter: (params) => {
          if (!params || params.length === 0) return "";
          const label = params[0].axisValue;
          const seen = new Set();
          let html = `<div style="font-weight:700;margin-bottom:4px;border-bottom:1px solid #ECEAE2;padding-bottom:4px;">${label}</div>`;
          params.forEach((p) => {
            if (!p.seriesName || seen.has(p.seriesName)) return;
            seen.add(p.seriesName);
            const unit = p.seriesType === "bar" ? "筆" : "億元";
            const val = p.seriesType === "bar" ? Number(p.value).toLocaleString() : p.value;
            html += `${p.marker} ${p.seriesName}：<b>${val} ${unit}</b><br/>`;
          });
          return html;
        },
      },
      legend: {
        type: "scroll",
        data: ["累計解約金額 (億)", "解約件數 (筆)"],
        bottom: 0,
        textStyle: { color: "#3F4959", fontSize: 12 },
      },
      grid: [
        { left: 52, right: 16, top: 26, height: "38%" },
        { left: 52, right: 16, top: "59%", height: "25%" },
      ],
      xAxis: [
        {
          type: "category",
          gridIndex: 0,
          data: labels,
          axisLine: { lineStyle: { color: "#DEDBD2" } },
          axisTick: { show: false },
          axisLabel: { show: false },
        },
        {
          type: "category",
          gridIndex: 1,
          data: labels,
          axisLine: { lineStyle: { color: "#C9C4B8" } },
          axisLabel: { color: "#3F4959", fontSize: 11 },
          axisPointer: { type: "shadow" },
        },
      ],
      yAxis: [
        {
          type: "value",
          gridIndex: 0,
          name: "金額(億)",
          splitNumber: 3,
          nameTextStyle: { color: "#9A5B13", fontSize: 11, padding: [0, 0, 4, 0] },
          axisLabel: { color: "#3F4959", fontSize: 11, formatter: "{value}億" },
          splitLine: { lineStyle: { color: "#ECEAE2" } },
        },
        {
          type: "value",
          gridIndex: 1,
          name: "件數",
          splitNumber: 2,
          nameTextStyle: { color: "#B91C1C", fontSize: 11, padding: [0, 0, 2, 0] },
          axisLabel: { color: "#3F4959", fontSize: 11 },
          splitLine: { lineStyle: { color: "#F4F2EC" } },
        },
      ],
      series: [
        {
          name: "累計解約金額 (億)",
          type: "line",
          xAxisIndex: 0,
          yAxisIndex: 0,
          data: rows.map((r) => r.total_amount_yi),
          smooth: false,
          symbolSize: 5,
          lineStyle: { width: 2.2, color: "#9A5B13" },
          itemStyle: { color: "#9A5B13" },
          areaStyle: { color: "rgba(154, 91, 19, 0.10)" },
        },
        {
          name: "解約件數 (筆)",
          type: "bar",
          xAxisIndex: 1,
          yAxisIndex: 1,
          data: rows.map((r) => r.count),
          barMaxWidth: 24,
          itemStyle: { color: "#B91C1C" },
        },
      ],
    };
  }, [cancelData]);

  // 圖表 2：區域解約排行 Top 12
  const areaRankingOption = useMemo(() => {
    const rows = [...(cancelData?.area_ranking || [])].reverse();
    return {
      backgroundColor: "#FFFFFF",
      tooltip: {
        trigger: "axis",
        confine: true,
        backgroundColor: "#FFFFFF",
        borderColor: "#DEDBD2",
        textStyle: { color: "#141923", fontSize: 12 },
        axisPointer: { type: "shadow" },
        formatter: (params) => {
          const raw = rows[params[0].dataIndex];
          return `<b>${raw.area_name}</b><br/>解約件數：<b>${raw.count} 筆</b><br/>涉及建案：${raw.projects} 個<br/>累計金額：${raw.total_amount_yi} 億元`;
        },
      },
      grid: { left: "2%", right: "18%", top: "4%", bottom: "4%", containLabel: true },
      xAxis: {
        type: "value",
        axisLabel: { color: "#3F4959", fontSize: 11 },
        splitLine: { lineStyle: { color: "#ECEAE2" } },
      },
      yAxis: {
        type: "category",
        data: rows.map((r) => r.area_name),
        axisLine: { lineStyle: { color: "#C9C4B8" } },
        axisLabel: { color: "#141923", fontSize: 12 },
      },
      series: [
        {
          type: "bar",
          data: rows.map((r) => r.count),
          barMaxWidth: 16,
          itemStyle: { color: "#B93829" },
          label: { show: true, position: "right", formatter: "{c} 筆", fontSize: 11, color: "#3F4959" },
        },
      ],
    };
  }, [cancelData]);

  // 圖表 3：待售新成屋季度走勢
  const newbuildTrendOption = useMemo(() => {
    const rows = supplyData?.newbuild_quarterly_trend || [];
    return {
      backgroundColor: "#FFFFFF",
      tooltip: {
        trigger: "axis",
        confine: true,
        backgroundColor: "#FFFFFF",
        borderColor: "#DEDBD2",
        textStyle: { color: "#141923", fontSize: 12 },
        axisPointer: { type: "shadow" },
        formatter: (params) => `<b>${params[0].axisValue}</b><br/>待售新成屋：<b>${Number(params[0].value).toLocaleString()} 宅</b>`,
      },
      grid: { left: "2%", right: "3%", top: "14%", bottom: "10%", containLabel: true },
      xAxis: {
        type: "category",
        data: rows.map((r) => r.label),
        axisLine: { lineStyle: { color: "#C9C4B8" } },
        axisLabel: { color: "#3F4959", fontSize: 11 },
      },
      yAxis: {
        type: "value",
        name: "宅數",
        nameTextStyle: { color: "#596374", fontSize: 11 },
        axisLabel: { color: "#3F4959", fontSize: 11 },
        splitLine: { lineStyle: { color: "#ECEAE2" } },
      },
      series: [
        {
          name: "待售新成屋",
          type: "bar",
          data: rows.map((r) => r.unsold_count),
          barMaxWidth: 22,
          itemStyle: { color: "#0F4C5C" },
        },
      ],
    };
  }, [supplyData]);

  // 圖表 4：低度使用空屋半年走勢
  const vacancyTrendOption = useMemo(() => {
    const rows = supplyData?.vacancy_halfyear_trend || [];
    return {
      backgroundColor: "#FFFFFF",
      tooltip: {
        trigger: "axis",
        confine: true,
        backgroundColor: "#FFFFFF",
        borderColor: "#DEDBD2",
        textStyle: { color: "#141923", fontSize: 12 },
        axisPointer: { type: "cross" },
      },
      legend: {
        type: "scroll",
        data: ["低度使用空屋 (宅)", "空屋率 (%)"],
        bottom: 0,
        textStyle: { color: "#3F4959", fontSize: 12 },
      },
      grid: { left: "2%", right: "3%", top: "14%", bottom: "16%", containLabel: true },
      xAxis: {
        type: "category",
        data: rows.map((r) => r.label),
        axisLine: { lineStyle: { color: "#C9C4B8" } },
        axisLabel: { color: "#3F4959", fontSize: 11 },
      },
      yAxis: [
        {
          type: "value",
          name: "宅數",
          nameTextStyle: { color: "#596374", fontSize: 11 },
          axisLabel: { color: "#3F4959", fontSize: 11 },
          splitLine: { lineStyle: { color: "#ECEAE2" } },
        },
        {
          type: "value",
          name: "空屋率%",
          splitNumber: 4,
          nameTextStyle: { color: "#9A5B13", fontSize: 11 },
          axisLabel: { color: "#9A5B13", fontSize: 11, formatter: "{value}%" },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: "低度使用空屋 (宅)",
          type: "bar",
          yAxisIndex: 0,
          data: rows.map((r) => r.vacant_count),
          barMaxWidth: 24,
          itemStyle: { color: "rgba(15, 76, 92, 0.32)" },
        },
        {
          name: "空屋率 (%)",
          type: "line",
          yAxisIndex: 1,
          data: rows.map((r) => r.vacant_rate),
          smooth: false,
          symbolSize: 5,
          lineStyle: { width: 2.2, color: "#9A5B13" },
          itemStyle: { color: "#9A5B13" },
        },
      ],
    };
  }, [supplyData]);

  // 圖表 5：屋齡 3~5 年純成屋轉手量與市佔
  const pressureTrendOption = useMemo(() => {
    const rows = pressureData?.quarterly_trend || [];
    return {
      backgroundColor: "#FFFFFF",
      tooltip: {
        trigger: "axis",
        confine: true,
        backgroundColor: "#FFFFFF",
        borderColor: "#DEDBD2",
        textStyle: { color: "#141923", fontSize: 12 },
        axisPointer: { type: "cross" },
      },
      legend: {
        type: "scroll",
        data: ["屋齡 3~5 年成屋件數", "佔成屋市場比率 (%)"],
        bottom: 0,
        textStyle: { color: "#3F4959", fontSize: 12 },
      },
      grid: { left: "2%", right: "3%", top: "12%", bottom: "15%", containLabel: true },
      xAxis: {
        type: "category",
        data: rows.map((r) => r.label),
        axisLine: { lineStyle: { color: "#C9C4B8" } },
        axisLabel: { color: "#3F4959", fontSize: 11 },
      },
      yAxis: [
        {
          type: "value",
          name: "件數",
          nameTextStyle: { color: "#596374", fontSize: 11 },
          axisLabel: { color: "#3F4959", fontSize: 11 },
          splitLine: { lineStyle: { color: "#ECEAE2" } },
        },
        {
          type: "value",
          name: "佔比%",
          splitNumber: 4,
          nameTextStyle: { color: "#B91C1C", fontSize: 11 },
          axisLabel: { color: "#B91C1C", fontSize: 11, formatter: "{value}%" },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: "屋齡 3~5 年成屋件數",
          type: "bar",
          yAxisIndex: 0,
          data: rows.map((r) => r.age3_5_count),
          barMaxWidth: 22,
          itemStyle: { color: "rgba(15, 76, 92, 0.36)" },
        },
        {
          name: "佔成屋市場比率 (%)",
          type: "line",
          yAxisIndex: 1,
          data: rows.map((r) => r.share_pct),
          smooth: false,
          symbolSize: 5,
          lineStyle: { width: 2.2, color: "#B91C1C" },
          itemStyle: { color: "#B91C1C" },
        },
      ],
    };
  }, [pressureData]);

  const recentList = useMemo(() => {
    const records = cancelData?.recent_records || [];
    const kw = projectSearch.trim().toLowerCase();
    if (!kw) return records;
    return records.filter(
      (item) =>
        (item.project_name || "").toLowerCase().includes(kw) ||
        (item.city || "").toLowerCase().includes(kw) ||
        (item.township || "").toLowerCase().includes(kw)
    );
  }, [cancelData, projectSearch]);

  const totalPages = Math.max(1, Math.ceil(recentList.length / itemsPerPage));
  const pagedRecent = recentList.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  const scopeLabel =
    selectedCity === "all"
      ? "全台"
      : selectedDistrict === "all"
      ? `${selectedCity}`
      : `${selectedCity}${selectedDistrict}`;

  const cityScopeLabel = selectedCity === "all" ? "全台" : selectedCity;

  return (
    <div className="flex flex-col gap-5 min-w-0">
      {/* 頂部篩選列 */}
      <section className="rounded border border-[#DEDBD2] bg-white p-3.5 sm:p-4">
        <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-[#141923]">
              解約與供給賣壓（{scopeLabel}）
            </h1>
            <p className="mt-0.5 text-xs text-[#596374]">
              來源：內政部實價登錄（預售解約、3～5年純成屋轉手）與不動產資訊平台第二版（待售新成屋／低度使用空屋）
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <div className="flex items-center gap-1.5">
              <label htmlFor="risk-city-select" className="text-xs font-medium text-[#3F4959]">縣市</label>
              <select
                id="risk-city-select"
                value={selectedCity}
                onChange={(e) => handleCitySelect(e.target.value)}
                className={`${SELECT_CLASS} min-w-[140px]`}
              >
                {CITIES.map((c) => (
                  <option key={c} value={c}>
                    {c === "all" ? "全台（22 縣市）" : c}
                  </option>
                ))}
              </select>
            </div>

            {selectedCity !== "all" && (supplyData?.districts?.length || 0) > 0 && (
              <div className="flex items-center gap-1.5">
                <label htmlFor="risk-district-select" className="text-xs font-medium text-[#3F4959]">行政區</label>
                <select
                  id="risk-district-select"
                  value={selectedDistrict}
                  onChange={(e) => setSelectedDistrict(e.target.value)}
                  className={`${SELECT_CLASS} min-w-[115px]`}
                >
                  <option value="all">全縣市</option>
                  {supplyData.districts.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </div>
      </section>

      {apiError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#991B1B]"
        >
          <span className="font-semibold">{apiError}</span>
          <button
            type="button"
            onClick={() => setRetryTick((t) => t + 1)}
            className="rounded border border-[#B91C1C] bg-white px-2.5 py-1 font-semibold text-[#B91C1C] hover:bg-[#FEE2E2]"
          >
            重新載入
          </button>
        </div>
      )}

      {/* 區塊 1：預售屋公開解約 */}
      <section aria-label="預售屋公開解約" className="flex flex-col gap-4 min-w-0">
        <div className="rounded border border-[#DEDBD2] bg-white">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DEDBD2] bg-[#F4F2EC] px-4 py-2.5">
            <h2 className="text-base font-bold text-[#141923]">預售屋公開解約（{cityScopeLabel}）</h2>
            <span className="text-xs text-[#596374] tabular-nums">
              112-Q3 起揭露 · 最新解約日 {cancelData?.summary?.latest_cancel_date || "—"}
            </span>
          </div>

          <dl className="grid grid-cols-2 lg:grid-cols-4 border-b border-[#DEDBD2]">
            <div className="p-3.5 border-b lg:border-b-0 border-r border-[#DEDBD2]">
              <dt className="text-xs text-[#596374]">累計解約件數</dt>
              <dd className="mt-1 text-xl font-bold text-[#B91C1C] tabular-nums">
                {isLoading ? "—" : `${(cancelData?.summary?.total_cancellations || 0).toLocaleString()} 筆`}
              </dd>
            </div>
            <div className="p-3.5 border-b lg:border-b-0 lg:border-r border-[#DEDBD2]">
              <dt className="text-xs text-[#596374]">累計解約金額</dt>
              <dd className="mt-1 text-xl font-bold text-[#141923] tabular-nums">
                {isLoading ? "—" : `${cancelData?.summary?.total_amount_yi || 0} 億`}
              </dd>
            </div>
            <div className="p-3.5 border-r border-[#DEDBD2]">
              <dt className="text-xs text-[#596374]">涉及建案數</dt>
              <dd className="mt-1 text-xl font-bold text-[#141923] tabular-nums">
                {isLoading ? "—" : `${(cancelData?.summary?.affected_projects || 0).toLocaleString()} 個`}
              </dd>
            </div>
            <div className="p-3.5">
              <dt className="text-xs text-[#596374]">平均每戶總價</dt>
              <dd className="mt-1 text-xl font-bold text-[#141923] tabular-nums">
                {isLoading ? "—" : `${(cancelData?.summary?.avg_total_price_wan || 0).toLocaleString()} 萬`}
              </dd>
            </div>
          </dl>

          <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[#DEDBD2]">
            <div className="lg:col-span-7 p-4 min-w-0">
              <h3 className="mb-2 text-sm font-bold text-[#141923]">各季解約金額與件數（依解約日期）</h3>
              <div className="h-[320px] sm:h-[360px]">
                {cancelData?.quarterly_trend?.length > 0 ? (
                  <EChartsBox option={cancelTrendOption} style={{ height: "100%", width: "100%" }} notMerge={true} />
                ) : (
                  <div className="flex h-full items-center justify-center bg-[#F4F2EC] text-sm text-[#596374]">
                    {isLoading ? "載入中..." : "查無資料"}
                  </div>
                )}
              </div>
            </div>

            <div className="lg:col-span-5 p-4 min-w-0">
              <h3 className="mb-2 text-sm font-bold text-[#141923]">
                {selectedCity === "all" ? "縣市解約件數 Top 12" : `${selectedCity} 行政區解約 Top 12`}
              </h3>
              <div className="h-[320px] sm:h-[360px]">
                {cancelData?.area_ranking?.length > 0 ? (
                  <EChartsBox option={areaRankingOption} style={{ height: "100%", width: "100%" }} notMerge={true} />
                ) : (
                  <div className="flex h-full items-center justify-center bg-[#F4F2EC] text-sm text-[#596374]">
                    {isLoading ? "載入中..." : "無排行資料"}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* 建案排行 ＋ 最新解約明細 */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 min-w-0">
          <div className="lg:col-span-5 min-w-0 rounded border border-[#DEDBD2] bg-white overflow-hidden">
            <div className="border-b border-[#DEDBD2] bg-[#F4F2EC] px-4 py-2.5 flex items-baseline justify-between gap-2">
              <h3 className="text-sm font-bold text-[#141923]">解約建案 Top 15</h3>
              <span className="text-xs text-[#596374]">請搭配建案總戶數判讀</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead>
                  <tr className="border-b border-[#DEDBD2] bg-[#F4F2EC] text-xs font-semibold text-[#3F4959]">
                    <th className="py-2 px-3.5">建案名稱</th>
                    <th className="py-2 px-2.5">區域</th>
                    <th className="py-2 px-2.5 text-right">件數</th>
                    <th className="py-2 px-3.5 text-right">均總價</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECEAE2]">
                  {(cancelData?.top_projects || []).length > 0 ? (
                    cancelData.top_projects.map((p, idx) => (
                      <tr key={`${p.city}-${p.township}-${p.project_name}-${idx}`} className="hover:bg-[#F6F5F1]">
                        <td className="py-2 px-3.5 font-medium text-[#141923]">{p.project_name}</td>
                        <td className="py-2 px-2.5 text-xs text-[#3F4959] whitespace-nowrap">{p.city}{p.township}</td>
                        <td className="py-2 px-2.5 text-right font-bold text-[#B91C1C] tabular-nums whitespace-nowrap">{p.cancel_count}</td>
                        <td className="py-2 px-3.5 text-right text-[#3F4959] tabular-nums whitespace-nowrap">{p.avg_total_price_wan.toLocaleString()} 萬</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="4" className="py-8 text-center text-sm text-[#596374]">{isLoading ? "載入中..." : "無資料"}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="lg:col-span-7 min-w-0 rounded border border-[#DEDBD2] bg-white overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DEDBD2] bg-[#F4F2EC] px-4 py-2">
              <h3 className="text-sm font-bold text-[#141923]">最新解約明細（近 100 筆）</h3>
              <div className="relative w-full sm:w-52">
                <MagnifyingGlassIcon className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#596374]" />
                <input
                  type="text"
                  aria-label="搜尋建案或行政區"
                  placeholder="搜尋建案或區域..."
                  value={projectSearch}
                  onChange={(e) => {
                    setProjectSearch(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="h-8 w-full rounded border border-[#C9C4B8] bg-white pl-8 pr-2.5 text-xs text-[#141923] placeholder:text-[#596374] focus:border-[#0F4C5C] focus:outline-none"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[540px] text-left text-[13px]">
                <thead>
                  <tr className="border-b border-[#DEDBD2] bg-[#F4F2EC] text-xs font-semibold text-[#3F4959]">
                    <th className="py-2 px-3">解約日</th>
                    <th className="py-2 px-2.5">簽約日</th>
                    <th className="py-2 px-2.5">區域</th>
                    <th className="py-2 px-2.5">建案</th>
                    <th className="py-2 px-2.5">情形</th>
                    <th className="py-2 px-3 text-right">原總價</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECEAE2]">
                  {pagedRecent.length > 0 ? (
                    pagedRecent.map((item, idx) => (
                      <tr key={`${item.project_name}-${item.cancel_date}-${item.total_price_wan}-${idx}`} className="hover:bg-[#F6F5F1]">
                        <td className="py-2 px-3 font-semibold text-[#B91C1C] tabular-nums whitespace-nowrap">{item.cancel_date}</td>
                        <td className="py-2 px-2.5 text-xs text-[#596374] tabular-nums whitespace-nowrap">{item.contract_date}</td>
                        <td className="py-2 px-2.5 text-xs text-[#3F4959] whitespace-nowrap">{item.city}{item.township}</td>
                        <td className="py-2 px-2.5 font-medium text-[#141923]">{item.project_name}</td>
                        <td className="py-2 px-2.5 text-xs text-[#991B1B] whitespace-nowrap">{item.cancel_type}</td>
                        <td className="py-2 px-3 text-right font-semibold text-[#141923] tabular-nums whitespace-nowrap">{item.total_price_wan.toLocaleString()} 萬</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="6" className="py-8 text-center text-sm text-[#596374]">{isLoading ? "載入中..." : "查無符合資料"}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-[#DEDBD2] px-4 py-2 text-xs text-[#3F4959]">
                <span className="tabular-nums">共 {recentList.length} 筆 · {currentPage}/{totalPages} 頁</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={currentPage === 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-0.5 rounded border border-[#C9C4B8] bg-white px-2 py-1 font-medium text-[#141923] hover:bg-[#F4F2EC] disabled:opacity-40"
                  >
                    <ChevronLeftIcon className="h-3.5 w-3.5" /> 上頁
                  </button>
                  <button
                    type="button"
                    disabled={currentPage === totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    className="inline-flex items-center gap-0.5 rounded border border-[#C9C4B8] bg-white px-2 py-1 font-medium text-[#141923] hover:bg-[#F4F2EC] disabled:opacity-40"
                  >
                    下頁 <ChevronRightIcon className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 區塊 2：待售新成屋與低度使用空屋 */}
      <section id="supply-section" aria-label="待售新成屋與低度使用空屋" className="scroll-mt-16 rounded border border-[#DEDBD2] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DEDBD2] bg-[#F4F2EC] px-4 py-2.5">
          <h2 className="text-base font-bold text-[#141923]">待售新成屋與低度使用空屋（{scopeLabel}）</h2>
          <span className="text-xs text-[#596374]">新成屋按季（111Q1～114Q4）· 空屋按半年（111H1～114H2）</span>
        </div>

        <dl className="grid grid-cols-1 sm:grid-cols-3 border-b border-[#DEDBD2]">
          <div className="p-3.5 border-b sm:border-b-0 sm:border-r border-[#DEDBD2]">
            <dt className="text-xs text-[#596374]">待售新成屋（{supplyData?.summary?.latest_newbuild_period || "—"}）</dt>
            <dd className="mt-1 flex items-baseline gap-2.5 tabular-nums">
              <span className="text-xl font-bold text-[#0F4C5C]">
                {isSupplyLoading ? "—" : `${(supplyData?.summary?.unsold_count || 0).toLocaleString()} 宅`}
              </span>
              <span className={`text-xs font-semibold ${(supplyData?.summary?.unsold_qoq_pct || 0) > 0 ? "text-[#B91C1C]" : "text-[#3F4959]"}`}>
                季變動 {(supplyData?.summary?.unsold_qoq_pct || 0) > 0 ? `+${supplyData.summary.unsold_qoq_pct}%` : `${supplyData?.summary?.unsold_qoq_pct ?? 0}%`}
              </span>
            </dd>
          </div>
          <div className="p-3.5 border-b sm:border-b-0 sm:border-r border-[#DEDBD2]">
            <dt className="text-xs text-[#596374]">低度使用空屋（{supplyData?.summary?.latest_vacancy_period || "—"}）</dt>
            <dd className="mt-1 text-xl font-bold text-[#141923] tabular-nums">
              {isSupplyLoading ? "—" : `${(supplyData?.summary?.vacant_count || 0).toLocaleString()} 宅`}
            </dd>
          </div>
          <div className="p-3.5">
            <dt className="text-xs text-[#596374]">低度使用空屋率</dt>
            <dd className="mt-1 flex items-baseline gap-2.5 tabular-nums">
              <span className="text-xl font-bold text-[#B91C1C]">
                {isSupplyLoading ? "—" : `${supplyData?.summary?.vacant_rate ?? 0}%`}
              </span>
              <span className="text-xs text-[#596374]">
                較上期 {(supplyData?.summary?.vacant_rate_delta_pp || 0) > 0 ? `+${supplyData.summary.vacant_rate_delta_pp}` : supplyData?.summary?.vacant_rate_delta_pp ?? 0}pp
              </span>
            </dd>
          </div>
        </dl>

        <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[#DEDBD2]">
          <div className="lg:col-span-7 divide-y divide-[#DEDBD2] min-w-0">
            <div className="p-4">
              <h3 className="mb-2 text-sm font-bold text-[#141923]">各季待售新成屋宅數</h3>
              <div className="h-[240px]">
                {supplyData?.newbuild_quarterly_trend?.length > 0 ? (
                  <EChartsBox option={newbuildTrendOption} style={{ height: "100%", width: "100%" }} notMerge={true} />
                ) : (
                  <div className="flex h-full items-center justify-center bg-[#F4F2EC] text-sm text-[#596374]">
                    {isSupplyLoading ? "載入中..." : "無資料"}
                  </div>
                )}
              </div>
            </div>
            <div className="p-4">
              <h3 className="mb-2 text-sm font-bold text-[#141923]">低度使用空屋數與空屋率（半年）</h3>
              <div className="h-[240px]">
                {supplyData?.vacancy_halfyear_trend?.length > 0 ? (
                  <EChartsBox option={vacancyTrendOption} style={{ height: "100%", width: "100%" }} notMerge={true} />
                ) : (
                  <div className="flex h-full items-center justify-center bg-[#F4F2EC] text-sm text-[#596374]">
                    {isSupplyLoading ? "載入中..." : "無資料"}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 min-w-0">
            <div className="border-b border-[#DEDBD2] bg-[#F4F2EC] px-4 py-2.5 flex items-baseline justify-between gap-2">
              <h3 className="text-sm font-bold text-[#141923]">
                {selectedCity === "all" ? "各縣市排行 Top 12" : `${selectedCity} 各區 Top 12`}
              </h3>
              <span className="text-xs text-[#596374]">點擊列可切換左側趨勢</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[360px] text-left text-[13px]">
                <thead>
                  <tr className="border-b border-[#DEDBD2] bg-[#F4F2EC] text-xs font-semibold text-[#3F4959]">
                    <th className="py-2 px-3">{selectedCity === "all" ? "縣市" : "行政區"}</th>
                    <th className="py-2 px-2.5 text-right">待售新成屋</th>
                    <th className="py-2 px-2.5 text-right">空屋數</th>
                    <th className="py-2 px-3 text-right">空屋率</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECEAE2]">
                  {(supplyData?.area_ranking || []).length > 0 ? (
                    supplyData.area_ranking.map((row) => {
                      const isSelectedRow = selectedCity !== "all" && selectedDistrict === row.township;
                      return (
                        <tr
                          key={`${row.city}-${row.township}`}
                          onClick={() => {
                            if (selectedCity === "all") handleCitySelect(row.city);
                            else setSelectedDistrict(row.township);
                          }}
                          className={`cursor-pointer transition-colors ${
                            isSelectedRow ? "bg-[#E6F1F3] font-semibold" : "hover:bg-[#F6F5F1]"
                          }`}
                        >
                          <td className="py-2.5 px-3 font-medium text-[#141923] whitespace-nowrap">
                            {row.area_name}
                            {isSelectedRow && <span className="ml-1.5 text-xs text-[#0F4C5C]">(檢視中)</span>}
                          </td>
                          <td className="py-2.5 px-2.5 text-right font-semibold text-[#0F4C5C] tabular-nums whitespace-nowrap">
                            {row.unsold_count.toLocaleString()}
                          </td>
                          <td className="py-2.5 px-2.5 text-right text-[#3F4959] tabular-nums whitespace-nowrap">
                            {row.vacant_count.toLocaleString()}
                          </td>
                          <td className={`py-2.5 px-3 text-right font-semibold tabular-nums whitespace-nowrap ${row.vacant_rate >= 14 ? "text-[#B91C1C]" : "text-[#141923]"}`}>
                            {row.vacant_rate}%
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan="4" className="py-10 text-center text-sm text-[#596374]">
                        {isSupplyLoading ? "載入中..." : "無資料"}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      {/* 區塊 3：交屋後 3~5 年純成屋轉手與同型態折價觀察 */}
      <section aria-label="屋齡 3 至 5 年成屋轉手觀察" className="rounded border border-[#DEDBD2] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DEDBD2] bg-[#F4F2EC] px-4 py-2.5">
          <h2 className="text-base font-bold text-[#141923]">
            屋齡 3～5 年純成屋轉手與折價觀察（{cityScopeLabel}）
          </h2>
          <span className="text-xs text-[#596374]">
            已排除預售屋與未拆車位；折價以「同區 × 同建物型態均價 85%」為基準
          </span>
        </div>

        <dl className="grid grid-cols-1 sm:grid-cols-3 border-b border-[#DEDBD2]">
          <div className="p-3.5 border-b sm:border-b-0 sm:border-r border-[#DEDBD2]">
            <dt className="text-xs text-[#596374]">近 4 季 3～5 年成屋轉手量</dt>
            <dd className="mt-1 flex items-baseline gap-2 tabular-nums">
              <span className="text-xl font-bold text-[#0F4C5C]">
                {isLoading ? "—" : `${(pressureData?.summary?.recent_4q_count || 0).toLocaleString()} 筆`}
              </span>
              <span className="text-xs text-[#596374]">佔成屋 {pressureData?.summary?.recent_4q_share_pct ?? 0}%</span>
            </dd>
          </div>
          <div className="p-3.5 border-b sm:border-b-0 sm:border-r border-[#DEDBD2]">
            <dt className="text-xs text-[#596374]">最新季轉手量變動（{pressureData?.summary?.latest_quarter || "—"}）</dt>
            <dd className={`mt-1 text-xl font-bold tabular-nums ${(pressureData?.summary?.qoq_change_pct || 0) > 0 ? "text-[#B91C1C]" : "text-[#141923]"}`}>
              {isLoading ? "—" : `${(pressureData?.summary?.qoq_change_pct || 0) >= 0 ? "+" : ""}${pressureData?.summary?.qoq_change_pct ?? 0}%`}
            </dd>
          </div>
          <div className="p-3.5">
            <dt className="text-xs text-[#596374]">熱區同型態折價比率（&lt;均價 85%）</dt>
            <dd className="mt-1 text-xl font-bold text-[#B91C1C] tabular-nums">
              {isLoading ? "—" : `${pressureData?.summary?.avg_discount_ratio_pct ?? 0}%`}
            </dd>
          </div>
        </dl>

        <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[#DEDBD2]">
          <div className="lg:col-span-6 p-4 min-w-0">
            <h3 className="mb-2 text-sm font-bold text-[#141923]">季度轉手量與成屋市佔（111年迄今）</h3>
            <div className="h-[300px]">
              {pressureData?.quarterly_trend?.length > 0 ? (
                <EChartsBox option={pressureTrendOption} style={{ height: "100%", width: "100%" }} notMerge={true} />
              ) : (
                <div className="flex h-full items-center justify-center bg-[#F4F2EC] text-sm text-[#596374]">
                  {isLoading ? "載入中..." : "無資料"}
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-6 min-w-0">
            <div className="border-b border-[#DEDBD2] bg-[#F4F2EC] px-4 py-2.5">
              <h3 className="text-sm font-bold text-[#141923]">近 4 季轉手熱區 Top 12</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[460px] text-left text-[13px]">
                <thead>
                  <tr className="border-b border-[#DEDBD2] bg-[#F4F2EC] text-xs font-semibold text-[#3F4959]">
                    <th className="py-2 px-3">行政區</th>
                    <th className="py-2 px-2.5 text-right">4季轉手</th>
                    <th className="py-2 px-2.5 text-right">均價</th>
                    <th className="py-2 px-2.5 text-right">折價筆數</th>
                    <th className="py-2 px-3 text-right">折價比率</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECEAE2]">
                  {(pressureData?.hotspot_districts || []).length > 0 ? (
                    pressureData.hotspot_districts.map((row, idx) => (
                      <tr key={`${row.city}-${row.township}-${idx}`} className="hover:bg-[#F6F5F1]">
                        <td className="py-2 px-3 font-medium text-[#141923] whitespace-nowrap">{row.city}{row.township}</td>
                        <td className="py-2 px-2.5 text-right font-semibold text-[#0F4C5C] tabular-nums whitespace-nowrap">{row.volume_4q.toLocaleString()}</td>
                        <td className="py-2 px-2.5 text-right text-[#3F4959] tabular-nums whitespace-nowrap">{row.avg_price} 萬</td>
                        <td className="py-2 px-2.5 text-right text-[#3F4959] tabular-nums whitespace-nowrap">{row.discount_count}</td>
                        <td className={`py-2 px-3 text-right font-bold tabular-nums whitespace-nowrap ${row.discount_ratio_pct >= 20 ? "text-[#B91C1C]" : "text-[#141923]"}`}>
                          {row.discount_ratio_pct}%
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="5" className="py-10 text-center text-sm text-[#596374]">
                        {isLoading ? "載入中..." : "無資料"}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

export const RiskWatch = RiskWatchPage;
export default RiskWatchPage;
