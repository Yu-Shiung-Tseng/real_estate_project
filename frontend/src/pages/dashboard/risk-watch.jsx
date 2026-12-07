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
  "h-10 border border-[#C8C4B8] bg-white px-3 text-sm font-medium text-[#16181D] focus:border-[#0F4C5C] focus:outline-none cursor-pointer transition-colors";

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

  // 抓取預售解約與 3~5 年賣壓（依縣市）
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
        if (!isCancelled) setApiError("解約或寬限期賣壓資料載入失敗，請點擊重新載入。");
      })
      .finally(() => {
        if (!isCancelled) setIsLoading(false);
      });

    return () => {
      isCancelled = true;
    };
  }, [selectedCity, retryTick]);

  // 抓取官方待售新成屋（季）與低度使用空屋（半年）（支援縣市 + 行政區下鑽）
  useEffect(() => {
    let isCancelled = false;
    setIsSupplyLoading(true);

    api
      .get("/api/supply/overview", {
        params: { city: selectedCity, district: selectedDistrict },
      })
      .then((res) => {
        if (!isCancelled) setSupplyData(res.data);
      })
      .catch((err) => {
        console.error("載入待售新成屋與空屋資料失敗:", err);
        if (!isCancelled) setApiError("待售新成屋與空屋資料載入失敗，請點擊重新載入。");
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

  // 圖表 1：各季預售屋解約金額（上）與件數（下）上下雙區分離圖
  const cancelTrendOption = useMemo(() => {
    const rows = cancelData?.quarterly_trend || [];
    const labels = rows.map((r) => r.label);
    return {
      backgroundColor: "transparent",
      axisPointer: {
        link: [{ xAxisIndex: "all" }],
        lineStyle: { color: "#616A78", width: 1, type: "dashed" },
      },
      tooltip: {
        trigger: "axis",
        confine: true,
        backgroundColor: "#FFFFFF",
        borderColor: "#16181D",
        borderWidth: 1,
        textStyle: { color: "#16181D", fontSize: 12 },
        axisPointer: { type: "line" },
        formatter: (params) => {
          if (!params || params.length === 0) return "";
          const label = params[0].axisValue;
          const seen = new Set();
          let html = `<div style="font-weight:700;margin-bottom:4px;border-bottom:1px solid #E5E2D9;padding-bottom:4px;">${label}</div>`;
          params.forEach((p) => {
            if (!p.seriesName || seen.has(p.seriesName)) return;
            seen.add(p.seriesName);
            const unit = p.seriesType === "bar" ? "筆" : "億元";
            const val = p.seriesType === "bar" ? Number(p.value).toLocaleString() : p.value;
            html += `${p.marker} ${p.seriesName}：<span style="font-weight:700;">${val} ${unit}</span><br/>`;
          });
          return html;
        },
      },
      legend: {
        type: "scroll",
        data: ["累計解約金額 (億元)", "解約件數 (筆)"],
        bottom: 0,
        itemGap: 18,
        textStyle: { color: "#4A5260", fontSize: 12 },
      },
      grid: [
        { left: 54, right: 16, top: 28, height: "38%" },
        { left: 54, right: 16, top: "59%", height: "25%" },
      ],
      xAxis: [
        {
          type: "category",
          gridIndex: 0,
          data: labels,
          axisLine: { lineStyle: { color: "#D8D4C9" } },
          axisTick: { show: false },
          axisLabel: { show: false },
        },
        {
          type: "category",
          gridIndex: 1,
          data: labels,
          axisLine: { lineStyle: { color: "#D8D4C9" } },
          axisLabel: { color: "#4A5260", fontSize: 11 },
          axisPointer: { type: "shadow" },
        },
      ],
      yAxis: [
        {
          type: "value",
          gridIndex: 0,
          name: "金額 (億)",
          splitNumber: 3,
          nameTextStyle: { color: "#16181D", fontSize: 11, padding: [0, 0, 4, 0] },
          axisLabel: { color: "#4A5260", fontSize: 11, formatter: "{value}億" },
          splitLine: { lineStyle: { color: "#E5E2D9" } },
        },
        {
          type: "value",
          gridIndex: 1,
          name: "件數 (筆)",
          splitNumber: 2,
          nameTextStyle: { color: "#B5382A", fontSize: 11, padding: [0, 0, 2, 0] },
          axisLabel: { color: "#4A5260", fontSize: 11 },
          splitLine: { lineStyle: { color: "#ECEAE3" } },
        },
      ],
      series: [
        {
          name: "累計解約金額 (億元)",
          type: "line",
          xAxisIndex: 0,
          yAxisIndex: 0,
          data: rows.map((r) => r.total_amount_yi),
          smooth: true,
          symbolSize: 6,
          lineStyle: { width: 2.4, color: "#16181D" },
          itemStyle: { color: "#16181D" },
          areaStyle: { color: "rgba(22, 24, 29, 0.06)" },
        },
        {
          name: "解約件數 (筆)",
          type: "bar",
          xAxisIndex: 1,
          yAxisIndex: 1,
          data: rows.map((r) => r.count),
          barMaxWidth: 26,
          itemStyle: { color: "#B5382A" },
        },
      ],
    };
  }, [cancelData]);

  // 圖表 2：縣市 / 行政區解約熱區排行
  const areaRankingOption = useMemo(() => {
    const rows = [...(cancelData?.area_ranking || [])].reverse();
    return {
      backgroundColor: "transparent",
      tooltip: {
        trigger: "axis",
        confine: true,
        backgroundColor: "#FFFFFF",
        borderColor: "#16181D",
        textStyle: { color: "#16181D", fontSize: 12 },
        axisPointer: { type: "shadow" },
        formatter: (params) => {
          const item = params[0];
          const raw = rows[item.dataIndex];
          return `<b>${raw.area_name}</b><br/>解約件數：<b>${raw.count} 筆</b><br/>涉及建案：${raw.projects} 個<br/>累計金額：${raw.total_amount_yi} 億元`;
        },
      },
      grid: { left: "2%", right: "18%", top: "4%", bottom: "4%", containLabel: true },
      xAxis: {
        type: "value",
        axisLabel: { color: "#4A5260", fontSize: 11 },
        splitLine: { lineStyle: { color: "#E5E2D9" } },
      },
      yAxis: {
        type: "category",
        data: rows.map((r) => r.area_name),
        axisLine: { lineStyle: { color: "#D8D4C9" } },
        axisLabel: { color: "#16181D", fontSize: 12 },
      },
      series: [
        {
          type: "bar",
          data: rows.map((r) => r.count),
          barMaxWidth: 16,
          itemStyle: { color: "#B5382A" },
          label: { show: true, position: "right", formatter: "{c} 筆", fontSize: 11, color: "#4A5260" },
        },
      ],
    };
  }, [cancelData]);

  // 圖表 3：各季待售新成屋宅數走勢
  const newbuildTrendOption = useMemo(() => {
    const rows = supplyData?.newbuild_quarterly_trend || [];
    return {
      backgroundColor: "transparent",
      tooltip: {
        trigger: "axis",
        confine: true,
        backgroundColor: "#FFFFFF",
        borderColor: "#16181D",
        textStyle: { color: "#16181D", fontSize: 12 },
        axisPointer: { type: "shadow" },
        formatter: (params) => {
          const p = params[0];
          return `<b>${p.axisValue}</b><br/>待售新成屋：<b>${Number(p.value).toLocaleString()} 宅</b>`;
        },
      },
      grid: { left: "2%", right: "4%", top: "14%", bottom: "10%", containLabel: true },
      xAxis: {
        type: "category",
        data: rows.map((r) => r.label),
        axisLine: { lineStyle: { color: "#D8D4C9" } },
        axisLabel: { color: "#4A5260", fontSize: 11 },
      },
      yAxis: {
        type: "value",
        name: "待售宅數",
        nameTextStyle: { color: "#4A5260", fontSize: 11 },
        axisLabel: { color: "#4A5260", fontSize: 11 },
        splitLine: { lineStyle: { color: "#E5E2D9" } },
      },
      series: [
        {
          name: "待售新成屋 (宅)",
          type: "bar",
          data: rows.map((r) => r.unsold_count),
          barMaxWidth: 24,
          itemStyle: { color: "#0F4C5C" },
        },
      ],
    };
  }, [supplyData]);

  // 圖表 4：低度使用（空屋）宅數與空屋率半年走勢
  const vacancyTrendOption = useMemo(() => {
    const rows = supplyData?.vacancy_halfyear_trend || [];
    return {
      backgroundColor: "transparent",
      tooltip: {
        trigger: "axis",
        confine: true,
        backgroundColor: "#FFFFFF",
        borderColor: "#16181D",
        textStyle: { color: "#16181D", fontSize: 12 },
        axisPointer: { type: "cross" },
      },
      legend: {
        type: "scroll",
        data: ["低度使用空屋 (宅)", "空屋率 (%)"],
        bottom: 0,
        textStyle: { color: "#4A5260", fontSize: 12 },
      },
      grid: { left: "2%", right: "4%", top: "14%", bottom: "16%", containLabel: true },
      xAxis: {
        type: "category",
        data: rows.map((r) => r.label),
        axisLine: { lineStyle: { color: "#D8D4C9" } },
        axisLabel: { color: "#4A5260", fontSize: 11 },
      },
      yAxis: [
        {
          type: "value",
          name: "空屋宅數",
          nameTextStyle: { color: "#4A5260", fontSize: 11 },
          axisLabel: { color: "#4A5260", fontSize: 11 },
          splitLine: { lineStyle: { color: "#E5E2D9" } },
        },
        {
          type: "value",
          name: "空屋率 (%)",
          splitNumber: 4,
          nameTextStyle: { color: "#B5382A", fontSize: 11 },
          axisLabel: { color: "#B5382A", fontSize: 11, formatter: "{value}%" },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: "低度使用空屋 (宅)",
          type: "bar",
          yAxisIndex: 0,
          data: rows.map((r) => r.vacant_count),
          barMaxWidth: 26,
          itemStyle: { color: "rgba(15, 76, 92, 0.28)" },
        },
        {
          name: "空屋率 (%)",
          type: "line",
          yAxisIndex: 1,
          data: rows.map((r) => r.vacant_rate),
          smooth: true,
          symbolSize: 6,
          lineStyle: { width: 2.4, color: "#B5382A" },
          itemStyle: { color: "#B5382A" },
        },
      ],
    };
  }, [supplyData]);

  // 圖表 5：屋齡 3~5 年轉手量與市佔趨勢
  const pressureTrendOption = useMemo(() => {
    const rows = pressureData?.quarterly_trend || [];
    return {
      backgroundColor: "transparent",
      tooltip: {
        trigger: "axis",
        confine: true,
        backgroundColor: "#FFFFFF",
        borderColor: "#16181D",
        textStyle: { color: "#16181D", fontSize: 12 },
        axisPointer: { type: "cross" },
      },
      legend: {
        type: "scroll",
        data: ["屋齡 3~5 年成交量 (筆)", "佔成屋市場比率 (%)"],
        bottom: 0,
        textStyle: { color: "#4A5260", fontSize: 12 },
      },
      grid: { left: "2%", right: "4%", top: "12%", bottom: "15%", containLabel: true },
      xAxis: {
        type: "category",
        data: rows.map((r) => r.label),
        axisLine: { lineStyle: { color: "#D8D4C9" } },
        axisLabel: { color: "#4A5260", fontSize: 11 },
      },
      yAxis: [
        {
          type: "value",
          name: "成交量 (筆)",
          nameTextStyle: { color: "#4A5260", fontSize: 11 },
          axisLabel: { color: "#4A5260", fontSize: 11 },
          splitLine: { lineStyle: { color: "#E5E2D9" } },
        },
        {
          type: "value",
          name: "佔比 (%)",
          splitNumber: 4,
          nameTextStyle: { color: "#B5382A", fontSize: 11 },
          axisLabel: { color: "#B5382A", fontSize: 11, formatter: "{value}%" },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: "屋齡 3~5 年成交量 (筆)",
          type: "bar",
          yAxisIndex: 0,
          data: rows.map((r) => r.age3_5_count),
          barMaxWidth: 24,
          itemStyle: { color: "rgba(15, 76, 92, 0.36)" },
        },
        {
          name: "佔成屋市場比率 (%)",
          type: "line",
          yAxisIndex: 1,
          data: rows.map((r) => r.share_pct),
          smooth: true,
          symbolSize: 6,
          lineStyle: { width: 2.5, color: "#B5382A" },
          itemStyle: { color: "#B5382A" },
        },
      ],
    };
  }, [pressureData]);

  // 最新解約明細搜尋與分頁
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
      ? "全台總覽"
      : selectedDistrict === "all"
      ? `${selectedCity}（全區）`
      : `${selectedCity}${selectedDistrict}`;

  const cityScopeLabel = selectedCity === "all" ? "全台總覽" : selectedCity;

  return (
    <div className="flex flex-col gap-12 sm:gap-16 min-w-0">
      {/* 專題報告式刊頭：左強字階題名與導言、右區域篩選 */}
      <header className="border-b-2 border-[#16181D] pb-6">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="min-w-0">
            <h1 className="font-serif text-3xl sm:text-[38px] font-bold tracking-tight text-[#16181D] leading-[1.15]">
              預售屋解約、新成屋庫存與賣壓觀察
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-[#4A5260] max-w-[66ch]">
              銀行房貸違約屬金融隱私，實價登錄未直接揭露；本頁整合三組內政部公開數據——預售屋公開解約、待售新成屋與低度使用空屋、以及交屋後 3～5 年讓利佔比——以多維切角追蹤區域供給壓力。
            </p>
          </div>

          <div className="flex flex-wrap items-end gap-4 shrink-0">
            <div>
              <label htmlFor="risk-city-select" className="block text-xs font-semibold text-[#4A5260] mb-1.5">
                縣市範圍
              </label>
              <select
                id="risk-city-select"
                value={selectedCity}
                onChange={(e) => handleCitySelect(e.target.value)}
                className={`${SELECT_CLASS} min-w-[165px]`}
              >
                {CITIES.map((c) => (
                  <option key={c} value={c}>
                    {c === "all" ? "全台總覽（22 縣市）" : c}
                  </option>
                ))}
              </select>
            </div>

            {selectedCity !== "all" && (supplyData?.districts?.length || 0) > 0 && (
              <div>
                <label htmlFor="risk-district-select" className="block text-xs font-semibold text-[#4A5260] mb-1.5">
                  供給與空屋行政區
                </label>
                <select
                  id="risk-district-select"
                  value={selectedDistrict}
                  onChange={(e) => setSelectedDistrict(e.target.value)}
                  className={`${SELECT_CLASS} min-w-[135px]`}
                >
                  <option value="all">全縣市合計</option>
                  {supplyData.districts.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* API 錯誤回饋條 */}
      {apiError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 border-y border-[#B5382A] py-3 text-xs text-[#8F281D]"
        >
          <span className="font-semibold">{apiError}</span>
          <button
            type="button"
            onClick={() => setRetryTick((t) => t + 1)}
            className="border border-[#B5382A] px-3 py-1 font-bold text-[#B5382A] hover:bg-[#B5382A] hover:text-white transition-colors"
          >
            重新載入
          </button>
        </div>
      )}

      {/* ============================================================ */}
      {/* 專題一：預售屋公開解約追蹤（左 4 欄直立重點數字 ｜ 右 8 欄雙區走勢） */}
      {/* ============================================================ */}
      <section aria-label="預售屋公開解約追蹤" className="flex flex-col gap-10 min-w-0">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-baseline">
          <h2 className="font-serif text-2xl sm:text-[26px] font-bold text-[#16181D]">
            預售屋公開解約追蹤（{cityScopeLabel}）
          </h2>
          <span className="text-xs text-[#616A78] tabular-nums">
            資料起自 112Q3（隨官方季檔回溯補登） · 最新解約日 {cancelData?.summary?.latest_cancel_date || "—"}
          </span>
        </div>

        {/* 非對稱 4 / 8 主版面 */}
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-0 border-t border-[#D8D4C9] pt-6 min-w-0">
          {/* 左 4 欄：直立編輯指標欄（非四欄等寬方塊卡） */}
          <div className="lg:col-span-4 lg:pr-8 lg:border-r lg:border-[#D8D4C9] flex flex-col gap-2">
            <div className="pb-6 border-b border-[#D8D4C9]">
              <p className="text-xs font-semibold text-[#4A5260]">累計公開解約件數</p>
              <p className="mt-2 flex items-baseline gap-2 tabular-nums">
                <span className="font-serif text-4xl sm:text-5xl font-bold text-[#B5382A] leading-none">
                  {isLoading ? "—" : (cancelData?.summary?.total_cancellations || 0).toLocaleString()}
                </span>
                <span className="text-sm font-semibold text-[#4A5260]">筆</span>
              </p>
            </div>

            <dl className="divide-y divide-[#E5E2D9]">
              <div className="flex items-baseline justify-between py-4">
                <dt className="text-xs text-[#616A78]">累計解約總金額</dt>
                <dd className="text-xl font-bold text-[#16181D] tabular-nums">
                  {isLoading ? "—" : `${cancelData?.summary?.total_amount_yi || 0} 億元`}
                </dd>
              </div>
              <div className="flex items-baseline justify-between py-4">
                <dt className="text-xs text-[#616A78]">涉及預售建案數</dt>
                <dd className="text-xl font-bold text-[#16181D] tabular-nums">
                  {isLoading ? "—" : `${(cancelData?.summary?.affected_projects || 0).toLocaleString()} 個`}
                </dd>
              </div>
              <div className="flex items-baseline justify-between pt-4">
                <dt className="text-xs text-[#616A78]">平均每戶解約總價</dt>
                <dd className="text-xl font-bold text-[#16181D] tabular-nums">
                  {isLoading ? "—" : `${(cancelData?.summary?.avg_total_price_wan || 0).toLocaleString()} 萬`}
                </dd>
              </div>
            </dl>
          </div>

          {/* 右 8 欄：解約金額（上）與件數（下）分離走勢 */}
          <div className="lg:col-span-8 lg:pl-8 min-w-0">
            <h3 className="text-base font-bold text-[#16181D]">
              各季預售屋解約金額與件數走勢（依解約日期統計）
            </h3>
            <p className="mt-1 text-xs text-[#616A78] mb-3">
              上方為各季累計解約金額、下方為各季解約件數，連續涵蓋 112-Q3 至最新季別
            </p>
            <div className="h-[340px] sm:h-[380px]">
              {cancelData?.quarterly_trend?.length > 0 ? (
                <EChartsBox option={cancelTrendOption} style={{ height: "100%", width: "100%" }} notMerge={true} />
              ) : (
                <div className="flex h-full items-center justify-center border border-dashed border-[#C8C4B8] text-sm text-[#616A78]">
                  {isLoading ? "資料載入中..." : "查無符合範圍之預售屋解約資料"}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 次級非對稱 5 / 7：左熱區橫條排行 ｜ 右最新解約明細表 */}
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-0 border-t border-[#D8D4C9] pt-8 min-w-0">
          <div className="lg:col-span-5 lg:pr-8 lg:border-r lg:border-[#D8D4C9] min-w-0">
            <h3 className="font-serif text-lg font-bold text-[#16181D]">
              {selectedCity === "all" ? "各縣市解約熱區 Top 12" : `${selectedCity} 各行政區解約排行 Top 12`}
            </h3>
            <p className="mt-1 text-xs text-[#616A78] mb-3">依實價登錄累計公開解約件數排序</p>
            <div className="h-[360px] sm:h-[400px]">
              {cancelData?.area_ranking?.length > 0 ? (
                <EChartsBox option={areaRankingOption} style={{ height: "100%", width: "100%" }} notMerge={true} />
              ) : (
                <div className="flex h-full items-center justify-center border border-dashed border-[#C8C4B8] text-sm text-[#616A78]">
                  {isLoading ? "資料載入中..." : "暫無排行資料"}
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-7 lg:pl-8 min-w-0">
            <div className="flex flex-col justify-between gap-3 pb-4 sm:flex-row sm:items-end">
              <div>
                <h3 className="font-serif text-lg font-bold text-[#16181D]">最新預售屋解約明細（近 100 筆）</h3>
                <p className="mt-0.5 text-xs text-[#616A78]">可依建案名稱、縣市或行政區篩選</p>
              </div>
              <div className="relative w-full sm:w-56">
                <MagnifyingGlassIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#616A78]" />
                <input
                  type="text"
                  aria-label="搜尋建案或行政區"
                  placeholder="搜尋建案或行政區..."
                  value={projectSearch}
                  onChange={(e) => {
                    setProjectSearch(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="h-9 w-full border border-[#C8C4B8] bg-white pl-9 pr-3 text-xs text-[#16181D] placeholder:text-[#616A78] focus:border-[#0F4C5C] focus:outline-none"
                />
              </div>
            </div>

            <div className="overflow-x-auto border-t border-[#16181D]">
              <table className="w-full min-w-[560px] text-left text-sm">
                <thead>
                  <tr className="border-b border-[#D8D4C9] bg-[#ECEAE3]/70 text-xs font-bold text-[#4A5260]">
                    <th className="py-2.5 px-3">解約日期</th>
                    <th className="py-2.5 px-2.5">原簽約日</th>
                    <th className="py-2.5 px-2.5">區域</th>
                    <th className="py-2.5 px-2.5">建案名稱</th>
                    <th className="py-2.5 px-2.5">情形</th>
                    <th className="py-2.5 px-3 text-right">原總價</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E2D9]">
                  {pagedRecent.length > 0 ? (
                    pagedRecent.map((item, idx) => (
                      <tr key={`${item.project_name}-${item.cancel_date}-${item.total_price_wan}-${idx}`} className="hover:bg-white/70">
                        <td className="py-2.5 px-3 font-semibold text-[#B5382A] tabular-nums whitespace-nowrap">
                          {item.cancel_date}
                        </td>
                        <td className="py-2.5 px-2.5 text-xs text-[#616A78] tabular-nums whitespace-nowrap">
                          {item.contract_date}
                        </td>
                        <td className="py-2.5 px-2.5 text-xs text-[#4A5260] whitespace-nowrap">
                          {item.city}{item.township}
                        </td>
                        <td className="py-2.5 px-2.5 font-medium text-[#16181D]">{item.project_name}</td>
                        <td className="py-2.5 px-2.5 text-xs font-semibold text-[#8F281D] whitespace-nowrap">
                          {item.cancel_type}
                        </td>
                        <td className="py-2.5 px-3 text-right font-bold text-[#16181D] tabular-nums whitespace-nowrap">
                          {item.total_price_wan.toLocaleString()} 萬
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="6" className="py-10 text-center text-sm text-[#616A78]">
                        {isLoading ? "載入中..." : "查無符合關鍵字的解約明細"}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-[#D8D4C9] pt-3 mt-1">
                <span className="text-xs text-[#4A5260] tabular-nums">
                  共 {recentList.length} 筆 · 第 {currentPage} / {totalPages} 頁
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={currentPage === 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-1 border border-[#C8C4B8] bg-white px-2.5 py-1 text-xs font-semibold text-[#16181D] hover:border-[#0F4C5C] hover:text-[#0F4C5C] disabled:opacity-40"
                  >
                    <ChevronLeftIcon className="h-3.5 w-3.5" /> 上一頁
                  </button>
                  <button
                    type="button"
                    disabled={currentPage === totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    className="inline-flex items-center gap-1 border border-[#C8C4B8] bg-white px-2.5 py-1 text-xs font-semibold text-[#16181D] hover:border-[#0F4C5C] hover:text-[#0F4C5C] disabled:opacity-40"
                  >
                    下一頁 <ChevronRightIcon className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* 高解約建案 Top 15（精簡橫向附表） */}
        <div className="border-t border-[#D8D4C9] pt-7">
          <div className="flex flex-col justify-between gap-1 pb-3 sm:flex-row sm:items-baseline">
            <h3 className="font-serif text-lg font-bold text-[#16181D]">解約件數較多之預售建案（Top 15）</h3>
            <p className="text-xs text-[#616A78]">大型量體建案總戶數較多，判讀件數時請搭配建案規模</p>
          </div>
          <div className="overflow-x-auto border-t border-[#16181D]">
            <table className="w-full min-w-[540px] text-left text-sm">
              <thead>
                <tr className="border-b border-[#D8D4C9] bg-[#ECEAE3]/70 text-xs font-bold text-[#4A5260]">
                  <th className="py-2.5 px-3">建案名稱</th>
                  <th className="py-2.5 px-3">區域</th>
                  <th className="py-2.5 px-3 text-right">解約數</th>
                  <th className="py-2.5 px-3 text-right">均總價</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E2D9]">
                {(cancelData?.top_projects || []).length > 0 ? (
                  cancelData.top_projects.map((p, idx) => (
                    <tr key={`${p.city}-${p.township}-${p.project_name}-${idx}`} className="hover:bg-white/70">
                      <td className="py-2.5 px-3 font-medium text-[#16181D]">{p.project_name}</td>
                      <td className="py-2.5 px-3 text-xs text-[#4A5260] whitespace-nowrap">
                        {p.city}{p.township}
                      </td>
                      <td className="py-2.5 px-3 text-right font-bold text-[#B5382A] tabular-nums whitespace-nowrap">
                        {p.cancel_count} 筆
                      </td>
                      <td className="py-2.5 px-3 text-right text-[#4A5260] tabular-nums whitespace-nowrap">
                        {p.avg_total_price_wan.toLocaleString()} 萬
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="4" className="py-10 text-center text-sm text-[#616A78]">
                      {isLoading ? "載入中..." : "查無解約建案紀錄"}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* ============================================================ */}
      {/* 專題二：待售新成屋與低度使用空屋觀測（雙主指標對照 ＋ 左 7 欄雙趨勢 ｜ 右 5 欄可點選熱區表） */}
      {/* ============================================================ */}
      <section
        id="supply-section"
        aria-label="待售新成屋與低度使用空屋觀測"
        className="flex flex-col gap-8 border-t-2 border-[#16181D] pt-8 min-w-0 scroll-mt-20"
      >
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-baseline">
          <h2 className="font-serif text-2xl sm:text-[26px] font-bold text-[#16181D]">
            待售新成屋與低度使用空屋觀測（{scopeLabel}）
          </h2>
          <span className="text-xs text-[#616A78]">
            內政部不動產資訊平台第二版方法 · 新成屋 111Q1～114Q4 · 空屋 111H1～114H2
          </span>
        </div>

        {/* 非對稱雙欄對照頭條數字（取代四格卡片） */}
        <div className="grid grid-cols-1 gap-6 border-y border-[#D8D4C9] py-6 md:grid-cols-12 md:gap-0">
          <div className="md:col-span-5 md:pr-8 md:border-r md:border-[#D8D4C9]">
            <p className="text-xs font-semibold text-[#4A5260]">
              最新待售新成屋（{supplyData?.summary?.latest_newbuild_period || "—"}）
            </p>
            <div className="mt-2 flex flex-wrap items-baseline gap-x-4 gap-y-1 tabular-nums">
              <span className="font-serif text-4xl sm:text-5xl font-bold text-[#0F4C5C] leading-none">
                {isSupplyLoading ? "—" : (supplyData?.summary?.unsold_count || 0).toLocaleString()}
              </span>
              <span className="text-sm font-semibold text-[#4A5260]">宅</span>
              <span
                className={`text-xs font-bold ${
                  (supplyData?.summary?.unsold_qoq_pct || 0) > 0 ? "text-[#B5382A]" : "text-[#4A5260]"
                }`}
              >
                較前季{" "}
                {(supplyData?.summary?.unsold_qoq_pct || 0) > 0
                  ? `+${supplyData.summary.unsold_qoq_pct}%`
                  : `${supplyData?.summary?.unsold_qoq_pct ?? 0}%`}
              </span>
            </div>
            <p className="mt-2 text-xs text-[#616A78]">
              屋齡 5 年內完成第一次登記且待售之新成屋庫存，官方按季統計。
            </p>
          </div>

          <div className="md:col-span-7 md:pl-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-semibold text-[#4A5260]">
                最新低度使用空屋（{supplyData?.summary?.latest_vacancy_period || "—"}）
              </p>
              <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1 tabular-nums">
                <span className="font-serif text-4xl sm:text-5xl font-bold text-[#16181D] leading-none">
                  {isSupplyLoading ? "—" : (supplyData?.summary?.vacant_count || 0).toLocaleString()}
                </span>
                <span className="text-sm font-semibold text-[#4A5260]">宅</span>
              </div>
              <p className="mt-2 text-xs text-[#616A78]">月平均用電 ≤ 60 度住宅，按半年勾稽台電資料。</p>
            </div>

            <div className="sm:text-right border-t border-[#E5E2D9] pt-3 sm:border-t-0 sm:pt-0">
              <p className="text-xs font-semibold text-[#4A5260]">低度使用空屋率</p>
              <p className="mt-1 font-serif text-3xl sm:text-4xl font-bold text-[#B5382A] tabular-nums leading-none">
                {isSupplyLoading ? "—" : `${supplyData?.summary?.vacant_rate ?? 0}%`}
              </p>
              <p className="mt-1.5 text-xs text-[#4A5260] tabular-nums">
                較上期{" "}
                {(supplyData?.summary?.vacant_rate_delta_pp || 0) > 0
                  ? `+${supplyData.summary.vacant_rate_delta_pp} 個百分點`
                  : `${supplyData?.summary?.vacant_rate_delta_pp ?? 0} 個百分點`}
              </p>
            </div>
          </div>
        </div>

        {/* 左 7 欄雙趨勢圖 ｜ 右 5 欄互動式排行對照表（點選行政區即時切換左側兩張圖） */}
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-0 min-w-0 items-start">
          <div className="lg:col-span-7 lg:pr-8 flex flex-col gap-8 min-w-0">
            <div>
              <h3 className="text-base font-bold text-[#16181D]">
                各季待售新成屋（新建餘屋）宅數走勢
              </h3>
              <p className="mt-0.5 text-xs text-[#616A78] mb-3">
                111Q1～114Q4 季度庫存變化
              </p>
              <div className="h-[260px] sm:h-[290px]">
                {supplyData?.newbuild_quarterly_trend?.length > 0 ? (
                  <EChartsBox option={newbuildTrendOption} style={{ height: "100%", width: "100%" }} notMerge={true} />
                ) : (
                  <div className="flex h-full items-center justify-center border border-dashed border-[#C8C4B8] text-sm text-[#616A78]">
                    {isSupplyLoading ? "載入中..." : "暫無待售新成屋季度資料"}
                  </div>
                )}
              </div>
            </div>

            <div className="border-t border-[#D8D4C9] pt-7">
              <h3 className="text-base font-bold text-[#16181D]">
                低度使用（空屋）宅數與空屋率半年走勢
              </h3>
              <p className="mt-0.5 text-xs text-[#616A78] mb-3">
                上半年採 5–6 月、下半年採 11–12 月用電資料（111H1～114H2）
              </p>
              <div className="h-[260px] sm:h-[290px]">
                {supplyData?.vacancy_halfyear_trend?.length > 0 ? (
                  <EChartsBox option={vacancyTrendOption} style={{ height: "100%", width: "100%" }} notMerge={true} />
                ) : (
                  <div className="flex h-full items-center justify-center border border-dashed border-[#C8C4B8] text-sm text-[#616A78]">
                    {isSupplyLoading ? "載入中..." : "暫無低度使用空屋資料"}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 lg:border-l lg:border-[#D8D4C9] lg:pl-8 min-w-0">
            <h3 className="font-serif text-lg font-bold text-[#16181D]">
              {selectedCity === "all"
                ? "各縣市待售新成屋與空屋排行（Top 12）"
                : `${selectedCity} 各區排行（Top 12，點擊切換左側趨勢）`}
            </h3>
            <p className="mt-1 text-xs text-[#616A78] mb-4">
              依最新期待售新成屋宅數排序，並列最新一期空屋數與空屋率
            </p>

            <div className="overflow-x-auto border-t border-[#16181D]">
              <table className="w-full min-w-[380px] text-left text-sm">
                <thead>
                  <tr className="border-b border-[#D8D4C9] bg-[#ECEAE3]/70 text-xs font-bold text-[#4A5260]">
                    <th className="py-2.5 px-3">{selectedCity === "all" ? "縣市" : "行政區"}</th>
                    <th className="py-2.5 px-2.5 text-right">待售新成屋</th>
                    <th className="py-2.5 px-2.5 text-right">空屋數</th>
                    <th className="py-2.5 px-3 text-right">空屋率</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E2D9]">
                  {(supplyData?.area_ranking || []).length > 0 ? (
                    supplyData.area_ranking.map((row) => {
                      const isSelectedRow =
                        selectedCity !== "all" && selectedDistrict === row.township;
                      return (
                        <tr
                          key={`${row.city}-${row.township}`}
                          onClick={() => {
                            if (selectedCity === "all") {
                              handleCitySelect(row.city);
                            } else {
                              setSelectedDistrict(row.township);
                            }
                          }}
                          className={`cursor-pointer transition-colors ${
                            isSelectedRow ? "bg-[#ECEAE3] font-bold" : "hover:bg-white/70"
                          }`}
                        >
                          <td className="py-2.5 px-3 font-semibold text-[#16181D] whitespace-nowrap">
                            {row.area_name}
                            {isSelectedRow && (
                              <span className="ml-1.5 text-xs font-bold text-[#0F4C5C]">●</span>
                            )}
                          </td>
                          <td className="py-2.5 px-2.5 text-right font-bold text-[#0F4C5C] tabular-nums whitespace-nowrap">
                            {row.unsold_count.toLocaleString()}
                          </td>
                          <td className="py-2.5 px-2.5 text-right text-[#4A5260] tabular-nums whitespace-nowrap">
                            {row.vacant_count.toLocaleString()}
                          </td>
                          <td
                            className={`py-2.5 px-3 text-right font-bold tabular-nums whitespace-nowrap ${
                              row.vacant_rate >= 14 ? "text-[#B5382A]" : "text-[#16181D]"
                            }`}
                          >
                            {row.vacant_rate}%
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan="4" className="py-10 text-center text-sm text-[#616A78]">
                        {isSupplyLoading ? "載入中..." : "暫無排行資料"}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================ */}
      {/* 專題三：交屋後 3～5 年成屋轉手與讓利（反轉節奏：左 8 欄圖表 ｜ 右 4 欄摘要，下接全寬熱區表） */}
      {/* ============================================================ */}
      <section
        aria-label="交屋後 3 至 5 年轉手與讓利觀察"
        className="flex flex-col gap-8 border-t-2 border-[#16181D] pt-8 min-w-0"
      >
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-baseline">
          <h2 className="font-serif text-2xl sm:text-[26px] font-bold text-[#16181D]">
            交屋後 3～5 年成屋轉手與讓利觀察（{cityScopeLabel}）
          </h2>
          <span className="text-xs text-[#616A78]">
            追蹤寬限期常見屆滿窗口之成交佔比與低於同區均價 85% 折價件數
          </span>
        </div>

        {/* 左 8 欄圖表 ｜ 右 4 欄直立摘要指標 */}
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-0 border-t border-[#D8D4C9] pt-6 min-w-0">
          <div className="lg:col-span-8 lg:pr-8 min-w-0">
            <h3 className="text-base font-bold text-[#16181D]">
              屋齡 3～5 年新成屋季轉手量與市佔趨勢（民國 111 年迄今）
            </h3>
            <p className="mt-1 text-xs text-[#616A78] mb-3">
              若比率明顯走升，常反映大量交屋區進入寬限期屆滿或獲利了結期
            </p>
            <div className="h-[300px] sm:h-[340px]">
              {pressureData?.quarterly_trend?.length > 0 ? (
                <EChartsBox option={pressureTrendOption} style={{ height: "100%", width: "100%" }} notMerge={true} />
              ) : (
                <div className="flex h-full items-center justify-center border border-dashed border-[#C8C4B8] text-sm text-[#616A78]">
                  {isLoading ? "資料載入中..." : "暫無趨勢資料"}
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-4 lg:border-l lg:border-[#D8D4C9] lg:pl-8 divide-y divide-[#E5E2D9] flex flex-col justify-between">
            <div className="pb-5">
              <p className="text-xs font-semibold text-[#4A5260]">近 4 季屋齡 3～5 年轉手量</p>
              <p className="mt-2 flex items-baseline gap-2 tabular-nums">
                <span className="font-serif text-4xl font-bold text-[#0F4C5C] leading-none">
                  {isLoading ? "—" : (pressureData?.summary?.recent_4q_count || 0).toLocaleString()}
                </span>
                <span className="text-sm font-semibold text-[#4A5260]">筆</span>
              </p>
              <p className="mt-1.5 text-xs text-[#616A78] tabular-nums">
                佔同期成屋交易 {pressureData?.summary?.recent_4q_share_pct ?? 0}%
              </p>
            </div>

            <div className="py-5">
              <p className="text-xs font-semibold text-[#4A5260]">
                最新季轉手量變動（{pressureData?.summary?.latest_quarter || "—"}）
              </p>
              <p
                className={`mt-2 font-serif text-3xl font-bold tabular-nums leading-none ${
                  (pressureData?.summary?.qoq_change_pct || 0) > 0 ? "text-[#B5382A]" : "text-[#16181D]"
                }`}
              >
                {isLoading
                  ? "—"
                  : `${(pressureData?.summary?.qoq_change_pct || 0) >= 0 ? "+" : ""}${pressureData?.summary?.qoq_change_pct ?? 0}%`}
              </p>
              <p className="mt-1.5 text-xs text-[#616A78]">與前一季相比之量能變化</p>
            </div>

            <div className="pt-5">
              <p className="text-xs font-semibold text-[#4A5260]">熱區低價讓利比率（&lt;均價 85%）</p>
              <p className="mt-2 font-serif text-3xl font-bold text-[#B5382A] tabular-nums leading-none">
                {isLoading ? "—" : `${pressureData?.summary?.avg_discount_ratio_pct ?? 0}%`}
              </p>
              <p className="mt-1.5 text-xs text-[#616A78]">折價幅度超過 15% 之交易佔比</p>
            </div>
          </div>
        </div>

        {/* 全寬熱區排行報表 */}
        <div className="border-t border-[#D8D4C9] pt-7">
          <div className="flex flex-col justify-between gap-1 pb-3 sm:flex-row sm:items-baseline">
            <h3 className="font-serif text-lg font-bold text-[#16181D]">
              近 4 季 3～5 年新屋轉手與讓利熱區排行（Top 12 行政區）
            </h3>
            <p className="text-xs text-[#616A78]">
              同時對照轉手量體與「低於同區同屋齡均價 85%」折價比率
            </p>
          </div>
          <div className="overflow-x-auto border-t border-[#16181D]">
            <table className="w-full min-w-[540px] text-left text-sm">
              <thead>
                <tr className="border-b border-[#D8D4C9] bg-[#ECEAE3]/70 text-xs font-bold text-[#4A5260]">
                  <th className="py-2.5 px-3">行政區</th>
                  <th className="py-2.5 px-3 text-right">近 4 季轉手</th>
                  <th className="py-2.5 px-3 text-right">區均價</th>
                  <th className="py-2.5 px-3 text-right">折價件數</th>
                  <th className="py-2.5 px-3 text-right">讓利佔比</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E2D9]">
                {(pressureData?.hotspot_districts || []).length > 0 ? (
                  pressureData.hotspot_districts.map((row, idx) => (
                    <tr key={`${row.city}-${row.township}-${idx}`} className="hover:bg-white/70">
                      <td className="py-2.5 px-3 font-semibold text-[#16181D] whitespace-nowrap">
                        {row.city}{row.township}
                      </td>
                      <td className="py-2.5 px-3 text-right font-bold text-[#0F4C5C] tabular-nums whitespace-nowrap">
                        {row.volume_4q.toLocaleString()} 筆
                      </td>
                      <td className="py-2.5 px-3 text-right text-[#4A5260] tabular-nums whitespace-nowrap">
                        {row.avg_price} 萬/坪
                      </td>
                      <td className="py-2.5 px-3 text-right text-[#4A5260] tabular-nums whitespace-nowrap">
                        {row.discount_count} 筆
                      </td>
                      <td
                        className={`py-2.5 px-3 text-right font-bold tabular-nums whitespace-nowrap ${
                          row.discount_ratio_pct >= 20 ? "text-[#B5382A]" : "text-[#16181D]"
                        }`}
                      >
                        {row.discount_ratio_pct}%
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="5" className="py-10 text-center text-sm text-[#616A78]">
                      {isLoading ? "載入中..." : "暫無符合條件的熱區資料"}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}

export const RiskWatch = RiskWatchPage;
export default RiskWatchPage;
