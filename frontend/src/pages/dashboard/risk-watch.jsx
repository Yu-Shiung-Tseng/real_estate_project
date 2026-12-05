import React, { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import {
  ExclamationTriangleIcon,
  BuildingOffice2Icon,
  InformationCircleIcon,
  MagnifyingGlassIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  HomeModernIcon,
  ArrowTrendingDownIcon,
} from "@heroicons/react/24/outline";
import axios from "axios";
import ReactECharts from "echarts-for-react";

const API_BASE_URL = import.meta.env.VITE_API_URL || "";
const api = axios.create({ baseURL: API_BASE_URL });

const CITIES = [
  "all", "基隆市", "臺北市", "新北市", "桃園市", "新竹市", "新竹縣", "苗栗縣", "臺中市",
  "彰化縣", "南投縣", "雲林縣", "嘉義市", "嘉義縣", "臺南市", "高雄市", "屏東縣",
  "宜蘭縣", "花蓮縣", "臺東縣", "澎湖縣", "金門縣", "連江縣",
];

export function RiskWatchPage() {
  const location = useLocation();
  const [selectedCity, setSelectedCity] = useState("all");
  const [selectedDistrict, setSelectedDistrict] = useState("all");

  const [cancelData, setCancelData] = useState(null);
  const [pressureData, setPressureData] = useState(null);
  const [supplyData, setSupplyData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSupplyLoading, setIsSupplyLoading] = useState(true);

  const [projectSearch, setProjectSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // 若從主頁點「歷年走勢 →」帶 #supply-section，自動捲動至供給與空屋專區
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
      .catch((err) => console.error("載入解約與賣壓資料失敗:", err))
      .finally(() => {
        if (!isCancelled) setIsLoading(false);
      });

    return () => {
      isCancelled = true;
    };
  }, [selectedCity]);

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
      .catch((err) => console.error("載入待售新成屋與空屋資料失敗:", err))
      .finally(() => {
        if (!isCancelled) setIsSupplyLoading(false);
      });

    return () => {
      isCancelled = true;
    };
  }, [selectedCity, selectedDistrict]);

  const handleCitySelect = (cityVal) => {
    setSelectedCity(cityVal);
    setSelectedDistrict("all");
  };

  // 圖表 1：各季預售屋解約金額（上）與件數（下）上下雙區分離圖
  const getCancelTrendOption = () => {
    const rows = cancelData?.quarterly_trend || [];
    const labels = rows.map((r) => r.label);
    return {
      axisPointer: {
        link: [{ xAxisIndex: "all" }],
        lineStyle: { color: "#596374", width: 1, type: "dashed" },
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
            html += `${p.marker} ${p.seriesName}：<span style="font-weight:700;">${val} ${unit}</span><br/>`;
          });
          return html;
        },
      },
      legend: {
        type: "scroll",
        data: ["累計解約金額 (億元)", "解約件數 (筆)"],
        bottom: 0,
        itemGap: 16,
        textStyle: { color: "#3F4959", fontSize: 12 },
      },
      grid: [
        { left: 54, right: 16, top: 30, height: "38%" },
        { left: 54, right: 16, top: "59%", height: "25%" },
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
          axisLine: { lineStyle: { color: "#DEDBD2" } },
          axisLabel: { color: "#475162", fontSize: 11 },
          axisPointer: { type: "shadow" },
        },
      ],
      yAxis: [
        {
          type: "value",
          gridIndex: 0,
          name: "金額 (億)",
          splitNumber: 3,
          nameTextStyle: { color: "#78350F", fontSize: 11, padding: [0, 0, 4, 0] },
          axisLabel: { color: "#475162", fontSize: 11, formatter: "{value}億" },
          splitLine: { lineStyle: { color: "#ECEAE2" } },
        },
        {
          type: "value",
          gridIndex: 1,
          name: "件數 (筆)",
          splitNumber: 2,
          nameTextStyle: { color: "#991B1B", fontSize: 11, padding: [0, 0, 2, 0] },
          axisLabel: { color: "#475162", fontSize: 11 },
          splitLine: { lineStyle: { color: "#F3F1EB" } },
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
          lineStyle: { width: 2.6, color: "#9A5B13" },
          itemStyle: { color: "#9A5B13" },
          areaStyle: { color: "rgba(154, 91, 19, 0.10)" },
        },
        {
          name: "解約件數 (筆)",
          type: "bar",
          xAxisIndex: 1,
          yAxisIndex: 1,
          data: rows.map((r) => r.count),
          barMaxWidth: 26,
          itemStyle: { color: "#B91C1C", borderRadius: [3, 3, 0, 0] },
        },
      ],
    };
  };

  // 圖表 2：縣市 / 行政區解約熱區排行
  const getAreaRankingOption = () => {
    const rows = [...(cancelData?.area_ranking || [])].reverse();
    return {
      tooltip: {
        trigger: "axis",
        confine: true,
        backgroundColor: "#FFFFFF",
        borderColor: "#DEDBD2",
        textStyle: { color: "#141923", fontSize: 12 },
        axisPointer: { type: "shadow" },
        formatter: (params) => {
          const item = params[0];
          const raw = rows[item.dataIndex];
          return `<b>${raw.area_name}</b><br/>解約件數：<b>${raw.count} 筆</b><br/>涉及建案：${raw.projects} 個<br/>累計金額：${raw.total_amount_yi} 億元`;
        },
      },
      grid: { left: "3%", right: "18%", top: "4%", bottom: "4%", containLabel: true },
      xAxis: {
        type: "value",
        axisLabel: { color: "#475162", fontSize: 11 },
        splitLine: { lineStyle: { color: "#ECEAE2" } },
      },
      yAxis: {
        type: "category",
        data: rows.map((r) => r.area_name),
        axisLabel: { color: "#141923", fontSize: 12 },
      },
      series: [
        {
          type: "bar",
          data: rows.map((r) => r.count),
          barMaxWidth: 18,
          itemStyle: { color: "#B93829", borderRadius: [0, 4, 4, 0] },
          label: { show: true, position: "right", formatter: "{c} 筆", fontSize: 11, color: "#3F4959" },
        },
      ],
    };
  };

  // 圖表 3（NEW）：各季待售新成屋宅數走勢
  const getNewbuildTrendOption = () => {
    const rows = supplyData?.newbuild_quarterly_trend || [];
    return {
      tooltip: {
        trigger: "axis",
        confine: true,
        backgroundColor: "#FFFFFF",
        borderColor: "#DEDBD2",
        textStyle: { color: "#141923", fontSize: 12 },
        axisPointer: { type: "shadow" },
        formatter: (params) => {
          const p = params[0];
          return `<b>${p.axisValue}</b><br/>待售新成屋：<b>${Number(p.value).toLocaleString()} 宅</b>`;
        },
      },
      grid: { left: "3%", right: "4%", top: "12%", bottom: "10%", containLabel: true },
      xAxis: {
        type: "category",
        data: rows.map((r) => r.label),
        axisLine: { lineStyle: { color: "#DEDBD2" } },
        axisLabel: { color: "#475162", fontSize: 11 },
      },
      yAxis: {
        type: "value",
        name: "待售宅數",
        nameTextStyle: { color: "#475162", fontSize: 11 },
        axisLabel: { color: "#475162", fontSize: 11 },
        splitLine: { lineStyle: { color: "#ECEAE2" } },
      },
      series: [
        {
          name: "待售新成屋 (宅)",
          type: "bar",
          data: rows.map((r) => r.unsold_count),
          barMaxWidth: 26,
          itemStyle: { color: "#0F4C5C", borderRadius: [4, 4, 0, 0] },
        },
      ],
    };
  };

  // 圖表 4（NEW）：低度使用（空屋）宅數與空屋率半年走勢
  const getVacancyTrendOption = () => {
    const rows = supplyData?.vacancy_halfyear_trend || [];
    return {
      tooltip: {
        trigger: "axis",
        confine: true,
        backgroundColor: "#FFFFFF",
        borderColor: "#DEDBD2",
        textStyle: { color: "#141923", fontSize: 12 },
        axisPointer: { type: "cross" },
      },
      legend: { type: "scroll", data: ["低度使用空屋 (宅)", "空屋率 (%)"], bottom: 0, textStyle: { color: "#3F4959", fontSize: 12 } },
      grid: { left: "3%", right: "4%", top: "12%", bottom: "14%", containLabel: true },
      xAxis: {
        type: "category",
        data: rows.map((r) => r.label),
        axisLine: { lineStyle: { color: "#DEDBD2" } },
        axisLabel: { color: "#475162", fontSize: 11 },
      },
      yAxis: [
        {
          type: "value",
          name: "空屋宅數",
          nameTextStyle: { color: "#475162", fontSize: 11 },
          axisLabel: { color: "#475162", fontSize: 11 },
          splitLine: { lineStyle: { color: "#ECEAE2" } },
        },
        {
          type: "value",
          name: "空屋率 (%)",
          splitNumber: 4,
          nameTextStyle: { color: "#78350F", fontSize: 11 },
          axisLabel: { color: "#78350F", fontSize: 11, formatter: "{value}%" },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: "低度使用空屋 (宅)",
          type: "bar",
          yAxisIndex: 0,
          data: rows.map((r) => r.vacant_count),
          barMaxWidth: 28,
          itemStyle: { color: "rgba(15, 76, 92, 0.32)", borderRadius: [4, 4, 0, 0] },
        },
        {
          name: "空屋率 (%)",
          type: "line",
          yAxisIndex: 1,
          data: rows.map((r) => r.vacant_rate),
          smooth: true,
          symbolSize: 7,
          lineStyle: { width: 2.8, color: "#9A5B13" },
          itemStyle: { color: "#9A5B13" },
        },
      ],
    };
  };

  // 圖表 5：屋齡 3~5 年轉手量與市佔趨勢
  const getPressureTrendOption = () => {
    const rows = pressureData?.quarterly_trend || [];
    return {
      tooltip: {
        trigger: "axis",
        confine: true,
        backgroundColor: "#FFFFFF",
        borderColor: "#DEDBD2",
        textStyle: { color: "#141923", fontSize: 12 },
        axisPointer: { type: "cross" },
      },
      legend: { type: "scroll", data: ["屋齡 3~5 年成交量 (筆)", "佔成屋市場比率 (%)"], bottom: 0, textStyle: { color: "#3F4959", fontSize: 12 } },
      grid: { left: "3%", right: "4%", bottom: "14%", containLabel: true },
      xAxis: {
        type: "category",
        data: rows.map((r) => r.label),
        axisLine: { lineStyle: { color: "#DEDBD2" } },
        axisLabel: { color: "#475162", fontSize: 11 },
      },
      yAxis: [
        {
          type: "value",
          name: "成交量 (筆)",
          nameTextStyle: { color: "#475162", fontSize: 11 },
          axisLabel: { color: "#475162", fontSize: 11 },
          splitLine: { lineStyle: { color: "#ECEAE2" } },
        },
        {
          type: "value",
          name: "佔比 (%)",
          splitNumber: 4,
          nameTextStyle: { color: "#9A5B13", fontSize: 11 },
          axisLabel: { color: "#9A5B13", fontSize: 11, formatter: "{value}%" },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: "屋齡 3~5 年成交量 (筆)",
          type: "bar",
          yAxisIndex: 0,
          data: rows.map((r) => r.age3_5_count),
          barMaxWidth: 26,
          itemStyle: { color: "rgba(15, 76, 92, 0.45)", borderRadius: [4, 4, 0, 0] },
        },
        {
          name: "佔成屋市場比率 (%)",
          type: "line",
          yAxisIndex: 1,
          data: rows.map((r) => r.share_pct),
          smooth: true,
          symbolSize: 6,
          lineStyle: { width: 2.8, color: "#B93829" },
          itemStyle: { color: "#B93829" },
        },
      ],
    };
  };

  // 最新解約明細搜尋與分頁
  const recentList = (cancelData?.recent_records || []).filter((item) => {
    if (!projectSearch.trim()) return true;
    const kw = projectSearch.trim().toLowerCase();
    return (
      (item.project_name || "").toLowerCase().includes(kw) ||
      (item.city || "").toLowerCase().includes(kw) ||
      (item.township || "").toLowerCase().includes(kw)
    );
  });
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
    <div className="flex flex-col gap-7 min-w-0">
      {/* 頂部主標題與縣市／行政區切換 */}
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-[#141923] leading-tight">
            預售屋解約、新成屋庫存與賣壓觀察
          </h1>
          <p className="mt-1.5 text-sm text-[#475162] max-w-[68ch]">
            整合內政部「預售屋解約紀錄」、「待售新成屋（季）」、「低度使用空屋（半年）」與「屋齡 3～5 年成屋讓利」，多維追蹤供給與交屋賣壓。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <label htmlFor="risk-city-select" className="text-xs font-bold text-[#3F4959] whitespace-nowrap">
              縣市範圍
            </label>
            <select
              id="risk-city-select"
              value={selectedCity}
              onChange={(e) => handleCitySelect(e.target.value)}
              className="h-10 min-w-[155px] rounded-lg border border-[#DEDBD2] bg-white px-3 text-sm font-medium text-[#141923] focus:border-[#0F4C5C] focus:outline-none cursor-pointer"
            >
              {CITIES.map((c) => (
                <option key={c} value={c}>
                  {c === "all" ? "全台總覽（22 縣市）" : c}
                </option>
              ))}
            </select>
          </div>

          {selectedCity !== "all" && (supplyData?.districts?.length || 0) > 0 && (
            <div className="flex items-center gap-2">
              <label htmlFor="risk-district-select" className="text-xs font-bold text-[#3F4959] whitespace-nowrap">
                新成屋／空屋行政區
              </label>
              <select
                id="risk-district-select"
                value={selectedDistrict}
                onChange={(e) => setSelectedDistrict(e.target.value)}
                className="h-10 min-w-[130px] rounded-lg border border-[#DEDBD2] bg-white px-3 text-sm font-medium text-[#141923] focus:border-[#0F4C5C] focus:outline-none cursor-pointer"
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

      {/* 資料口徑透明說明（限制閱讀行寬 max-w-[68ch] 並維持高對比） */}
      <div className="rounded-xl border border-[#DEDBD2] bg-[#EFEDE7]/75 px-4 py-3.5 sm:px-5">
        <div className="flex items-start gap-3">
          <InformationCircleIcon className="h-5 w-5 shrink-0 text-[#0F4C5C] mt-0.5" />
          <p className="text-xs leading-relaxed text-[#3F4959] max-w-[68ch]">
            <strong className="text-[#141923]">資料口徑說明：</strong>
            銀行房貸違約屬金融隱私，實價登錄未直接揭露；本頁整合三組官方公開指標輔助觀測：
            <strong className="text-[#991B1B]">（1）預售屋公開解約</strong>（112Q3 起揭露，官方季檔會回溯補登）、
            <strong className="text-[#0B3B48]">（2）待售新成屋與低度使用空屋</strong>（內政部第二版方法，新成屋按季、空屋按半年發布）與
            <strong className="text-[#78350F]">（3）屋齡 3～5 年讓利佔比</strong>（寬限期屆滿窗口之低於均價 85% 折價件數）。
          </p>
        </div>
      </div>

      {/* ========================================== */}
      {/* 區塊一：預售屋公開解約追蹤 */}
      {/* ========================================== */}
      <section aria-label="預售屋公開解約追蹤" className="flex flex-col gap-5 min-w-0">
        <div className="flex items-center gap-2">
          <ExclamationTriangleIcon className="h-5 w-5 text-[#B91C1C]" />
          <h2 className="text-lg font-bold text-[#141923]">
            預售屋公開解約追蹤（{cityScopeLabel}）
          </h2>
        </div>

        {/* 4 欄統計帶（單一外框分隔，零巢狀卡片） */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 rounded-xl border border-[#DEDBD2] bg-white divide-y sm:divide-y-0 sm:divide-x divide-[#ECEAE2]">
          <div className="p-4 sm:p-5">
            <p className="text-xs font-semibold text-[#596374]">累計公開解約件數</p>
            <p className="mt-1.5 text-2xl font-bold text-[#B91C1C] tabular-nums">
              {isLoading ? "—" : `${(cancelData?.summary?.total_cancellations || 0).toLocaleString()} 筆`}
            </p>
          </div>
          <div className="p-4 sm:p-5">
            <p className="text-xs font-semibold text-[#596374]">涉及預售建案數</p>
            <p className="mt-1.5 text-2xl font-bold text-[#141923] tabular-nums">
              {isLoading ? "—" : `${(cancelData?.summary?.affected_projects || 0).toLocaleString()} 個`}
            </p>
          </div>
          <div className="p-4 sm:p-5">
            <p className="text-xs font-semibold text-[#596374]">累計解約總金額</p>
            <p className="mt-1.5 text-2xl font-bold text-[#141923] tabular-nums">
              {isLoading ? "—" : `${cancelData?.summary?.total_amount_yi || 0} 億元`}
            </p>
          </div>
          <div className="p-4 sm:p-5">
            <p className="text-xs font-semibold text-[#596374]">平均每戶解約總價</p>
            <p className="mt-1.5 text-2xl font-bold text-[#141923] tabular-nums">
              {isLoading ? "—" : `${(cancelData?.summary?.avg_total_price_wan || 0).toLocaleString()} 萬`}
            </p>
            <p className="mt-1 text-xs text-[#596374] tabular-nums">
              最新解約日：{cancelData?.summary?.latest_cancel_date || "—"}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 min-w-0">
          <div className="lg:col-span-7 min-w-0 rounded-xl border border-[#DEDBD2] bg-white p-4 sm:p-5">
            <h3 className="text-[15px] font-bold text-[#141923]">
              各季預售屋解約金額與件數走勢（依解約日期統計）
            </h3>
            <p className="mt-0.5 text-xs text-[#596374] mb-3">
              上方為各季累計解約金額、下方為各季解約件數，可清楚對照 113 年 Q3 信用管制前後波峰
            </p>
            <div className="h-[340px] sm:h-[400px]">
              {cancelData?.quarterly_trend?.length > 0 ? (
                <ReactECharts option={getCancelTrendOption()} style={{ height: "100%", width: "100%" }} notMerge={true} />
              ) : (
                <div className="flex h-full items-center justify-center rounded-lg bg-[#F6F5F1] text-sm text-[#596374]">
                  {isLoading ? "資料載入中..." : "查無符合範圍之預售屋解約資料"}
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-5 min-w-0 rounded-xl border border-[#DEDBD2] bg-white p-4 sm:p-5">
            <h3 className="text-[15px] font-bold text-[#141923]">
              {selectedCity === "all" ? "各縣市預售屋解約熱區 Top 12" : `${selectedCity} 各行政區解約排行 Top 12`}
            </h3>
            <p className="mt-0.5 text-xs text-[#596374] mb-3">依實價登錄累計公開解約件數排序</p>
            <div className="h-[340px] sm:h-[400px]">
              {cancelData?.area_ranking?.length > 0 ? (
                <ReactECharts option={getAreaRankingOption()} style={{ height: "100%", width: "100%" }} notMerge={true} />
              ) : (
                <div className="flex h-full items-center justify-center rounded-lg bg-[#F6F5F1] text-sm text-[#596374]">
                  {isLoading ? "資料載入中..." : "暫無排行資料"}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 高解約建案 Top 15 + 最新解約明細 */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 min-w-0">
          <div className="lg:col-span-5 min-w-0 rounded-xl border border-[#DEDBD2] bg-white overflow-hidden">
            <div className="border-b border-[#ECEAE2] bg-[#F6F5F1]/70 px-5 py-3.5">
              <h3 className="text-[15px] font-bold text-[#141923]">解約件數較多之預售建案（Top 15）</h3>
              <p className="mt-0.5 text-xs text-[#596374]">
                大型量體建案總戶數較多，判讀件數時請搭配建案規模
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#DEDBD2] bg-[#EFEDE7]/60 text-xs font-bold text-[#3F4959]">
                    <th className="py-3 px-4">建案名稱</th>
                    <th className="py-3 px-3">區域</th>
                    <th className="py-3 px-3 text-right">解約數</th>
                    <th className="py-3 px-4 text-right">均總價</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECEAE2]">
                  {(cancelData?.top_projects || []).length > 0 ? (
                    cancelData.top_projects.map((p, idx) => (
                      <tr key={`${p.city}-${p.project_name}-${idx}`} className="hover:bg-[#F6F5F1]">
                        <td className="py-2.5 px-4 font-semibold text-[#141923]">{p.project_name}</td>
                        <td className="py-2.5 px-3 text-xs text-[#475162] whitespace-nowrap">
                          {p.city}{p.township}
                        </td>
                        <td className="py-2.5 px-3 text-right font-bold text-[#B91C1C] tabular-nums whitespace-nowrap">
                          {p.cancel_count} 筆
                        </td>
                        <td className="py-2.5 px-4 text-right text-[#3F4959] tabular-nums whitespace-nowrap">
                          {p.avg_total_price_wan.toLocaleString()} 萬
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="4" className="py-10 text-center text-sm text-[#596374]">
                        {isLoading ? "載入中..." : "查無解約建案紀錄"}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="lg:col-span-7 min-w-0 rounded-xl border border-[#DEDBD2] bg-white overflow-hidden">
            <div className="flex flex-col justify-between gap-3 border-b border-[#ECEAE2] bg-[#F6F5F1]/70 px-5 py-3.5 sm:flex-row sm:items-center">
              <div>
                <h3 className="text-[15px] font-bold text-[#141923]">最新預售屋解約明細（近 100 筆）</h3>
                <p className="mt-0.5 text-xs text-[#596374]">可依建案名稱、縣市或行政區快速篩選</p>
              </div>
              <div className="relative w-full sm:w-56">
                <MagnifyingGlassIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#596374]" />
                <input
                  type="text"
                  aria-label="搜尋建案或行政區"
                  placeholder="搜尋建案或行政區..."
                  value={projectSearch}
                  onChange={(e) => {
                    setProjectSearch(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="h-9 w-full rounded-lg border border-[#DEDBD2] bg-white pl-9 pr-3 text-xs text-[#141923] placeholder:text-[#596374] focus:border-[#0F4C5C] focus:outline-none"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-sm">
                <thead>
                  <tr className="border-b border-[#DEDBD2] bg-[#EFEDE7]/60 text-xs font-bold text-[#3F4959]">
                    <th className="py-3 px-4">解約日期</th>
                    <th className="py-3 px-3">原簽約日</th>
                    <th className="py-3 px-3">區域</th>
                    <th className="py-3 px-3">建案名稱</th>
                    <th className="py-3 px-3">情形</th>
                    <th className="py-3 px-4 text-right">原總價</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECEAE2]">
                  {pagedRecent.length > 0 ? (
                    pagedRecent.map((item, idx) => (
                      <tr key={`${item.project_name}-${item.cancel_date}-${idx}`} className="hover:bg-[#F6F5F1]">
                        <td className="py-2.5 px-4 font-semibold text-[#991B1B] tabular-nums whitespace-nowrap">
                          {item.cancel_date}
                        </td>
                        <td className="py-2.5 px-3 text-xs text-[#475162] tabular-nums whitespace-nowrap">
                          {item.contract_date}
                        </td>
                        <td className="py-2.5 px-3 text-xs text-[#3F4959] whitespace-nowrap">
                          {item.city}{item.township}
                        </td>
                        <td className="py-2.5 px-3 font-medium text-[#141923]">{item.project_name}</td>
                        <td className="py-2.5 px-3">
                          <span className="inline-block rounded bg-[#FEF2F2] border border-[#FECACA] px-2 py-0.5 text-xs font-semibold text-[#991B1B] whitespace-nowrap">
                            {item.cancel_type}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-right font-bold text-[#141923] tabular-nums whitespace-nowrap">
                          {item.total_price_wan.toLocaleString()} 萬
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="6" className="py-10 text-center text-sm text-[#596374]">
                        {isLoading ? "載入中..." : "查無符合關鍵字的解約明細"}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-[#ECEAE2] px-4 py-3">
                <span className="text-xs font-medium text-[#475162] tabular-nums">
                  共 {recentList.length} 筆 · 第 {currentPage} / {totalPages} 頁
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={currentPage === 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#DEDBD2] bg-white px-2.5 py-1 text-xs font-semibold text-[#141923] hover:bg-[#F6F5F1] disabled:opacity-45"
                  >
                    <ChevronLeftIcon className="h-3.5 w-3.5" /> 上一頁
                  </button>
                  <button
                    type="button"
                    disabled={currentPage === totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#DEDBD2] bg-white px-2.5 py-1 text-xs font-semibold text-[#141923] hover:bg-[#F6F5F1] disabled:opacity-45"
                  >
                    下一頁 <ChevronRightIcon className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ========================================== */}
      {/* 區塊二（NEW）：官方待售新成屋（季）與低度使用空屋（半年） */}
      {/* ========================================== */}
      <section
        id="supply-section"
        aria-label="待售新成屋與低度使用空屋觀測"
        className="flex flex-col gap-5 pt-4 border-t border-[#DEDBD2] min-w-0 scroll-mt-20"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <HomeModernIcon className="h-5 w-5 text-[#0F4C5C]" />
            <h2 className="text-lg font-bold text-[#141923]">
              待售新成屋與低度使用空屋觀測（{scopeLabel}）
            </h2>
          </div>
          <span className="text-xs font-semibold text-[#475162]">
            資料來源：內政部不動產資訊平台第二版方法（新成屋 111Q1～114Q4 · 空屋 111H1～114H2）
          </span>
        </div>

        {/* 4 欄供給摘要帶 */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 rounded-xl border border-[#DEDBD2] bg-white divide-y sm:divide-y-0 sm:divide-x divide-[#ECEAE2]">
          <div className="p-4 sm:p-5">
            <p className="text-xs font-semibold text-[#596374]">
              最新待售新成屋（{supplyData?.summary?.latest_newbuild_period || "—"}）
            </p>
            <p className="mt-1.5 text-2xl font-bold text-[#0F4C5C] tabular-nums">
              {isSupplyLoading ? "—" : `${(supplyData?.summary?.unsold_count || 0).toLocaleString()} 宅`}
            </p>
            <p className="mt-1 text-xs font-semibold text-[#475162] tabular-nums">
              較前季{" "}
              <span
                className={
                  (supplyData?.summary?.unsold_qoq_pct || 0) > 0
                    ? "text-[#991B1B]"
                    : (supplyData?.summary?.unsold_qoq_pct || 0) < 0
                    ? "text-[#166534]"
                    : "text-[#475162]"
                }
              >
                {(supplyData?.summary?.unsold_qoq_pct || 0) > 0
                  ? `+${supplyData.summary.unsold_qoq_pct}%`
                  : `${supplyData?.summary?.unsold_qoq_pct ?? 0}%`}
              </span>
            </p>
          </div>

          <div className="p-4 sm:p-5">
            <p className="text-xs font-semibold text-[#596374]">
              最新低度使用空屋（{supplyData?.summary?.latest_vacancy_period || "—"}）
            </p>
            <p className="mt-1.5 text-2xl font-bold text-[#141923] tabular-nums">
              {isSupplyLoading ? "—" : `${(supplyData?.summary?.vacant_count || 0).toLocaleString()} 宅`}
            </p>
            <p className="mt-1 text-xs text-[#596374]">月平均用電 ≤ 60 度住宅</p>
          </div>

          <div className="p-4 sm:p-5">
            <p className="text-xs font-semibold text-[#596374]">最新低度使用空屋率</p>
            <p className="mt-1.5 text-2xl font-bold text-[#92400E] tabular-nums">
              {isSupplyLoading ? "—" : `${supplyData?.summary?.vacant_rate ?? 0}%`}
            </p>
            <p className="mt-1 text-xs font-semibold text-[#475162] tabular-nums">
              較上期{" "}
              {(supplyData?.summary?.vacant_rate_delta_pp || 0) > 0
                ? `+${supplyData.summary.vacant_rate_delta_pp} 個百分點`
                : `${supplyData?.summary?.vacant_rate_delta_pp ?? 0} 個百分點`}
            </p>
          </div>

          <div className="p-4 sm:p-5">
            <p className="text-xs font-semibold text-[#596374]">統計更新頻率說明</p>
            <p className="mt-1.5 text-sm font-bold text-[#141923]">新成屋按季 · 空屋按半年</p>
            <p className="mt-1 text-xs text-[#596374]">
              內政部每半年公布兩季新成屋與一期空屋統計
            </p>
          </div>
        </div>

        {/* 雙圖表：待售新成屋季度趨勢 + 低度使用空屋半年趨勢 */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 min-w-0">
          <div className="lg:col-span-6 min-w-0 rounded-xl border border-[#DEDBD2] bg-white p-4 sm:p-5">
            <h3 className="text-[15px] font-bold text-[#141923]">
              各季待售新成屋（新建餘屋）宅數走勢
            </h3>
            <p className="mt-0.5 text-xs text-[#596374] mb-3">
              屋齡 5 年內第一次登記且待售之新成屋庫存變化（111Q1～114Q4）
            </p>
            <div className="h-[280px] sm:h-[320px]">
              {supplyData?.newbuild_quarterly_trend?.length > 0 ? (
                <ReactECharts option={getNewbuildTrendOption()} style={{ height: "100%", width: "100%" }} notMerge={true} />
              ) : (
                <div className="flex h-full items-center justify-center rounded-lg bg-[#F6F5F1] text-sm text-[#596374]">
                  {isSupplyLoading ? "載入中..." : "暫無待售新成屋季度資料"}
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-6 min-w-0 rounded-xl border border-[#DEDBD2] bg-white p-4 sm:p-5">
            <h3 className="text-[15px] font-bold text-[#141923]">
              低度使用（空屋）宅數與空屋率半年走勢
            </h3>
            <p className="mt-0.5 text-xs text-[#596374] mb-3">
              上半年採 5–6 月、下半年採 11–12 月台電用電資料勾稽（111H1～114H2）
            </p>
            <div className="h-[280px] sm:h-[320px]">
              {supplyData?.vacancy_halfyear_trend?.length > 0 ? (
                <ReactECharts option={getVacancyTrendOption()} style={{ height: "100%", width: "100%" }} notMerge={true} />
              ) : (
                <div className="flex h-full items-center justify-center rounded-lg bg-[#F6F5F1] text-sm text-[#596374]">
                  {isSupplyLoading ? "載入中..." : "暫無低度使用空屋資料"}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 熱區對照表：待售新成屋 Top 12 並列空屋數與空屋率 */}
        <div className="rounded-xl border border-[#DEDBD2] bg-white overflow-hidden">
          <div className="border-b border-[#ECEAE2] bg-[#F6F5F1]/70 px-5 py-3.5">
            <h3 className="text-[15px] font-bold text-[#141923]">
              {selectedCity === "all"
                ? "各縣市待售新成屋與空屋對照排行（Top 12）"
                : `${selectedCity} 各行政區待售新成屋與空屋對照排行（Top 12，點擊列可切換趨勢）`}
            </h3>
            <p className="mt-0.5 text-xs text-[#596374]">
              依最新期待售新成屋宅數排序，並列最新一期低度使用空屋宅數與空屋率
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead>
                <tr className="border-b border-[#DEDBD2] bg-[#EFEDE7]/60 text-xs font-bold text-[#3F4959]">
                  <th className="py-3 px-4">{selectedCity === "all" ? "縣市" : "行政區"}</th>
                  <th className="py-3 px-4 text-right">
                    待售新成屋（{supplyData?.summary?.latest_newbuild_period || "最新季"}）
                  </th>
                  <th className="py-3 px-4 text-right">
                    低度使用空屋（{supplyData?.summary?.latest_vacancy_period || "最新半年"}）
                  </th>
                  <th className="py-3 px-4 text-right">空屋率</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECEAE2]">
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
                          isSelectedRow ? "bg-[#E6F1F3]" : "hover:bg-[#F6F5F1]"
                        }`}
                      >
                        <td className="py-3 px-4 font-semibold text-[#141923] whitespace-nowrap">
                          {row.area_name}
                          {isSelectedRow && (
                            <span className="ml-2 rounded bg-[#0F4C5C] px-2 py-0.5 text-xs font-semibold text-white">
                              檢視中
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right font-bold text-[#0F4C5C] tabular-nums whitespace-nowrap">
                          {row.unsold_count.toLocaleString()} 宅
                        </td>
                        <td className="py-3 px-4 text-right font-semibold text-[#3F4959] tabular-nums whitespace-nowrap">
                          {row.vacant_count.toLocaleString()} 宅
                        </td>
                        <td className="py-3 px-4 text-right tabular-nums whitespace-nowrap">
                          <span
                            className={`inline-block rounded px-2 py-0.5 text-xs font-bold ${
                              row.vacant_rate >= 14
                                ? "bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA]"
                                : row.vacant_rate >= 10
                                ? "bg-[#FEF7E6] text-[#78350F] border border-[#E7D3A3]"
                                : "bg-[#ECFDF5] text-[#14532D] border border-[#BBF7D0]"
                            }`}
                          >
                            {row.vacant_rate}%
                          </span>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan="4" className="py-10 text-center text-sm text-[#596374]">
                      {isSupplyLoading ? "載入中..." : "暫無排行資料"}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* ========================================== */}
      {/* 區塊三：交屋後 3～5 年成屋轉手與讓利觀察 */}
      {/* ========================================== */}
      <section aria-label="交屋後 3 至 5 年轉手與讓利觀察" className="flex flex-col gap-5 pt-4 border-t border-[#DEDBD2] min-w-0">
        <div className="flex items-center gap-2">
          <ArrowTrendingDownIcon className="h-5 w-5 text-[#92400E]" />
          <h2 className="text-lg font-bold text-[#141923]">
            交屋後 3～5 年（寬限期常見屆滿）成屋轉手與讓利觀察（{cityScopeLabel}）
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 rounded-xl border border-[#DEDBD2] bg-white divide-y sm:divide-y-0 sm:divide-x divide-[#ECEAE2]">
          <div className="p-4 sm:p-5">
            <p className="text-xs font-semibold text-[#596374]">近 4 季屋齡 3～5 年轉手量</p>
            <p className="mt-1.5 text-2xl font-bold text-[#0F4C5C] tabular-nums">
              {isLoading ? "—" : `${(pressureData?.summary?.recent_4q_count || 0).toLocaleString()} 筆`}
            </p>
            <p className="mt-1 text-xs text-[#596374] tabular-nums">
              佔同期成屋交易 {pressureData?.summary?.recent_4q_share_pct ?? 0}%
            </p>
          </div>

          <div className="p-4 sm:p-5">
            <p className="text-xs font-semibold text-[#596374]">
              最新季轉手量變動（{pressureData?.summary?.latest_quarter || "—"}）
            </p>
            <p
              className={`mt-1.5 text-2xl font-bold tabular-nums ${
                (pressureData?.summary?.qoq_change_pct || 0) >= 0 ? "text-[#92400E]" : "text-[#166534]"
              }`}
            >
              {isLoading
                ? "—"
                : `${(pressureData?.summary?.qoq_change_pct || 0) >= 0 ? "+" : ""}${pressureData?.summary?.qoq_change_pct ?? 0}%`}
            </p>
            <p className="mt-1 text-xs text-[#596374]">與前一季相比之量能變化</p>
          </div>

          <div className="p-4 sm:p-5">
            <p className="text-xs font-semibold text-[#596374]">熱區低價讓利比率（&lt;均價 85%）</p>
            <p className="mt-1.5 text-2xl font-bold text-[#991B1B] tabular-nums">
              {isLoading ? "—" : `${pressureData?.summary?.avg_discount_ratio_pct ?? 0}%`}
            </p>
            <p className="mt-1 text-xs text-[#596374]">折價幅度超過 15% 之交易佔比</p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 min-w-0">
          <div className="lg:col-span-6 min-w-0 rounded-xl border border-[#DEDBD2] bg-white p-4 sm:p-5">
            <h3 className="text-[15px] font-bold text-[#141923]">
              屋齡 3～5 年新成屋季轉手量與市佔趨勢（民國 111 年迄今）
            </h3>
            <p className="mt-0.5 text-xs text-[#596374] mb-3">
              若比率明顯走升，常反映大量交屋區進入寬限期屆滿或獲利了結期
            </p>
            <div className="h-[280px] sm:h-[330px]">
              {pressureData?.quarterly_trend?.length > 0 ? (
                <ReactECharts option={getPressureTrendOption()} style={{ height: "100%", width: "100%" }} notMerge={true} />
              ) : (
                <div className="flex h-full items-center justify-center rounded-lg bg-[#F6F5F1] text-sm text-[#596374]">
                  {isLoading ? "資料載入中..." : "暫無趨勢資料"}
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-6 min-w-0 rounded-xl border border-[#DEDBD2] bg-white overflow-hidden">
            <div className="border-b border-[#ECEAE2] bg-[#F6F5F1]/70 px-5 py-3.5">
              <h3 className="text-[15px] font-bold text-[#141923]">
                近 4 季 3～5 年新屋轉手與讓利熱區排行（Top 12 行政區）
              </h3>
              <p className="mt-0.5 text-xs text-[#596374]">
                同時觀察轉手量體與「低於同區同屋齡均價 85%」之折價件數比率
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-left text-sm">
                <thead>
                  <tr className="border-b border-[#DEDBD2] bg-[#EFEDE7]/60 text-xs font-bold text-[#3F4959]">
                    <th className="py-3 px-4">行政區</th>
                    <th className="py-3 px-3 text-right">近 4 季轉手</th>
                    <th className="py-3 px-3 text-right">區均價</th>
                    <th className="py-3 px-3 text-right">折價件數</th>
                    <th className="py-3 px-4 text-right">讓利佔比</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECEAE2]">
                  {(pressureData?.hotspot_districts || []).length > 0 ? (
                    pressureData.hotspot_districts.map((row, idx) => (
                      <tr key={`${row.city}-${row.township}-${idx}`} className="hover:bg-[#F6F5F1]">
                        <td className="py-2.5 px-4 font-semibold text-[#141923] whitespace-nowrap">
                          {row.city}{row.township}
                        </td>
                        <td className="py-2.5 px-3 text-right font-bold text-[#0F4C5C] tabular-nums whitespace-nowrap">
                          {row.volume_4q.toLocaleString()} 筆
                        </td>
                        <td className="py-2.5 px-3 text-right text-[#3F4959] tabular-nums whitespace-nowrap">
                          {row.avg_price} 萬/坪
                        </td>
                        <td className="py-2.5 px-3 text-right text-[#475162] tabular-nums whitespace-nowrap">
                          {row.discount_count} 筆
                        </td>
                        <td className="py-2.5 px-4 text-right tabular-nums whitespace-nowrap">
                          <span
                            className={`inline-block rounded px-2 py-0.5 text-xs font-bold ${
                              row.discount_ratio_pct >= 20
                                ? "bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA]"
                                : row.discount_ratio_pct >= 12
                                ? "bg-[#FEF7E6] text-[#78350F] border border-[#E7D3A3]"
                                : "bg-[#ECFDF5] text-[#14532D] border border-[#BBF7D0]"
                            }`}
                          >
                            {row.discount_ratio_pct}%
                          </span>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="5" className="py-10 text-center text-sm text-[#596374]">
                        {isLoading ? "載入中..." : "暫無符合條件的熱區資料"}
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
