import React, { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import {
  MagnifyingGlassIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ArrowsUpDownIcon,
  ArrowTrendingUpIcon,
  CalculatorIcon,
  ArrowTopRightOnSquareIcon,
} from "@heroicons/react/24/outline";
// 待需要顯示廣告時再取消註解啟用：
// import { AdPopupModal, AdBanner } from "@/widgets/layout";
import axios from "axios";
import ReactECharts from "echarts-for-react";
import * as echarts from "echarts";

const API_BASE_URL = import.meta.env.VITE_API_URL || "";
const api = axios.create({
  baseURL: API_BASE_URL,
});

const CITY_MAP_SLUGS = {
  基隆市: "keelung",
  台北市: "taipei",
  新北市: "new_taipei",
  桃園市: "taoyuan",
  新竹市: "hsinchu_city",
  新竹縣: "hsinchu_county",
  苗栗縣: "miaoli",
  台中市: "taichung",
  彰化縣: "changhua",
  南投縣: "nantou",
  雲林縣: "yunlin",
  嘉義市: "chiayi_city",
  嘉義縣: "chiayi_county",
  台南市: "tainan",
  高雄市: "kaohsiung",
  屏東縣: "pingtung",
  宜蘭縣: "yilan",
  花蓮縣: "hualien",
  台東縣: "taitung",
  澎湖縣: "penghu",
  金門縣: "kinmen",
  連江縣: "lienchiang",
};

const getDefaultDateRange = () => {
  const now = new Date();
  const currentQuarterEndMonth = Math.ceil((now.getMonth() + 1) / 3) * 3;
  const max = `${now.getFullYear()}-${String(currentQuarterEndMonth).padStart(2, "0")}`;
  return { min: "2022-01", max };
};

const buildFilterParams = (filters) => {
  const params = new URLSearchParams();
  if (filters.city) params.append("city", filters.city);
  if (filters.district && filters.district !== "all") params.append("district", filters.district);
  if (filters.ageRange?.min) params.append("min_age", filters.ageRange.min);
  if (filters.ageRange?.max) params.append("max_age", filters.ageRange.max);
  if (filters.dateRange?.min) params.append("min_date", filters.dateRange.min);
  if (filters.dateRange?.max) params.append("max_date", filters.dateRange.max);
  if (filters.types?.length > 0) {
    filters.types.forEach((type) => params.append("building_types", type));
  }
  return params;
};

const INPUT_CLASS =
  "w-full h-10 rounded-lg border border-[#DEDBD2] bg-white px-3 text-sm text-[#141923] placeholder:text-[#596374] focus:border-[#0F4C5C] focus:outline-none transition-colors";
const SELECT_CLASS =
  "w-full h-10 rounded-lg border border-[#DEDBD2] bg-white px-3 text-sm font-medium text-[#141923] focus:border-[#0F4C5C] focus:outline-none cursor-pointer transition-colors";
const LABEL_CLASS = "block text-xs font-semibold text-[#3F4959] mb-1.5";

export function Home() {
  // ==========================================
  // 1. 篩選器表單狀態 vs. 實際查詢狀態 (activeFilters)
  // ==========================================
  const [cities] = useState([
    "基隆市", "臺北市", "新北市", "桃園市", "新竹市", "新竹縣", "苗栗縣", "臺中市",
    "彰化縣", "南投縣", "雲林縣", "嘉義市", "嘉義縣", "臺南市", "高雄市", "屏東縣",
    "宜蘭縣", "花蓮縣", "臺東縣", "澎湖縣", "金門縣", "連江縣",
  ]);
  const [defaultDateRange] = useState(getDefaultDateRange);

  const [selectedCity, setSelectedCity] = useState("臺南市");
  const [districts, setDistricts] = useState([]);
  const [selectedDistrict, setSelectedDistrict] = useState("all");
  const [selectedTypes, setSelectedTypes] = useState([]);
  const [ageRange, setAgeRange] = useState({ min: "", max: "" });
  const [dateRange, setDateRange] = useState(() => ({ ...defaultDateRange }));

  const [activeFilters, setActiveFilters] = useState(() => ({
    city: "臺南市",
    district: "all",
    types: [],
    ageRange: { min: "", max: "" },
    dateRange: { ...defaultDateRange },
  }));
  const [isSearching, setIsSearching] = useState(false);

  const loadedMapsRef = useRef({});
  const [mapLoadError, setMapLoadError] = useState("");
  const [mapRetryKey, setMapRetryKey] = useState(0);
  const [isMobileViewport, setIsMobileViewport] = useState(
    () => typeof window !== "undefined" && window.innerWidth < 640
  );

  // ==========================================
  // 2. 數據狀態（實登統計、趨勢、供給快訊、成交明細）
  // ==========================================
  const [stats, setStats] = useState({
    total_count: 0,
    avg_price: 0,
    avg_pings: 0,
    total_amount_yi: 0,
    avg_age: 0,
  });
  const [supplySummary, setSupplySummary] = useState(null);
  const [isSupplyLoading, setIsSupplyLoading] = useState(false);

  const [trendData, setTrendData] = useState([]);
  const [showForecast, setShowForecast] = useState(true);
  const [forecastData, setForecastData] = useState(null);
  const [isForecastLoading, setIsForecastLoading] = useState(false);
  const [detailList, setDetailList] = useState([]);

  const [searchTerm, setSearchTerm] = useState("");
  const [sortConfig, setSortConfig] = useState({ key: null, direction: "desc" });
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 15;

  const [viewMode, setViewMode] = useState("chart"); // 'chart' | 'map'
  const [mapMode, setMapMode] = useState("price");   // 'price' | 'volume'
  const [mapData, setMapData] = useState([]);
  const [isMapLoaded, setIsMapLoaded] = useState(false);
  const [currentMapName, setCurrentMapName] = useState("");

  // ==========================================
  // 3. 房貸試算連動狀態（獨立於查詢條件，預設收合）
  // ==========================================
  const [showMortgageCalc, setShowMortgageCalc] = useState(false);
  const [mortgageInput, setMortgageInput] = useState({
    unitPrice: 0,
    pings: 30,
    parkingPrice: 200,
    downPayment: 0,
  });
  const [loanConfig, setLoanConfig] = useState({
    years: 30,
    rate: 2.2,
  });

  const handleCityChange = (newCity) => {
    setSelectedCity(newCity);
    setSelectedDistrict("all");
    setDistricts([]);
  };

  const handleSearchSubmit = (e) => {
    if (e) e.preventDefault();
    setCurrentPage(1);
    setActiveFilters({
      city: selectedCity,
      district: selectedDistrict,
      types: [...selectedTypes],
      ageRange: { ...ageRange },
      dateRange: { ...dateRange },
    });
  };

  const hasPendingFilterChanges =
    selectedCity !== activeFilters.city ||
    selectedDistrict !== activeFilters.district ||
    ageRange.min !== activeFilters.ageRange.min ||
    ageRange.max !== activeFilters.ageRange.max ||
    dateRange.min !== activeFilters.dateRange.min ||
    dateRange.max !== activeFilters.dateRange.max ||
    selectedTypes.length !== activeFilters.types.length ||
    selectedTypes.some((type) => !activeFilters.types.includes(type));

  const estimatedTotalPriceWan = mortgageInput.unitPrice * mortgageInput.pings + mortgageInput.parkingPrice;
  const minDownPaymentWan = Number((estimatedTotalPriceWan * 0.2).toFixed(1));
  const effectiveDownPaymentWan = Math.max(mortgageInput.downPayment, minDownPaymentWan);
  const loanAmountWan = estimatedTotalPriceWan - effectiveDownPaymentWan;
  const loanPct = estimatedTotalPriceWan > 0 ? (loanAmountWan / estimatedTotalPriceWan) * 100 : 0;

  const monthlyPayment = (() => {
    const principal = loanAmountWan * 10000;
    const monthlyRate = loanConfig.rate / 100 / 12;
    const months = loanConfig.years * 12;
    if (principal <= 0) return 0;
    if (monthlyRate === 0) return Math.round(principal / months);
    const payment =
      (principal * monthlyRate * Math.pow(1 + monthlyRate, months)) /
      (Math.pow(1 + monthlyRate, months) - 1);
    return Math.round(payment);
  })();

  // ==========================================
  // 4. 初始化與副作用
  // ==========================================
  useEffect(() => {
    const handleResize = () => setIsMobileViewport(window.innerWidth < 640);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // 按需載入單一縣市簡化地圖圖資（4~14 KB gzip）
  useEffect(() => {
    if (viewMode !== "map" || !activeFilters.city) return;

    const stdCity = activeFilters.city.replace(/臺/g, "台").trim();
    const cachedMapName = loadedMapsRef.current[stdCity];
    if (cachedMapName) {
      setCurrentMapName(cachedMapName);
      setMapLoadError("");
      setIsMapLoaded(true);
      return;
    }

    const slug = CITY_MAP_SLUGS[stdCity];
    if (!slug) {
      setIsMapLoaded(false);
      setMapLoadError(`暫無「${activeFilters.city}」地圖圖資`);
      return;
    }

    let isCancelled = false;
    setIsMapLoaded(false);
    setMapLoadError("");

    fetch(`/data/maps/${slug}.json`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((cityGeoJson) => {
        if (isCancelled) return;
        const mapName = `map_${slug}`;
        echarts.registerMap(mapName, cityGeoJson);
        loadedMapsRef.current[stdCity] = mapName;
        setCurrentMapName(mapName);
        setIsMapLoaded(true);
      })
      .catch((err) => {
        if (isCancelled) return;
        console.error("縣市 GeoJSON 載入失敗:", err);
        setIsMapLoaded(false);
        setMapLoadError("地圖圖資載入失敗，請確認網路連線後點擊重試。");
      });

    return () => {
      isCancelled = true;
    };
  }, [viewMode, activeFilters.city, mapRetryKey]);

  // 熱力圖數據
  useEffect(() => {
    if (viewMode !== "map" || !activeFilters.city) return;
    let isCancelled = false;
    const params = buildFilterParams(activeFilters);
    params.append("mode", mapMode);

    api
      .get("/api/map-data", { params })
      .then((res) => {
        if (isCancelled) return;
        setMapData(res.data.map((item) => ({ ...item, name: item.name.replace(/臺/g, "台") })));
      })
      .catch((err) => console.error("地圖 API 失敗:", err));

    return () => {
      isCancelled = true;
    };
  }, [activeFilters, mapMode, viewMode]);

  // 縣市變更時即時更新行政區選單
  useEffect(() => {
    let isCancelled = false;
    if (selectedCity) {
      api
        .get("/api/districts", { params: { city: selectedCity } })
        .then((res) => {
          if (isCancelled) return;
          setDistricts(res.data);
          setSelectedDistrict("all");
        })
        .catch((err) => console.error("抓取行政區失敗", err));
    }
    return () => {
      isCancelled = true;
    };
  }, [selectedCity]);

  // 核心統計、明細與官方供給快訊查詢
  useEffect(() => {
    let isCancelled = false;
    const params = buildFilterParams(activeFilters);

    setIsSearching(true);
    setIsSupplyLoading(true);

    const statsRequest = api
      .get("/api/stats", { params })
      .then((res) => {
        if (!isCancelled) setStats(res.data);
      })
      .catch((err) => console.error("獲取統計資料失敗:", err));

    const transactionsRequest = api
      .get("/api/transactions", { params })
      .then((res) => {
        if (!isCancelled) {
          setDetailList(res.data);
          setCurrentPage(1);
        }
      })
      .catch((err) => console.error("獲取交易明細失敗:", err));

    const supplyRequest = api
      .get("/api/supply/summary", {
        params: {
          city: activeFilters.city,
          district: activeFilters.district,
          max_date: activeFilters.dateRange?.max || undefined,
        },
      })
      .then((res) => {
        if (!isCancelled) setSupplySummary(res.data);
      })
      .catch((err) => {
        console.error("獲取待售新成屋與空屋快訊失敗:", err);
        if (!isCancelled) setSupplySummary(null);
      })
      .finally(() => {
        if (!isCancelled) setIsSupplyLoading(false);
      });

    Promise.allSettled([statsRequest, transactionsRequest, supplyRequest]).finally(() => {
      if (!isCancelled) setIsSearching(false);
    });

    return () => {
      isCancelled = true;
    };
  }, [activeFilters]);

  // 走勢圖資料
  useEffect(() => {
    if (viewMode !== "chart") return;
    let isCancelled = false;
    const params = buildFilterParams(activeFilters);

    api
      .get("/api/trends", { params })
      .then((res) => {
        if (!isCancelled) setTrendData(res.data);
      })
      .catch((err) => console.error("獲取趨勢資料失敗:", err));

    return () => {
      isCancelled = true;
    };
  }, [activeFilters, viewMode]);

  // 未來 4 季趨勢預測
  useEffect(() => {
    if (viewMode !== "chart" || !showForecast || !activeFilters.city) return;
    let isCancelled = false;
    const params = new URLSearchParams();
    params.append("city", activeFilters.city);
    if (activeFilters.district && activeFilters.district !== "all") {
      params.append("district", activeFilters.district);
    }
    if (activeFilters.ageRange?.min) params.append("min_age", activeFilters.ageRange.min);
    if (activeFilters.ageRange?.max) params.append("max_age", activeFilters.ageRange.max);
    if (activeFilters.dateRange?.max) params.append("max_date", activeFilters.dateRange.max);
    if (activeFilters.types?.length > 0) {
      activeFilters.types.forEach((type) => params.append("building_types", type));
    }

    setIsForecastLoading(true);
    api
      .get("/api/ml/forecast", { params })
      .then((res) => {
        if (!isCancelled) setForecastData(res.data);
      })
      .catch((err) => {
        console.error("獲取趨勢預測失敗:", err);
        if (!isCancelled) setForecastData(null);
      })
      .finally(() => {
        if (!isCancelled) setIsForecastLoading(false);
      });

    return () => {
      isCancelled = true;
    };
  }, [activeFilters, viewMode, showForecast]);

  useEffect(() => {
    if (stats.avg_price > 0) {
      const newTotal = stats.avg_price * mortgageInput.pings + mortgageInput.parkingPrice;
      setMortgageInput((prev) => ({
        ...prev,
        unitPrice: stats.avg_price,
        downPayment: Number((newTotal * 0.2).toFixed(1)),
      }));
    }
  }, [stats.avg_price]);

  useEffect(() => {
    if (mortgageInput.downPayment < minDownPaymentWan) {
      setMortgageInput((prev) => ({ ...prev, downPayment: minDownPaymentWan }));
    }
  }, [minDownPaymentWan]);

  const handleTypeChange = (type, checked) => {
    if (checked) {
      setSelectedTypes([...selectedTypes, type]);
    } else {
      setSelectedTypes(selectedTypes.filter((t) => t !== type));
    }
  };

  // ==========================================
  // 5. 列表搜尋、排序、分頁
  // ==========================================
  const filteredData = detailList.filter((item) =>
    item.address ? item.address.toLowerCase().includes(searchTerm.toLowerCase()) : true
  );

  const handleSort = (key) => {
    let direction = "desc";
    if (sortConfig.key === key && sortConfig.direction === "desc") {
      direction = "asc";
    }
    setSortConfig({ key, direction });
  };

  const sortedData = [...filteredData].sort((a, b) => {
    if (!sortConfig.key) return 0;
    const aVal = a[sortConfig.key] || 0;
    const bVal = b[sortConfig.key] || 0;
    return sortConfig.direction === "asc" ? aVal - bVal : bVal - aVal;
  });

  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentItems = sortedData.slice(indexOfFirstItem, indexOfLastItem);
  const totalPages = Math.ceil(sortedData.length / itemsPerPage);

  // ==========================================
  // 6. ECharts 配置（深港青 × 磚紅 × 暖赭，零 AI 紫藍漸層）
  // ==========================================
  const getTrendOption = () => {
    const districtName = activeFilters.district === "all" ? "全區" : activeFilters.district;
    const cityName = activeFilters.city;

    const histLabels = trendData.map((d) => `${d.year}-Q${d.season}`);
    const lastHistLabel = histLabels[histLabels.length - 1];
    const lastActualPrice = trendData.length > 0 ? Number(trendData[trendData.length - 1].district_avg) : null;

    const hasValidForecast =
      showForecast &&
      forecastData?.available &&
      Array.isArray(forecastData.forecast) &&
      forecastData.forecast.length > 0 &&
      trendData.length > 0 &&
      forecastData.last_actual_quarter === lastHistLabel;

    const forecastPoints = hasValidForecast ? forecastData.forecast : [];
    const forecastLabels = forecastPoints.map((p) => p.label);
    const allLabels = [...histLabels, ...forecastLabels];
    const forecastPad = Array(forecastPoints.length).fill(null);
    const forecastByLabel = Object.fromEntries(forecastPoints.map((p) => [p.label, p]));

    const legendData = [`${districtName}單價`, `${cityName}單價`];
    if (hasValidForecast) legendData.push("模型預測單價");
    legendData.push(`${districtName}交易量`);

    const formatCompactVolume = (val) => {
      if (val >= 10000) {
        const wan = val / 10000;
        return `${Number.isInteger(wan) ? wan : wan.toFixed(1)}萬`;
      }
      if (val >= 1000) {
        const k = val / 1000;
        return `${Number.isInteger(k) ? k : k.toFixed(1)}k`;
      }
      return `${val}`;
    };

    const series = [
      {
        name: `${districtName}單價`,
        type: "line",
        xAxisIndex: 0,
        yAxisIndex: 0,
        smooth: true,
        symbolSize: 5,
        data: [...trendData.map((d) => d.district_avg), ...forecastPad],
        itemStyle: { color: "#0F4C5C" },
        lineStyle: { width: 2.8, color: "#0F4C5C" },
        z: 4,
      },
      {
        name: `${cityName}單價`,
        type: "line",
        xAxisIndex: 0,
        yAxisIndex: 0,
        smooth: true,
        symbolSize: 4,
        data: [...trendData.map((d) => d.city_avg), ...forecastPad],
        itemStyle: { color: "#B93829" },
        lineStyle: { width: 2, type: "dashed", color: "#B93829" },
        z: 3,
      },
      {
        name: `${districtName}交易量`,
        type: "bar",
        xAxisIndex: 1,
        yAxisIndex: 1,
        barMaxWidth: 22,
        data: [...trendData.map((d) => d.district_volume), ...forecastPad],
        itemStyle: { color: "rgba(15, 76, 92, 0.30)", borderRadius: [3, 3, 0, 0] },
        z: 1,
      },
    ];

    if (hasValidForecast) {
      const prefixNulls = Array(Math.max(0, histLabels.length - 1)).fill(null);
      const bandBaseData = [
        ...prefixNulls,
        lastActualPrice,
        ...forecastPoints.map((p) => p.lower_bound),
      ];
      const bandSpanData = [
        ...prefixNulls,
        0,
        ...forecastPoints.map((p) => Number((p.upper_bound - p.lower_bound).toFixed(2))),
      ];
      const forecastLineData = [
        ...prefixNulls,
        lastActualPrice,
        ...forecastPoints.map((p) => p.predicted_price),
      ];

      series.push(
        {
          name: "__band_base",
          type: "line",
          xAxisIndex: 0,
          yAxisIndex: 0,
          stack: "forecast_band",
          smooth: true,
          symbol: "none",
          silent: true,
          lineStyle: { opacity: 0 },
          data: bandBaseData,
        },
        {
          name: "__band_span",
          type: "line",
          xAxisIndex: 0,
          yAxisIndex: 0,
          stack: "forecast_band",
          smooth: true,
          symbol: "none",
          silent: true,
          lineStyle: { opacity: 0 },
          areaStyle: { color: "rgba(180, 118, 22, 0.16)" },
          data: bandSpanData,
        },
        {
          name: "模型預測單價",
          type: "line",
          xAxisIndex: 0,
          yAxisIndex: 0,
          smooth: true,
          symbol: "diamond",
          symbolSize: 6,
          data: forecastLineData,
          itemStyle: { color: "#9A5B13" },
          lineStyle: { width: 2.5, type: "dashed", color: "#9A5B13" },
          z: 5,
        }
      );
    }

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
          const axisLabel = params[0].axisValue;
          const isForecastQuarter = Boolean(forecastByLabel[axisLabel]);
          let res = `<div style="font-weight:700;margin-bottom:4px;border-bottom:1px solid #ECEAE2;padding-bottom:4px;">${axisLabel}${
            isForecastQuarter ? ' <span style="color:#9A5B13;">(模型預測)</span>' : ""
          }</div>`;
          const seen = new Set();
          params.forEach((p) => {
            if (!p.seriesName || p.seriesName.startsWith("__band_") || p.value == null) return;
            if (seen.has(p.seriesName)) return;
            seen.add(p.seriesName);
            if (!isForecastQuarter && p.seriesName === "模型預測單價") return;
            const unit = p.seriesType === "bar" ? "筆" : "萬/坪";
            const displayVal = p.seriesType === "bar" ? Number(p.value).toLocaleString() : p.value;
            res += `${p.marker} ${p.seriesName}：<span style="font-weight:700;">${displayVal} ${unit}</span><br/>`;
          });
          if (isForecastQuarter) {
            const fp = forecastByLabel[axisLabel];
            res += `<div style="margin-top:4px;color:#78350F;font-size:12px;">80% 預測區間：<b>${fp.lower_bound} ～ ${fp.upper_bound} 萬/坪</b></div>`;
          }
          return res;
        },
      },
      legend: {
        type: "scroll",
        data: legendData,
        bottom: 0,
        itemGap: isMobileViewport ? 10 : 16,
        textStyle: { fontSize: 12, color: "#3F4959" },
      },
      grid: [
        { left: isMobileViewport ? 44 : 56, right: isMobileViewport ? 12 : 20, top: 32, height: isMobileViewport ? "50%" : "54%" },
        { left: isMobileViewport ? 44 : 56, right: isMobileViewport ? 12 : 20, top: isMobileViewport ? "69%" : "71%", height: "17%" },
      ],
      xAxis: [
        {
          type: "category",
          gridIndex: 0,
          data: allLabels,
          axisLine: { lineStyle: { color: "#DEDBD2" } },
          axisTick: { show: false },
          axisLabel: { show: false },
        },
        {
          type: "category",
          gridIndex: 1,
          data: allLabels,
          axisLine: { lineStyle: { color: "#DEDBD2" } },
          axisLabel: { color: "#475162", fontSize: 11 },
          axisPointer: { type: "shadow" },
        },
      ],
      yAxis: [
        {
          type: "value",
          gridIndex: 0,
          name: "單價 (萬/坪)",
          nameTextStyle: { color: "#475162", fontSize: 11, padding: [0, 0, 4, 0] },
          axisLabel: { color: "#475162", fontSize: 11 },
          splitLine: { lineStyle: { color: "#ECEAE2" } },
        },
        {
          type: "value",
          gridIndex: 1,
          name: "成交量 (筆)",
          nameTextStyle: { color: "#596374", fontSize: 11, padding: [0, 0, 2, 0] },
          splitNumber: 2,
          axisLabel: { color: "#596374", fontSize: 11, formatter: formatCompactVolume },
          splitLine: { lineStyle: { color: "#F3F1EB" } },
        },
      ],
      series,
    };
  };

  const getMapOption = () => {
    const isPriceMode = mapMode === "price";
    const stdCity = (activeFilters.city || "").replace(/臺/g, "台").trim();
    return {
      tooltip: {
        trigger: "item",
        confine: true,
        backgroundColor: "#FFFFFF",
        borderColor: "#DEDBD2",
        borderWidth: 1,
        textStyle: { color: "#141923", fontSize: 12 },
        formatter: (params) => {
          if (!params.data) return `<div><b>${params.name}</b><br/>無成交資料</div>`;
          return `
          <div>
            <div style="font-weight:700;font-size:14px;">${params.name}</div>
            <div style="margin-top:6px;">${isPriceMode ? "價格強度" : "成交熱度"}：<b>${params.value}%</b></div>
            <div style="margin-top:4px;">成交筆數：<b>${params.data.actual_count}</b> 筆</div>
          </div>`;
        },
      },
      visualMap: {
        min: mapMode === "price" ? 70 : 50,
        max: mapMode === "price" ? 130 : 200,
        orient: isMobileViewport ? "horizontal" : "vertical",
        left: isMobileViewport ? "center" : "left",
        bottom: isMobileViewport ? 6 : 20,
        itemWidth: isMobileViewport ? 12 : 16,
        itemHeight: isMobileViewport ? 100 : 130,
        calculable: !isMobileViewport,
        text: ["較高", "較低"],
        textStyle: { color: "#3F4959", fontSize: 12 },
        inRange: { color: ["#1D4ED8", "#60A5FA", "#DBEAFE", "#F8FAFC", "#FECACA", "#F87171", "#B91C1C"] },
      },
      series: [
        {
          type: "map",
          map: currentMapName,
          roam: true,
          zoom: isMobileViewport ? 1.05 : 1.15,
          layoutCenter: isMobileViewport ? ["50%", "44%"] : ["52%", "50%"],
          layoutSize: isMobileViewport ? "92%" : "95%",
          nameProperty: "full_identity",
          label: {
            show: true,
            fontSize: isMobileViewport ? 9 : 11,
            color: "#141923",
            formatter: (params) => (params.name || "").replace(stdCity, ""),
          },
          itemStyle: { borderColor: "#94A3B8", borderWidth: 0.8, areaColor: "#EFEDE7" },
          emphasis: { label: { color: "#141923", fontWeight: "bold" }, itemStyle: { borderColor: "#141923", borderWidth: 2 } },
          data: mapData,
        },
      ],
    };
  };

  const activeScopeTitle = `${activeFilters.city}${activeFilters.district === "all" ? "" : activeFilters.district}`;
  const activeTypeSummary = activeFilters.types.length > 0 ? activeFilters.types.join("、") : "全部建物型態";
  const activeAgeSummary =
    activeFilters.ageRange.min || activeFilters.ageRange.max
      ? `屋齡 ${activeFilters.ageRange.min || "0"}～${activeFilters.ageRange.max || "不限"} 年`
      : "不限屋齡";

  const nbInfo = supplySummary?.newbuild;
  const vcInfo = supplySummary?.vacancy;

  return (
    <div className="flex flex-col gap-5 sm:gap-6 min-w-0">
      {/* 頁面頂部主標列（語意清晰 h1，建立明確字階） */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-[#141923] leading-tight">
            {activeScopeTitle} 實價行情總覽
          </h1>
          <p className="mt-1 text-sm text-[#475162]">
            查詢範圍：{activeFilters.dateRange.min} ～ {activeFilters.dateRange.max} · {activeAgeSummary} · {activeTypeSummary}
          </p>
        </div>

        <Link
          to="/dashboard/risk-watch"
          className="inline-flex w-fit items-center gap-1.5 rounded-lg border border-[#DEDBD2] bg-white px-3.5 py-2 text-xs font-semibold text-[#0F4C5C] hover:border-[#0F4C5C] hover:bg-[#E6F1F3] transition-colors"
        >
          查看預售解約、新成屋與空屋完整趨勢
          <ArrowTopRightOnSquareIcon className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* 頂部三欄工作區：左篩選 | 中視覺化 | 右行情與供給摘要面板 */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 min-w-0 items-start">
        {/* === 左欄：區域與交易條件篩選 === */}
        <section
          aria-label="區域與交易條件篩選"
          className="lg:col-span-3 min-w-0 rounded-xl border border-[#DEDBD2] bg-white p-4 sm:p-5"
        >
          <h2 className="text-base font-bold text-[#141923] pb-3 border-b border-[#ECEAE2]">
            區域與條件篩選
          </h2>

          <form onSubmit={handleSearchSubmit} className="mt-4 flex flex-col gap-4">
            <div className="flex flex-col gap-3">
              <div>
                <label htmlFor="filter-city" className={LABEL_CLASS}>選擇縣市</label>
                <select
                  id="filter-city"
                  className={SELECT_CLASS}
                  value={selectedCity}
                  onChange={(e) => handleCityChange(e.target.value)}
                >
                  {cities.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="filter-district" className={LABEL_CLASS}>選擇行政區</label>
                <select
                  id="filter-district"
                  className={SELECT_CLASS}
                  value={selectedDistrict}
                  onChange={(e) => setSelectedDistrict(e.target.value)}
                >
                  <option value="all">全部行政區</option>
                  {districts.map((d) => (
                    <option key={d.trim()} value={d.trim()}>{d.trim()}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="pt-3 border-t border-[#ECEAE2]">
              <p className="text-xs font-bold text-[#3F4959] mb-2.5">屋齡與時間範圍（留空即不限）</p>
              <div className="grid grid-cols-2 gap-2.5 mb-3">
                <div>
                  <label htmlFor="filter-min-age" className={LABEL_CLASS}>最短屋齡 (年)</label>
                  <input
                    id="filter-min-age"
                    type="number"
                    min="0"
                    placeholder="不限"
                    className={INPUT_CLASS}
                    value={ageRange.min}
                    onChange={(e) => setAgeRange({ ...ageRange, min: e.target.value })}
                  />
                </div>
                <div>
                  <label htmlFor="filter-max-age" className={LABEL_CLASS}>最長屋齡 (年)</label>
                  <input
                    id="filter-max-age"
                    type="number"
                    min="0"
                    placeholder="不限"
                    className={INPUT_CLASS}
                    value={ageRange.max}
                    onChange={(e) => setAgeRange({ ...ageRange, max: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 2xl:grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="filter-min-date" className={LABEL_CLASS}>起始月份</label>
                  <input
                    id="filter-min-date"
                    type="month"
                    className={INPUT_CLASS}
                    value={dateRange.min}
                    onChange={(e) => setDateRange({ ...dateRange, min: e.target.value })}
                  />
                </div>
                <div>
                  <label htmlFor="filter-max-date" className={LABEL_CLASS}>結束月份</label>
                  <input
                    id="filter-max-date"
                    type="month"
                    className={INPUT_CLASS}
                    value={dateRange.max}
                    onChange={(e) => setDateRange({ ...dateRange, max: e.target.value })}
                  />
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-[#ECEAE2]">
              <p className="text-xs font-bold text-[#3F4959] mb-2">建物型態（都不勾即全部顯示）</p>
              <div className="grid grid-cols-2 gap-2">
                {["住宅大樓", "華廈", "公寓", "透天厝"].map((type) => {
                  const checked = selectedTypes.includes(type);
                  return (
                    <label
                      key={type}
                      className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-xs font-semibold cursor-pointer select-none transition-colors ${
                        checked
                          ? "border-[#0F4C5C] bg-[#E6F1F3] text-[#0B3B48]"
                          : "border-[#DEDBD2] bg-white text-[#3F4959] hover:bg-[#F6F5F1]"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => handleTypeChange(type, e.target.checked)}
                        className="h-4 w-4 rounded accent-[#0F4C5C]"
                      />
                      <span>{type}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="pt-1">
              <button
                type="submit"
                disabled={isSearching}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#0F4C5C] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#0B3B48] disabled:opacity-60 transition-colors"
              >
                <MagnifyingGlassIcon className="h-4 w-4" />
                {isSearching ? "查詢資料中..." : "執行查詢"}
              </button>
              {hasPendingFilterChanges && !isSearching && (
                <p className="mt-2 rounded-lg border border-[#E7D3A3] bg-[#FEF7E6] px-3 py-1.5 text-center text-xs font-semibold text-[#78350F]">
                  條件已變更，請點擊「執行查詢」更新數據
                </p>
              )}
            </div>
          </form>
        </section>

        {/* === 中欄：價量走勢圖與按需載入縣市熱力圖 === */}
        <section
          aria-label="房價走勢與熱力圖"
          className="lg:col-span-6 min-w-0 rounded-xl border border-[#DEDBD2] bg-white p-4 sm:p-6 flex flex-col h-[540px] sm:h-[640px] lg:h-[760px]"
        >
          <div className="flex flex-col sm:flex-row sm:flex-wrap justify-between items-start gap-3 pb-4 border-b border-[#ECEAE2]">
            <div className="min-w-0">
              <h2 className="text-lg font-bold text-[#141923] leading-snug">
                {viewMode === "chart"
                  ? `${activeScopeTitle} 價量走勢與趨勢預測`
                  : `${activeFilters.city} 行政區房價熱力分佈`}
              </h2>
              <p className="mt-0.5 text-xs text-[#475162]">
                {viewMode === "chart"
                  ? "上方為每季單坪均價（對照縣市大盤）與未來 4 季區間，下方為各季成交筆數"
                  : "以該縣市篩選條件下之平均單坪價（或平均件數）為 100% 基準線"}
              </p>
            </div>

            <div className="flex flex-wrap sm:flex-col items-center sm:items-end justify-between sm:justify-start gap-2 w-full sm:w-auto">
              <div className="flex rounded-lg bg-[#EFEDE7] p-1">
                <button
                  type="button"
                  onClick={() => setViewMode("chart")}
                  className={`rounded-md px-4 py-1.5 text-xs font-bold transition-colors ${
                    viewMode === "chart"
                      ? "bg-white text-[#0F4C5C] shadow-sm"
                      : "text-[#3F4959] hover:text-[#141923]"
                  }`}
                >
                  走勢圖
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("map")}
                  className={`rounded-md px-4 py-1.5 text-xs font-bold transition-colors ${
                    viewMode === "map"
                      ? "bg-white text-[#0F4C5C] shadow-sm"
                      : "text-[#3F4959] hover:text-[#141923]"
                  }`}
                >
                  熱力圖
                </button>
              </div>

              {viewMode === "chart" && (
                <button
                  type="button"
                  onClick={() => setShowForecast((prev) => !prev)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    showForecast
                      ? "border-[#E7D3A3] bg-[#FEF7E6] text-[#78350F]"
                      : "border-[#DEDBD2] bg-white text-[#475162] hover:bg-[#F6F5F1]"
                  }`}
                >
                  <ArrowTrendingUpIcon className="h-3.5 w-3.5" />
                  未來 4 季預測：{showForecast ? "開啟" : "關閉"}
                </button>
              )}

              {viewMode === "map" && (
                <div className="flex rounded-lg border border-[#DEDBD2] bg-[#F6F5F1] p-1">
                  <button
                    type="button"
                    onClick={() => setMapMode("price")}
                    className={`rounded-md px-3 py-1 text-xs font-bold transition-colors ${
                      mapMode === "price"
                        ? "bg-[#0F4C5C] text-white"
                        : "text-[#3F4959] hover:text-[#141923]"
                    }`}
                  >
                    價格強度 %
                  </button>
                  <button
                    type="button"
                    onClick={() => setMapMode("volume")}
                    className={`rounded-md px-3 py-1 text-xs font-bold transition-colors ${
                      mapMode === "volume"
                        ? "bg-[#0F4C5C] text-white"
                        : "text-[#3F4959] hover:text-[#141923]"
                    }`}
                  >
                    成交熱度 %
                  </button>
                </div>
              )}
            </div>
          </div>

          {viewMode === "chart" && showForecast && (
            <div className="-mx-4 sm:-mx-6 border-b border-[#E7D3A3] bg-[#FEF7E6] px-4 sm:px-6 py-2.5 text-xs text-[#78350F] flex flex-wrap items-center justify-between gap-2">
              {isForecastLoading ? (
                <span className="font-semibold">統計時間序列模型運算未來 4 季區間中...</span>
              ) : forecastData?.available ? (
                <>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded px-2 py-0.5 text-xs font-bold ${
                        forecastData.expected_change_pct >= 1.5
                          ? "bg-[#ECFDF5] text-[#14532D] border border-[#BBF7D0]"
                          : forecastData.expected_change_pct <= -1.5
                          ? "bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA]"
                          : "bg-[#E6F1F3] text-[#0B3B48] border border-[#BFD7DC]"
                      }`}
                    >
                      {forecastData.trend_direction}
                    </span>
                    <span className="tabular-nums">
                      推估至 <strong>{forecastData.forecast[forecastData.forecast.length - 1]?.label}</strong>：
                      <strong className="ml-1 text-[#141923]">
                        {forecastData.final_predicted_price} 萬/坪
                      </strong>
                      （{forecastData.expected_change_pct >= 0 ? "+" : ""}
                      {forecastData.expected_change_pct}%，僅供趨勢參考）
                    </span>
                  </div>
                  <span className="text-xs font-medium text-[#78350F] tabular-nums">
                    回測 MAPE {forecastData.backtest_mape}% · 參考近 {forecastData.training_quarters} 季
                  </span>
                </>
              ) : (
                <span>{forecastData?.reason || "歷史季度資料不足，暫無法顯示趨勢預測"}</span>
              )}
            </div>
          )}

          <div className="mt-3 flex-grow min-h-0">
            {viewMode === "chart" ? (
              trendData.length > 0 ? (
                <ReactECharts key="trend-chart" option={getTrendOption()} style={{ height: "100%", width: "100%" }} notMerge={true} />
              ) : (
                <div className="flex h-full items-center justify-center rounded-lg border border-dashed border-[#DEDBD2] bg-[#F6F5F1] p-4 text-center">
                  <p className="text-sm font-semibold text-[#596374]">暫無篩選範圍內之走勢數據，請調整左側條件後重試。</p>
                </div>
              )
            ) : isMapLoaded ? (
              <ReactECharts
                key={`${currentMapName}_${isMobileViewport ? "m" : "d"}`}
                option={getMapOption()}
                style={{ height: "100%", width: "100%" }}
                notMerge={true}
                lazyUpdate={false}
              />
            ) : mapLoadError ? (
              <div className="flex h-full flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-[#DEDBD2] bg-[#F6F5F1] p-6 text-center">
                <p className="text-sm font-bold text-[#141923]">{mapLoadError}</p>
                <button
                  type="button"
                  onClick={() => setMapRetryKey((k) => k + 1)}
                  className="rounded-lg bg-[#0F4C5C] px-4 py-2 text-xs font-bold text-white hover:bg-[#0B3B48] transition-colors"
                >
                  重新載入地圖
                </button>
              </div>
            ) : (
              <div className="flex h-full flex-col items-center justify-center rounded-lg border border-dashed border-[#DEDBD2] bg-[#F6F5F1] p-6 text-center">
                <p className="text-sm font-bold text-[#141923]">載入 {activeFilters.city} 輕量地圖圖資中...</p>
                <p className="mt-1 text-xs text-[#596374]">單縣市按需載入，大幅縮短手機等待時間</p>
              </div>
            )}
          </div>
        </section>

        {/* === 右欄：統一「行情與供給摘要面板」＋獨立收合房貸試算 === */}
        <aside aria-label="行情統計與供給快訊" className="lg:col-span-3 min-w-0 flex flex-col gap-4">
          {/* 簽名式統一摘要面板（零巢狀卡片、1px 暖石分隔線、等寬對齊數字） */}
          <div className="rounded-xl border border-[#DEDBD2] bg-white overflow-hidden">
            {/* 主指標：平均成交單價 */}
            <div className="p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-bold tracking-wide text-[#475162]">平均成交單價</h2>
                <span className="rounded bg-[#EFEDE7] px-2 py-0.5 text-xs font-semibold text-[#3F4959]">
                  {activeScopeTitle}
                </span>
              </div>
              <p className="mt-2 flex items-baseline gap-1.5 tabular-nums">
                <span className="text-3xl font-bold tracking-tight text-[#141923]">
                  {stats.avg_price?.toLocaleString() || 0}
                </span>
                <span className="text-sm font-semibold text-[#475162]">萬/坪</span>
              </p>
            </div>

            {/* 2x2 實價登錄統計格線 */}
            <div className="grid grid-cols-2 border-t border-[#ECEAE2] divide-x divide-[#ECEAE2]">
              <div className="p-3.5 border-b border-[#ECEAE2]">
                <p className="text-xs font-medium text-[#596374]">總成交件數</p>
                <p className="mt-1 text-lg font-bold text-[#141923] tabular-nums">
                  {stats.total_count?.toLocaleString() || 0} <span className="text-xs font-semibold text-[#475162]">筆</span>
                </p>
              </div>
              <div className="p-3.5 border-b border-[#ECEAE2]">
                <p className="text-xs font-medium text-[#596374]">累積成交總額</p>
                <p className="mt-1 text-lg font-bold text-[#141923] tabular-nums">
                  {Number(stats.total_amount_yi || 0).toLocaleString()} <span className="text-xs font-semibold text-[#475162]">億元</span>
                </p>
              </div>
              <div className="p-3.5">
                <p className="text-xs font-medium text-[#596374]">平均移轉面積</p>
                <p className="mt-1 text-lg font-bold text-[#141923] tabular-nums">
                  {stats.avg_pings || 0} <span className="text-xs font-semibold text-[#475162]">坪</span>
                </p>
              </div>
              <div className="p-3.5">
                <p className="text-xs font-medium text-[#596374]">平均成交屋齡</p>
                <p className="mt-1 text-lg font-bold text-[#141923] tabular-nums">
                  {stats.avg_age ? `${Number(stats.avg_age).toFixed(1)} 年` : "無資料"}
                </p>
              </div>
            </div>

            {/* NEW：官方待售新成屋量與低度使用空屋快訊（隨所選縣市／行政區與截止期同步） */}
            <div className="border-t border-[#DEDBD2] bg-[#F6F5F1]/70">
              <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-b border-[#ECEAE2]">
                <h3 className="text-xs font-bold text-[#141923]">區域新成屋與空屋快訊</h3>
                <Link
                  to="/dashboard/risk-watch#supply-section"
                  className="text-xs font-semibold text-[#0F4C5C] hover:underline"
                >
                  歷年走勢 →
                </Link>
              </div>

              <div className="divide-y divide-[#ECEAE2] bg-white">
                {/* 待售新成屋（按季） */}
                <div className="px-4 py-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#3F4959]">待售新成屋（新建餘屋）</span>
                    <span className="rounded bg-[#E6F1F3] px-2 py-0.5 text-xs font-semibold text-[#0B3B48] tabular-nums">
                      {nbInfo?.period_label || "—"}
                    </span>
                  </div>
                  {isSupplyLoading ? (
                    <p className="mt-1.5 text-xs text-[#596374]">載入官方供給資料中...</p>
                  ) : nbInfo ? (
                    <div className="mt-1.5 flex items-baseline justify-between gap-2 tabular-nums">
                      <p className="text-xl font-bold text-[#141923]">
                        {nbInfo.unsold_count.toLocaleString()}{" "}
                        <span className="text-xs font-semibold text-[#475162]">宅</span>
                      </p>
                      {nbInfo.qoq_pct !== null && (
                        <span
                          className={`text-xs font-bold ${
                            nbInfo.qoq_pct > 0 ? "text-[#991B1B]" : nbInfo.qoq_pct < 0 ? "text-[#166534]" : "text-[#475162]"
                          }`}
                        >
                          季變動 {nbInfo.qoq_pct > 0 ? `+${nbInfo.qoq_pct}%` : `${nbInfo.qoq_pct}%`}
                        </span>
                      )}
                    </div>
                  ) : (
                    <p className="mt-1 text-xs text-[#596374]">暫無該區待售新成屋紀錄</p>
                  )}
                </div>

                {/* 低度使用（空屋，按半年） */}
                <div className="px-4 py-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#3F4959]">低度使用（空屋量／率）</span>
                    <span className="rounded bg-[#FEF7E6] px-2 py-0.5 text-xs font-semibold text-[#78350F] tabular-nums">
                      {vcInfo?.period_label || "—"}
                    </span>
                  </div>
                  {isSupplyLoading ? (
                    <p className="mt-1.5 text-xs text-[#596374]">載入官方空屋資料中...</p>
                  ) : vcInfo ? (
                    <div className="mt-1.5 flex items-baseline justify-between gap-2 tabular-nums">
                      <p className="text-xl font-bold text-[#141923]">
                        {vcInfo.vacant_count.toLocaleString()}{" "}
                        <span className="text-xs font-semibold text-[#475162]">宅</span>
                      </p>
                      <span className="text-sm font-bold text-[#92400E]">
                        {vcInfo.vacant_rate != null ? `${vcInfo.vacant_rate}%` : "—"}
                        {vcInfo.rate_delta_pp !== null && (
                          <span className="ml-1 text-xs font-semibold text-[#475162]">
                            ({vcInfo.rate_delta_pp > 0 ? `+${vcInfo.rate_delta_pp}` : vcInfo.rate_delta_pp}pp)
                          </span>
                        )}
                      </span>
                    </div>
                  ) : (
                    <p className="mt-1 text-xs text-[#596374]">暫無該區空屋統計紀錄</p>
                  )}
                </div>
              </div>

              <p className="px-4 py-2 text-xs text-[#596374] border-t border-[#ECEAE2]">
                來源：內政部不動產資訊平台（新成屋按季、空屋按半年）
              </p>
            </div>
          </div>

          {/* 獨立收合房貸試算工具 */}
          <div className="rounded-xl border border-[#DEDBD2] bg-white p-4">
            <button
              type="button"
              role="switch"
              aria-checked={showMortgageCalc}
              aria-label="切換顯示房貸試算工具"
              onClick={() => setShowMortgageCalc((prev) => !prev)}
              className="w-full flex items-center justify-between gap-3 text-left cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-[#E6F1F3] text-[#0F4C5C]">
                  <CalculatorIcon className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-[#141923] leading-tight">房貸試算工具</h3>
                  <p className="mt-0.5 text-xs text-[#596374] truncate">
                    {showMortgageCalc ? "獨立試算（非查詢條件）" : "開啟開關即可試算月付金"}
                  </p>
                </div>
              </div>
              <span
                aria-hidden="true"
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-200 ${
                  showMortgageCalc ? "bg-[#0F4C5C]" : "bg-[#C9C5B9]"
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform duration-200 ${
                    showMortgageCalc ? "translate-x-6" : "translate-x-1"
                  }`}
                />
              </span>
            </button>

            {showMortgageCalc && (
              <div className="mt-4 pt-4 border-t border-[#ECEAE2] flex flex-col gap-3">
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label htmlFor="m-unit-price" className={LABEL_CLASS}>單價 (萬/坪)</label>
                    <input
                      id="m-unit-price"
                      type="number"
                      step="0.1"
                      className={INPUT_CLASS}
                      value={mortgageInput.unitPrice}
                      onChange={(e) => setMortgageInput({ ...mortgageInput, unitPrice: parseFloat(e.target.value) || 0 })}
                    />
                  </div>
                  <div>
                    <label htmlFor="m-pings" className={LABEL_CLASS}>預計坪數</label>
                    <input
                      id="m-pings"
                      type="number"
                      className={INPUT_CLASS}
                      value={mortgageInput.pings}
                      onChange={(e) => setMortgageInput({ ...mortgageInput, pings: parseFloat(e.target.value) || 0 })}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="m-parking" className={LABEL_CLASS}>車位總價 (萬)</label>
                  <input
                    id="m-parking"
                    type="number"
                    className={INPUT_CLASS}
                    value={mortgageInput.parkingPrice}
                    onChange={(e) => setMortgageInput({ ...mortgageInput, parkingPrice: parseFloat(e.target.value) || 0 })}
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="m-down" className="text-xs font-semibold text-[#3F4959]">自備款 (萬)</label>
                    {mortgageInput.downPayment <= minDownPaymentWan && (
                      <span className="text-xs font-semibold text-[#991B1B] tabular-nums">
                        最低 {Math.round(minDownPaymentWan)} 萬
                      </span>
                    )}
                  </div>
                  <input
                    id="m-down"
                    type="number"
                    className={INPUT_CLASS}
                    value={mortgageInput.downPayment}
                    onChange={(e) => setMortgageInput({ ...mortgageInput, downPayment: parseFloat(e.target.value) || 0 })}
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label htmlFor="m-ltv" className={LABEL_CLASS}>貸款成數 (%)</label>
                    <input
                      id="m-ltv"
                      type="number"
                      disabled
                      className={`${INPUT_CLASS} bg-[#F6F5F1] text-[#475162]`}
                      value={loanPct.toFixed(1)}
                    />
                  </div>
                  <div>
                    <label htmlFor="m-rate" className={LABEL_CLASS}>年利率 (%)</label>
                    <input
                      id="m-rate"
                      type="number"
                      step="0.1"
                      className={INPUT_CLASS}
                      value={loanConfig.rate}
                      onChange={(e) => setLoanConfig({ ...loanConfig, rate: parseFloat(e.target.value) || 0 })}
                    />
                  </div>
                </div>

                <div className="mt-1 rounded-lg border border-[#BFD7DC] bg-[#E6F1F3] p-4 flex flex-col gap-2.5">
                  <div className="flex items-center justify-between border-b border-[#BFD7DC] pb-2">
                    <span className="text-xs font-bold text-[#0B3B48]">預估房屋總價</span>
                    <span className="text-base font-bold text-[#0B3B48] tabular-nums">
                      {Math.round(estimatedTotalPriceWan).toLocaleString()} 萬
                    </span>
                  </div>
                  <div>
                    <p className="text-xs font-bold text-[#0B3B48]">預估每月還款（30 年本息均攤）</p>
                    <p className="mt-1 flex items-baseline gap-1 tabular-nums">
                      <span className="text-2xl font-bold text-[#0F4C5C]">
                        NT$ {monthlyPayment.toLocaleString()}
                      </span>
                      <span className="text-xs font-semibold text-[#3F4959]">元 / 月</span>
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* --- Google AdSense 廣告位（目前已註解關閉） --- */}
      {/* <AdPopupModal /> */}
      {/* <AdBanner slotName="實價登錄分析橫幅廣告位" /> */}

      {/* --- 下半部：實價登錄實際成交明細（直達查證，移除單戶估價卡讓動線更俐落） --- */}
      <section
        aria-label="最新成交紀錄明細"
        className="min-w-0 rounded-xl border border-[#DEDBD2] bg-white overflow-hidden"
      >
        <div className="flex flex-col justify-between gap-3 border-b border-[#ECEAE2] bg-[#F6F5F1]/70 px-4 py-4 sm:flex-row sm:items-center sm:px-6">
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-[#141923]">最新成交紀錄明細</h2>
            <p className="mt-0.5 text-xs text-[#475162]">
              {stats.total_count > detailList.length && detailList.length > 0
                ? `為保障瀏覽效能，明細載入最新 ${detailList.length.toLocaleString()} 筆（上方圖表與統計仍涵蓋全部 ${stats.total_count.toLocaleString()} 筆）`
                : "顯示符合左側查詢條件之所有清洗後交易紀錄"}
            </p>
            <p className="sm:hidden mt-1 text-xs font-semibold text-[#0F4C5C]">
              提示：表格支援左右滑動檢視完整欄位
            </p>
          </div>

          <div className="relative w-full sm:w-72">
            <MagnifyingGlassIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#596374]" />
            <input
              type="text"
              aria-label="搜尋路名或地址"
              placeholder="搜尋路名或地址..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
              className="h-10 w-full rounded-lg border border-[#DEDBD2] bg-white pl-9 pr-3 text-sm text-[#141923] placeholder:text-[#596374] focus:border-[#0F4C5C] focus:outline-none"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px] table-auto text-left">
            <thead>
              <tr className="border-b border-[#DEDBD2] bg-[#EFEDE7]/70 text-xs font-bold text-[#3F4959]">
                <th className="px-4 py-3.5 sm:px-5">交易日期</th>
                <th className="px-4 py-3.5 sm:px-5">地址</th>
                <th className="px-4 py-3.5 sm:px-5">建物型態</th>
                <th className="px-4 py-3.5 sm:px-5">成交屋齡</th>
                <th className="px-4 py-3.5 sm:px-5">
                  <button
                    type="button"
                    onClick={() => handleSort("total_price")}
                    className="inline-flex items-center gap-1 font-bold text-[#3F4959] hover:text-[#0F4C5C]"
                  >
                    總價 (元)
                    <ArrowsUpDownIcon className={`h-3.5 w-3.5 ${sortConfig.key === "total_price" ? "text-[#0F4C5C]" : "text-[#596374]"}`} />
                  </button>
                </th>
                <th className="px-4 py-3.5 sm:px-5">
                  <button
                    type="button"
                    onClick={() => handleSort("unit_price_per_ping")}
                    className="inline-flex items-center gap-1 font-bold text-[#3F4959] hover:text-[#0F4C5C]"
                  >
                    單價 (萬/坪)
                    <ArrowsUpDownIcon className={`h-3.5 w-3.5 ${sortConfig.key === "unit_price_per_ping" ? "text-[#0F4C5C]" : "text-[#596374]"}`} />
                  </button>
                </th>
                <th className="px-4 py-3.5 sm:px-5">坪數</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ECEAE2]">
              {currentItems.length > 0 ? (
                currentItems.map((item, index) => {
                  const isBargain =
                    item.unit_price_per_ping && stats.avg_price && item.unit_price_per_ping < stats.avg_price * 0.7;
                  return (
                    <tr
                      key={index}
                      className={`transition-colors ${isBargain ? "bg-[#FEF9EC]" : "hover:bg-[#F6F5F1]"}`}
                    >
                      <td className="px-4 py-3.5 sm:px-5 text-sm font-medium text-[#3F4959] tabular-nums whitespace-nowrap">
                        {item.transaction_western_date}
                      </td>
                      <td className="px-4 py-3.5 sm:px-5 text-sm font-semibold text-[#141923]">
                        <div className="flex items-center gap-2">
                          {isBargain && (
                            <span className="shrink-0 rounded bg-[#991B1B] px-2 py-0.5 text-xs font-bold text-white">
                              低價
                            </span>
                          )}
                          <span>{item.address}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 sm:px-5 text-sm text-[#3F4959]">{item.building_state}</td>
                      <td className="px-4 py-3.5 sm:px-5 text-sm text-[#3F4959] tabular-nums whitespace-nowrap">
                        {item.building_age_at_transaction != null ? `${item.building_age_at_transaction} 年` : "—"}
                      </td>
                      <td className="px-4 py-3.5 sm:px-5 text-sm font-bold text-[#B91C1C] tabular-nums whitespace-nowrap">
                        {item.total_price?.toLocaleString()}
                      </td>
                      <td className="px-4 py-3.5 sm:px-5 text-sm font-bold text-[#141923] tabular-nums whitespace-nowrap">
                        {item.unit_price_per_ping?.toLocaleString()}
                      </td>
                      <td className="px-4 py-3.5 sm:px-5 text-sm text-[#3F4959] tabular-nums whitespace-nowrap">
                        {item.building_pings} 坪
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan="7" className="px-6 py-14 text-center">
                    <p className="text-sm font-semibold text-[#596374]">
                      目前查無符合條件的交易明細，請試著放寬屋齡、建物型態或搜尋關鍵字。
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="flex flex-col items-center justify-between gap-3 border-t border-[#ECEAE2] bg-white px-4 py-3.5 sm:flex-row sm:px-6">
            <p className="text-xs font-medium text-[#475162] tabular-nums">
              顯示第 {indexOfFirstItem + 1} 至 {Math.min(indexOfLastItem, sortedData.length)} 筆，共 {sortedData.length.toLocaleString()} 筆
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="inline-flex items-center gap-1 rounded-lg border border-[#DEDBD2] bg-white px-3 py-1.5 text-xs font-semibold text-[#141923] hover:bg-[#F6F5F1] disabled:opacity-45"
              >
                <ChevronLeftIcon className="h-3.5 w-3.5" /> 上一頁
              </button>
              <span className="px-2 text-xs font-bold text-[#141923] tabular-nums">
                {currentPage} / {totalPages}
              </span>
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="inline-flex items-center gap-1 rounded-lg border border-[#DEDBD2] bg-white px-3 py-1.5 text-xs font-semibold text-[#141923] hover:bg-[#F6F5F1] disabled:opacity-45"
              >
                下一頁 <ChevronRightIcon className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

export default Home;
