import React, { useState, useEffect, useRef, useMemo } from "react";
import { Link } from "react-router-dom";
import {
  MagnifyingGlassIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronDownIcon,
  ArrowsUpDownIcon,
} from "@heroicons/react/24/outline";
// 待需要顯示廣告時再取消註解啟用：
// import { AdPopupModal, AdBanner } from "@/widgets/layout";
import axios from "axios";
import { EChartsBox, echarts } from "@/utils/echarts";

const API_BASE_URL = import.meta.env.VITE_API_URL || "";
const api = axios.create({ baseURL: API_BASE_URL });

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

const CITIES = [
  "基隆市", "臺北市", "新北市", "桃園市", "新竹市", "新竹縣", "苗栗縣", "臺中市",
  "彰化縣", "南投縣", "雲林縣", "嘉義市", "嘉義縣", "臺南市", "高雄市", "屏東縣",
  "宜蘭縣", "花蓮縣", "臺東縣", "澎湖縣", "金門縣", "連江縣",
];

const BUILDING_TYPES = ["住宅大樓", "華廈", "公寓", "透天厝"];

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

const FIELD_CLASS =
  "w-full h-10 border border-[#C8C4B8] bg-white px-3 text-sm text-[#16181D] placeholder:text-[#616A78] focus:border-[#0F4C5C] focus:outline-none transition-colors";
const LABEL_CLASS = "block text-xs font-semibold text-[#4A5260] mb-1.5";

export function Home() {
  // ==========================================
  // 1. 查詢表單狀態 vs. 實際套用條件
  // ==========================================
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
  const [apiError, setApiError] = useState("");
  const [retryTick, setRetryTick] = useState(0);

  const loadedMapsRef = useRef({});
  const [mapLoadError, setMapLoadError] = useState("");
  const [mapRetryKey, setMapRetryKey] = useState(0);
  const [isMobileViewport, setIsMobileViewport] = useState(
    () => typeof window !== "undefined" && window.innerWidth < 640
  );

  // ==========================================
  // 2. 數據狀態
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
  // 3. 房貸試算狀態（獨立於查詢條件，預設收合）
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
    setApiError("");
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

  const monthlyPayment = useMemo(() => {
    const principal = loanAmountWan * 10000;
    const monthlyRate = loanConfig.rate / 100 / 12;
    const months = loanConfig.years * 12;
    if (principal <= 0) return 0;
    if (monthlyRate === 0) return Math.round(principal / months);
    const payment =
      (principal * monthlyRate * Math.pow(1 + monthlyRate, months)) /
      (Math.pow(1 + monthlyRate, months) - 1);
    return Math.round(payment);
  }, [loanAmountWan, loanConfig.rate, loanConfig.years]);

  // ==========================================
  // 4. 副作用：視窗尺寸、按需地圖、資料查詢
  // ==========================================
  useEffect(() => {
    const handleResize = () => setIsMobileViewport(window.innerWidth < 640);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // 按需載入單一縣市簡化地圖圖資（4~14 KB gzip）
  useEffect(() => {
    if (viewMode !== "map" || !activeFilters.city) return undefined;

    const stdCity = activeFilters.city.replace(/臺/g, "台").trim();
    const cachedMapName = loadedMapsRef.current[stdCity];
    if (cachedMapName) {
      setCurrentMapName(cachedMapName);
      setMapLoadError("");
      setIsMapLoaded(true);
      return undefined;
    }

    const slug = CITY_MAP_SLUGS[stdCity];
    if (!slug) {
      setIsMapLoaded(false);
      setMapLoadError(`暫無「${activeFilters.city}」地圖圖資`);
      return undefined;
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
    if (viewMode !== "map" || !activeFilters.city) return undefined;
    let isCancelled = false;
    const params = buildFilterParams(activeFilters);
    params.append("mode", mapMode);

    api
      .get("/api/map-data", { params })
      .then((res) => {
        if (isCancelled) return;
        setMapData(res.data.map((item) => ({ ...item, name: item.name.replace(/臺/g, "台") })));
      })
      .catch((err) => {
        console.error("地圖 API 失敗:", err);
        if (!isCancelled) setApiError("熱力圖資料載入失敗，請稍後點擊重新載入。");
      });

    return () => {
      isCancelled = true;
    };
  }, [activeFilters, mapMode, viewMode, retryTick]);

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
        .catch((err) => console.error("抓取行政區失敗:", err));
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
    setApiError("");

    let failedCore = false;

    const statsRequest = api
      .get("/api/stats", { params })
      .then((res) => {
        if (!isCancelled) setStats(res.data);
      })
      .catch((err) => {
        console.error("獲取統計資料失敗:", err);
        failedCore = true;
      });

    const transactionsRequest = api
      .get("/api/transactions", { params })
      .then((res) => {
        if (!isCancelled) {
          setDetailList(res.data);
          setCurrentPage(1);
        }
      })
      .catch((err) => {
        console.error("獲取交易明細失敗:", err);
        failedCore = true;
      });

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
      if (!isCancelled) {
        if (failedCore) {
          setApiError("部分實價登錄資料連線逾時或失敗，請點擊右側按鈕重新載入。");
        }
        setIsSearching(false);
      }
    });

    return () => {
      isCancelled = true;
    };
  }, [activeFilters, retryTick]);

  // 走勢圖資料
  useEffect(() => {
    if (viewMode !== "chart") return undefined;
    let isCancelled = false;
    const params = buildFilterParams(activeFilters);

    api
      .get("/api/trends", { params })
      .then((res) => {
        if (!isCancelled) setTrendData(res.data);
      })
      .catch((err) => {
        console.error("獲取趨勢資料失敗:", err);
        if (!isCancelled) setApiError("走勢圖資料載入失敗，請點擊重新載入。");
      });

    return () => {
      isCancelled = true;
    };
  }, [activeFilters, viewMode, retryTick]);

  // 未來 4 季趨勢預測
  useEffect(() => {
    if (viewMode !== "chart" || !showForecast || !activeFilters.city) return undefined;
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
  }, [activeFilters, viewMode, showForecast, retryTick]);

  // 修正 P2 過期閉包：在 updater 內部讀取最新的 prev.pings 與 prev.parkingPrice
  useEffect(() => {
    if (stats.avg_price > 0) {
      setMortgageInput((prev) => {
        const newTotal = stats.avg_price * prev.pings + prev.parkingPrice;
        return {
          ...prev,
          unitPrice: stats.avg_price,
          downPayment: Number((newTotal * 0.2).toFixed(1)),
        };
      });
    }
  }, [stats.avg_price]);

  useEffect(() => {
    setMortgageInput((prev) =>
      prev.downPayment < minDownPaymentWan
        ? { ...prev, downPayment: minDownPaymentWan }
        : prev
    );
  }, [minDownPaymentWan]);

  const handleTypeChange = (type, checked) => {
    if (checked) {
      setSelectedTypes((prev) => [...prev, type]);
    } else {
      setSelectedTypes((prev) => prev.filter((t) => t !== type));
    }
  };

  // ==========================================
  // 5. 列表搜尋、排序、分頁（useMemo 避免無效重算）
  // ==========================================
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

  // ==========================================
  // 6. ECharts 配置（嚴格單一主色 #0F4C5C × 單一強調色 #B5382A × 中性墨灰）
  // ==========================================
  const trendOption = useMemo(() => {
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
    if (hasValidForecast) legendData.push("未來4季推估");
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
        lineStyle: { width: 2.6, color: "#0F4C5C" },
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
        itemStyle: { color: "#B5382A" },
        lineStyle: { width: 1.8, type: "dashed", color: "#B5382A" },
        z: 3,
      },
      {
        name: `${districtName}交易量`,
        type: "bar",
        xAxisIndex: 1,
        yAxisIndex: 1,
        barMaxWidth: 22,
        data: [...trendData.map((d) => d.district_volume), ...forecastPad],
        itemStyle: { color: "rgba(15, 76, 92, 0.28)" },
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
          areaStyle: { color: "rgba(22, 24, 29, 0.09)" },
          data: bandSpanData,
        },
        {
          name: "未來4季推估",
          type: "line",
          xAxisIndex: 0,
          yAxisIndex: 0,
          smooth: true,
          symbol: "diamond",
          symbolSize: 6,
          data: forecastLineData,
          itemStyle: { color: "#16181D" },
          lineStyle: { width: 2.2, type: "dotted", color: "#16181D" },
          z: 5,
        }
      );
    }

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
          const axisLabel = params[0].axisValue;
          const isForecastQuarter = Boolean(forecastByLabel[axisLabel]);
          let res = `<div style="font-weight:700;margin-bottom:4px;border-bottom:1px solid #E5E2D9;padding-bottom:4px;">${axisLabel}${
            isForecastQuarter ? ' <span style="color:#4A5260;">（推估區間）</span>' : ""
          }</div>`;
          const seen = new Set();
          params.forEach((p) => {
            if (!p.seriesName || p.seriesName.startsWith("__band_") || p.value == null) return;
            if (seen.has(p.seriesName)) return;
            seen.add(p.seriesName);
            if (!isForecastQuarter && p.seriesName === "未來4季推估") return;
            const unit = p.seriesType === "bar" ? "筆" : "萬/坪";
            const displayVal = p.seriesType === "bar" ? Number(p.value).toLocaleString() : p.value;
            res += `${p.marker} ${p.seriesName}：<span style="font-weight:700;">${displayVal} ${unit}</span><br/>`;
          });
          if (isForecastQuarter) {
            const fp = forecastByLabel[axisLabel];
            res += `<div style="margin-top:4px;color:#4A5260;font-size:12px;">80% 預測區間：<b>${fp.lower_bound} ～ ${fp.upper_bound} 萬/坪</b></div>`;
          }
          return res;
        },
      },
      legend: {
        type: "scroll",
        data: legendData,
        bottom: 0,
        itemGap: isMobileViewport ? 12 : 20,
        textStyle: { fontSize: 12, color: "#4A5260" },
      },
      grid: [
        { left: isMobileViewport ? 44 : 54, right: isMobileViewport ? 12 : 18, top: 32, height: isMobileViewport ? "50%" : "54%" },
        { left: isMobileViewport ? 44 : 54, right: isMobileViewport ? 12 : 18, top: isMobileViewport ? "69%" : "71%", height: "17%" },
      ],
      xAxis: [
        {
          type: "category",
          gridIndex: 0,
          data: allLabels,
          axisLine: { lineStyle: { color: "#D8D4C9" } },
          axisTick: { show: false },
          axisLabel: { show: false },
        },
        {
          type: "category",
          gridIndex: 1,
          data: allLabels,
          axisLine: { lineStyle: { color: "#D8D4C9" } },
          axisLabel: { color: "#4A5260", fontSize: 11 },
          axisPointer: { type: "shadow" },
        },
      ],
      yAxis: [
        {
          type: "value",
          gridIndex: 0,
          name: "單價 (萬/坪)",
          nameTextStyle: { color: "#4A5260", fontSize: 11, padding: [0, 0, 4, 0] },
          axisLabel: { color: "#4A5260", fontSize: 11 },
          splitLine: { lineStyle: { color: "#E5E2D9" } },
        },
        {
          type: "value",
          gridIndex: 1,
          name: "成交量 (筆)",
          nameTextStyle: { color: "#616A78", fontSize: 11, padding: [0, 0, 2, 0] },
          splitNumber: 2,
          axisLabel: { color: "#616A78", fontSize: 11, formatter: formatCompactVolume },
          splitLine: { lineStyle: { color: "#ECEAE3" } },
        },
      ],
      series,
    };
  }, [activeFilters.city, activeFilters.district, trendData, forecastData, showForecast, isMobileViewport]);

  const mapOption = useMemo(() => {
    const isPriceMode = mapMode === "price";
    const stdCity = (activeFilters.city || "").replace(/臺/g, "台").trim();
    return {
      backgroundColor: "transparent",
      tooltip: {
        trigger: "item",
        confine: true,
        backgroundColor: "#FFFFFF",
        borderColor: "#16181D",
        borderWidth: 1,
        textStyle: { color: "#16181D", fontSize: 12 },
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
        itemWidth: isMobileViewport ? 12 : 14,
        itemHeight: isMobileViewport ? 100 : 130,
        calculable: !isMobileViewport,
        text: ["較高", "較低"],
        textStyle: { color: "#4A5260", fontSize: 12 },
        // 與主色深港青 (#0F4C5C) 至強調色磚紅 (#B5382A) 一致之雙向色階，100% 基準為中性暖白
        inRange: {
          color: ["#0F4C5C", "#4E8290", "#A9C4CB", "#F6F5F1", "#E7B9B1", "#CE7468", "#B5382A"],
        },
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
            color: "#16181D",
            formatter: (params) => (params.name || "").replace(stdCity, ""),
          },
          itemStyle: { borderColor: "#7F8794", borderWidth: 0.8, areaColor: "#ECEAE3" },
          emphasis: {
            label: { color: "#16181D", fontWeight: "bold" },
            itemStyle: { borderColor: "#16181D", borderWidth: 1.8 },
          },
          data: mapData,
        },
      ],
    };
  }, [activeFilters.city, currentMapName, mapData, mapMode, isMobileViewport]);

  const activeScopeTitle = `${activeFilters.city}${activeFilters.district === "all" ? "" : activeFilters.district}`;
  const activeTypeSummary = activeFilters.types.length > 0 ? activeFilters.types.join("、") : "全部建物型態";
  const activeAgeSummary =
    activeFilters.ageRange.min || activeFilters.ageRange.max
      ? `屋齡 ${activeFilters.ageRange.min || "0"}～${activeFilters.ageRange.max || "不限"} 年`
      : "不限屋齡";

  const nbInfo = supplySummary?.newbuild;
  const vcInfo = supplySummary?.vacancy;

  return (
    <div className="flex flex-col gap-8 sm:gap-10 min-w-0">
      {/* 1. 編輯刊頭：左強字階主標題、右基線導覽連結，粗底線錨定 */}
      <header className="flex flex-col justify-between gap-4 border-b-2 border-[#16181D] pb-5 sm:flex-row sm:items-end">
        <div className="min-w-0">
          <h1 className="font-serif text-3xl sm:text-[38px] font-bold tracking-tight text-[#16181D] leading-[1.15]">
            {activeScopeTitle} 實價行情總覽
          </h1>
          <p className="mt-2 text-sm text-[#4A5260] tabular-nums">
            {activeFilters.dateRange.min} ～ {activeFilters.dateRange.max} · {activeAgeSummary} · {activeTypeSummary}
          </p>
        </div>

        <Link
          to="/dashboard/risk-watch"
          className="w-fit border-b border-[#0F4C5C] pb-0.5 text-xs font-semibold text-[#0F4C5C] hover:text-[#0A3743] transition-colors"
        >
          查看預售解約、新成屋與空屋完整趨勢 →
        </Link>
      </header>

      {/* 2. 開放式水平查詢條（無圓角卡片容器、無陰影，與下方雙欄基線對齊） */}
      <section aria-label="區域與交易條件篩選" className="border-b border-[#D8D4C9] pb-6">
        <form onSubmit={handleSearchSubmit} className="flex flex-col gap-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-2">
              <label htmlFor="filter-city" className={LABEL_CLASS}>縣市</label>
              <select
                id="filter-city"
                className={`${FIELD_CLASS} font-medium cursor-pointer`}
                value={selectedCity}
                onChange={(e) => handleCityChange(e.target.value)}
              >
                {CITIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2">
              <label htmlFor="filter-district" className={LABEL_CLASS}>行政區</label>
              <select
                id="filter-district"
                className={`${FIELD_CLASS} font-medium cursor-pointer`}
                value={selectedDistrict}
                onChange={(e) => setSelectedDistrict(e.target.value)}
              >
                <option value="all">全部行政區</option>
                {districts.map((d) => (
                  <option key={d.trim()} value={d.trim()}>{d.trim()}</option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:col-span-2 lg:col-span-2">
              <div>
                <label htmlFor="filter-min-age" className={LABEL_CLASS}>最短屋齡</label>
                <input
                  id="filter-min-age"
                  type="number"
                  min="0"
                  placeholder="不限"
                  className={FIELD_CLASS}
                  value={ageRange.min}
                  onChange={(e) => setAgeRange({ ...ageRange, min: e.target.value })}
                />
              </div>
              <div>
                <label htmlFor="filter-max-age" className={LABEL_CLASS}>最長屋齡</label>
                <input
                  id="filter-max-age"
                  type="number"
                  min="0"
                  placeholder="不限"
                  className={FIELD_CLASS}
                  value={ageRange.max}
                  onChange={(e) => setAgeRange({ ...ageRange, max: e.target.value })}
                />
              </div>
            </div>

            <div className="lg:col-span-2">
              <label htmlFor="filter-min-date" className={LABEL_CLASS}>起始月份</label>
              <input
                id="filter-min-date"
                type="month"
                className={FIELD_CLASS}
                value={dateRange.min}
                onChange={(e) => setDateRange({ ...dateRange, min: e.target.value })}
              />
            </div>

            <div className="lg:col-span-2">
              <label htmlFor="filter-max-date" className={LABEL_CLASS}>結束月份</label>
              <input
                id="filter-max-date"
                type="month"
                className={FIELD_CLASS}
                value={dateRange.max}
                onChange={(e) => setDateRange({ ...dateRange, max: e.target.value })}
              />
            </div>

            <div className="sm:col-span-2 md:col-span-4 lg:col-span-2">
              <button
                type="submit"
                disabled={isSearching}
                className="flex h-10 w-full items-center justify-center gap-2 bg-[#0F4C5C] px-4 text-sm font-bold text-white hover:bg-[#0A3743] disabled:opacity-60 transition-colors"
              >
                <MagnifyingGlassIcon className="h-4 w-4" />
                {isSearching ? "查詢中..." : "執行查詢"}
              </button>
            </div>
          </div>

          <div className="flex flex-col justify-between gap-2 pt-1 sm:flex-row sm:items-center">
            <fieldset className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <legend className="sr-only">建物型態篩選</legend>
              <span className="text-xs font-semibold text-[#4A5260]">建物型態（留空即全選）：</span>
              {BUILDING_TYPES.map((type) => {
                const checked = selectedTypes.includes(type);
                return (
                  <label
                    key={type}
                    className={`inline-flex items-center gap-1.5 text-xs cursor-pointer select-none ${
                      checked ? "font-bold text-[#0F4C5C]" : "font-medium text-[#4A5260] hover:text-[#16181D]"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => handleTypeChange(type, e.target.checked)}
                      className="h-3.5 w-3.5 accent-[#0F4C5C]"
                    />
                    <span>{type}</span>
                  </label>
                );
              })}
            </fieldset>

            {hasPendingFilterChanges && !isSearching && (
              <p className="text-xs font-semibold text-[#B5382A]">
                條件已變更，請點擊「執行查詢」更新數據
              </p>
            )}
          </div>
        </form>
      </section>

      {/* API 錯誤回饋條（僅於連線失敗時顯示） */}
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

      {/* 3. 非對稱編輯主工作區：左 8 欄寬幅圖表／地圖 ｜ 細垂直線 ｜ 右 4 欄行情與供給總覽＋收合房貸 */}
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-0 min-w-0 items-start">
        {/* === 左 8 欄：價量走勢圖與按需載入熱力圖 === */}
        <section
          aria-label="房價走勢與熱力圖"
          className="lg:col-span-8 lg:pr-8 min-w-0 flex flex-col"
        >
          <div className="flex flex-col justify-between gap-4 border-b border-[#D8D4C9] pb-4 sm:flex-row sm:items-end">
            <div className="min-w-0">
              <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#16181D] leading-snug">
                {viewMode === "chart"
                  ? `${activeScopeTitle} 價量走勢與趨勢推估`
                  : `${activeFilters.city} 行政區房價熱力分佈`}
              </h2>
              <p className="mt-1 text-xs text-[#4A5260]">
                {viewMode === "chart"
                  ? "上方為每季單坪均價（對照縣市大盤）與未來 4 季推估區間，下方為各季成交筆數"
                  : "以該縣市目前篩選條件下之平均單坪價（或平均件數）為 100% 基準線"}
              </p>
            </div>

            {/* 扁平底線切換頁籤（無灰底膠囊軌道、無陰影） */}
            <div className="flex flex-wrap items-center gap-5 shrink-0">
              <div className="flex items-center gap-4 border-b border-[#D8D4C9]">
                <button
                  type="button"
                  onClick={() => setViewMode("chart")}
                  className={`pb-2 text-xs font-bold border-b-2 -mb-px transition-colors ${
                    viewMode === "chart"
                      ? "border-[#0F4C5C] text-[#0F4C5C]"
                      : "border-transparent text-[#616A78] hover:text-[#16181D]"
                  }`}
                >
                  走勢圖
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("map")}
                  className={`pb-2 text-xs font-bold border-b-2 -mb-px transition-colors ${
                    viewMode === "map"
                      ? "border-[#0F4C5C] text-[#0F4C5C]"
                      : "border-transparent text-[#616A78] hover:text-[#16181D]"
                  }`}
                >
                  熱力圖
                </button>
              </div>

              {viewMode === "chart" && (
                <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4A5260] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={showForecast}
                    onChange={(e) => setShowForecast(e.target.checked)}
                    className="h-3.5 w-3.5 accent-[#0F4C5C]"
                  />
                  <span>顯示未來 4 季推估</span>
                </label>
              )}

              {viewMode === "map" && (
                <div className="flex items-center gap-3 text-xs">
                  <button
                    type="button"
                    onClick={() => setMapMode("price")}
                    className={`font-bold transition-colors ${
                      mapMode === "price"
                        ? "text-[#0F4C5C] underline underline-offset-4"
                        : "text-[#616A78] hover:text-[#16181D]"
                    }`}
                  >
                    價格強度 %
                  </button>
                  <span className="text-[#C8C4B8]">/</span>
                  <button
                    type="button"
                    onClick={() => setMapMode("volume")}
                    className={`font-bold transition-colors ${
                      mapMode === "volume"
                        ? "text-[#0F4C5C] underline underline-offset-4"
                        : "text-[#616A78] hover:text-[#16181D]"
                    }`}
                  >
                    成交熱度 %
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* 未來 4 季推估摘要細線條（取代黃底圓角橫幅） */}
          {viewMode === "chart" && showForecast && (
            <div className="border-b border-[#E5E2D9] py-2.5 text-xs text-[#4A5260] flex flex-wrap items-baseline justify-between gap-2">
              {isForecastLoading ? (
                <span>時間序列模型運算未來 4 季推估區間中...</span>
              ) : forecastData?.available ? (
                <>
                  <div className="flex flex-wrap items-baseline gap-2 tabular-nums">
                    <span
                      className={`font-bold ${
                        forecastData.expected_change_pct <= -1.5 ? "text-[#B5382A]" : "text-[#0F4C5C]"
                      }`}
                    >
                      {forecastData.trend_direction}
                    </span>
                    <span className="text-[#C8C4B8]">｜</span>
                    <span>
                      推估至 <strong className="text-[#16181D]">{forecastData.forecast[forecastData.forecast.length - 1]?.label}</strong>：
                      <strong className="ml-1 text-[#16181D]">
                        {forecastData.final_predicted_price} 萬/坪
                      </strong>
                      （{forecastData.expected_change_pct >= 0 ? "+" : ""}
                      {forecastData.expected_change_pct}%，僅供趨勢參考）
                    </span>
                  </div>
                  <span className="text-xs text-[#616A78] tabular-nums">
                    回測 MAPE {forecastData.backtest_mape}% · 參考近 {forecastData.training_quarters} 季
                  </span>
                </>
              ) : (
                <span className="text-[#616A78]">{forecastData?.reason || "歷史季度資料不足，暫無法顯示趨勢預測"}</span>
              )}
            </div>
          )}

          {/* 主畫布區域（高度充裕、無白底圓角盒包裹） */}
          <div className="mt-4 h-[440px] sm:h-[520px] lg:h-[600px] min-w-0">
            {viewMode === "chart" ? (
              trendData.length > 0 ? (
                <EChartsBox
                  key="trend-chart"
                  option={trendOption}
                  style={{ height: "100%", width: "100%" }}
                  notMerge={true}
                />
              ) : (
                <div className="flex h-full items-center justify-center border border-dashed border-[#C8C4B8] p-6 text-center">
                  <p className="text-sm text-[#616A78]">暫無篩選範圍內之走勢數據，請調整上方查詢條件後重試。</p>
                </div>
              )
            ) : isMapLoaded ? (
              <EChartsBox
                key={`${currentMapName}_${isMobileViewport ? "m" : "d"}`}
                option={mapOption}
                style={{ height: "100%", width: "100%" }}
                notMerge={true}
              />
            ) : mapLoadError ? (
              <div className="flex h-full flex-col items-center justify-center gap-3 border border-dashed border-[#C8C4B8] p-6 text-center">
                <p className="text-sm font-bold text-[#16181D]">{mapLoadError}</p>
                <button
                  type="button"
                  onClick={() => setMapRetryKey((k) => k + 1)}
                  className="bg-[#0F4C5C] px-4 py-2 text-xs font-bold text-white hover:bg-[#0A3743] transition-colors"
                >
                  重新載入地圖
                </button>
              </div>
            ) : (
              <div className="flex h-full flex-col items-center justify-center border border-dashed border-[#C8C4B8] p-6 text-center">
                <p className="text-sm font-bold text-[#16181D]">載入 {activeFilters.city} 輕量地圖圖資中...</p>
                <p className="mt-1 text-xs text-[#616A78]">單縣市按需載入，大幅縮短手機等待時間</p>
              </div>
            )}
          </div>
        </section>

        {/* === 右 4 欄：開放式行情帳冊 ＋ 區域供給快訊 ＋ 獨立收合房貸試算 === */}
        <aside
          aria-label="行情統計、供給快訊與房貸試算"
          className="lg:col-span-4 lg:border-l lg:border-[#D8D4C9] lg:pl-8 min-w-0 flex flex-col"
        >
          {/* 主數字視覺焦點（強字號對比，零卡片外框） */}
          <div className="pb-5 border-b border-[#D8D4C9]">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-xs font-bold text-[#4A5260]">平均成交單價</h2>
              <span className="text-xs text-[#616A78]">{activeScopeTitle}</span>
            </div>
            <p className="mt-2 flex items-baseline gap-2 tabular-nums">
              <span className="font-serif text-4xl sm:text-[46px] font-bold tracking-tight text-[#16181D] leading-none">
                {stats.avg_price?.toLocaleString() || 0}
              </span>
              <span className="text-sm font-semibold text-[#4A5260]">萬 / 坪</span>
            </p>
          </div>

          {/* 次級統計 2x2 細線帳冊（明確設定左欄右框線，避免 divide-x 於第二列左側多出框線） */}
          <dl className="grid grid-cols-2 border-b border-[#D8D4C9]">
            <div className="py-4 pr-4 border-r border-b border-[#E5E2D9]">
              <dt className="text-xs text-[#616A78]">總成交件數</dt>
              <dd className="mt-1 text-xl font-bold text-[#16181D] tabular-nums">
                {stats.total_count?.toLocaleString() || 0}{" "}
                <span className="text-xs font-normal text-[#4A5260]">筆</span>
              </dd>
            </div>
            <div className="py-4 pl-4 border-b border-[#E5E2D9]">
              <dt className="text-xs text-[#616A78]">累積成交總額</dt>
              <dd className="mt-1 text-xl font-bold text-[#16181D] tabular-nums">
                {Number(stats.total_amount_yi || 0).toLocaleString()}{" "}
                <span className="text-xs font-normal text-[#4A5260]">億元</span>
              </dd>
            </div>
            <div className="py-4 pr-4 border-r border-[#E5E2D9]">
              <dt className="text-xs text-[#616A78]">平均移轉面積</dt>
              <dd className="mt-1 text-xl font-bold text-[#16181D] tabular-nums">
                {stats.avg_pings || 0}{" "}
                <span className="text-xs font-normal text-[#4A5260]">坪</span>
              </dd>
            </div>
            <div className="py-4 pl-4">
              <dt className="text-xs text-[#616A78]">平均成交屋齡</dt>
              <dd className="mt-1 text-xl font-bold text-[#16181D] tabular-nums">
                {stats.avg_age ? `${Number(stats.avg_age).toFixed(1)} 年` : "無資料"}
              </dd>
            </div>
          </dl>

          {/* 區域待售新成屋與空屋快訊 */}
          <div className="py-5 border-b border-[#D8D4C9]">
            <div className="flex items-baseline justify-between gap-2 pb-3 border-b border-[#E5E2D9]">
              <h3 className="font-serif text-base font-bold text-[#16181D]">區域新成屋與空屋快訊</h3>
              <Link
                to="/dashboard/risk-watch#supply-section"
                className="text-xs font-semibold text-[#0F4C5C] hover:underline underline-offset-4"
              >
                歷年走勢 →
              </Link>
            </div>

            <div className="divide-y divide-[#E5E2D9]">
              {/* 待售新成屋（季） */}
              <div className="py-3.5">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-semibold text-[#4A5260]">待售新成屋（新建餘屋）</span>
                  <span className="text-xs text-[#616A78] tabular-nums">{nbInfo?.period_label || "—"}</span>
                </div>
                {isSupplyLoading ? (
                  <p className="mt-1.5 text-xs text-[#616A78]">載入官方供給資料中...</p>
                ) : nbInfo ? (
                  <div className="mt-1.5 flex items-baseline justify-between gap-2 tabular-nums">
                    <p className="text-2xl font-bold text-[#0F4C5C]">
                      {nbInfo.unsold_count.toLocaleString()}{" "}
                      <span className="text-xs font-normal text-[#4A5260]">宅</span>
                    </p>
                    {nbInfo.qoq_pct !== null && (
                      <span
                        className={`text-xs font-semibold ${
                          nbInfo.qoq_pct > 0 ? "text-[#B5382A]" : "text-[#4A5260]"
                        }`}
                      >
                        季變動 {nbInfo.qoq_pct > 0 ? `+${nbInfo.qoq_pct}%` : `${nbInfo.qoq_pct}%`}
                      </span>
                    )}
                  </div>
                ) : (
                  <p className="mt-1 text-xs text-[#616A78]">暫無該區待售新成屋紀錄</p>
                )}
              </div>

              {/* 低度使用（空屋，半年） */}
              <div className="py-3.5">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-semibold text-[#4A5260]">低度使用（空屋量／率）</span>
                  <span className="text-xs text-[#616A78] tabular-nums">{vcInfo?.period_label || "—"}</span>
                </div>
                {isSupplyLoading ? (
                  <p className="mt-1.5 text-xs text-[#616A78]">載入官方空屋資料中...</p>
                ) : vcInfo ? (
                  <div className="mt-1.5 flex items-baseline justify-between gap-2 tabular-nums">
                    <p className="text-2xl font-bold text-[#16181D]">
                      {vcInfo.vacant_count.toLocaleString()}{" "}
                      <span className="text-xs font-normal text-[#4A5260]">宅</span>
                    </p>
                    <span className="text-sm font-bold text-[#B5382A]">
                      {vcInfo.vacant_rate != null ? `${vcInfo.vacant_rate}%` : "—"}
                      {vcInfo.rate_delta_pp !== null && (
                        <span className="ml-1 text-xs font-normal text-[#4A5260]">
                          ({vcInfo.rate_delta_pp > 0 ? `+${vcInfo.rate_delta_pp}` : vcInfo.rate_delta_pp}pp)
                        </span>
                      )}
                    </span>
                  </div>
                ) : (
                  <p className="mt-1 text-xs text-[#616A78]">暫無該區空屋統計紀錄</p>
                )}
              </div>
            </div>

            <p className="pt-2 text-xs text-[#616A78]">
              來源：內政部不動產資訊平台（新成屋按季、空屋按半年）
            </p>
          </div>

          {/* 獨立收合房貸試算（明確區隔為獨立工具，非查詢條件，零膠囊開關） */}
          <div className="pt-5">
            <button
              type="button"
              role="switch"
              aria-checked={showMortgageCalc}
              aria-label="切換顯示房貸試算工具"
              onClick={() => setShowMortgageCalc((prev) => !prev)}
              className="group w-full flex items-center justify-between gap-3 py-1 text-left cursor-pointer"
            >
              <div className="min-w-0">
                <h3 className="font-serif text-base font-bold text-[#16181D] group-hover:text-[#0F4C5C] transition-colors">
                  房貸試算工具
                </h3>
                <p className="mt-0.5 text-xs text-[#616A78]">
                  {showMortgageCalc ? "獨立試算（不影響上方查詢條件）" : "預設收合，點此展開試算月付金"}
                </p>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1.5 border border-[#C8C4B8] px-2.5 py-1 text-xs font-semibold text-[#16181D] group-hover:border-[#0F4C5C] group-hover:text-[#0F4C5C] transition-colors">
                <span>{showMortgageCalc ? "收合" : "展開"}</span>
                <ChevronDownIcon
                  className={`h-3.5 w-3.5 transition-transform duration-150 ${showMortgageCalc ? "rotate-180" : ""}`}
                />
              </span>
            </button>

            {showMortgageCalc && (
              <div className="mt-4 pt-4 border-t border-[#E5E2D9] flex flex-col gap-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="m-unit-price" className={LABEL_CLASS}>單價 (萬/坪)</label>
                    <input
                      id="m-unit-price"
                      type="number"
                      step="0.1"
                      className={FIELD_CLASS}
                      value={mortgageInput.unitPrice}
                      onChange={(e) => setMortgageInput((prev) => ({ ...prev, unitPrice: parseFloat(e.target.value) || 0 }))}
                    />
                  </div>
                  <div>
                    <label htmlFor="m-pings" className={LABEL_CLASS}>預計坪數</label>
                    <input
                      id="m-pings"
                      type="number"
                      className={FIELD_CLASS}
                      value={mortgageInput.pings}
                      onChange={(e) => setMortgageInput((prev) => ({ ...prev, pings: parseFloat(e.target.value) || 0 }))}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="m-parking" className={LABEL_CLASS}>車位總價 (萬)</label>
                    <input
                      id="m-parking"
                      type="number"
                      className={FIELD_CLASS}
                      value={mortgageInput.parkingPrice}
                      onChange={(e) => setMortgageInput((prev) => ({ ...prev, parkingPrice: parseFloat(e.target.value) || 0 }))}
                    />
                  </div>
                  <div>
                    <div className="flex items-baseline justify-between mb-1.5">
                      <label htmlFor="m-down" className="text-xs font-semibold text-[#4A5260]">自備款 (萬)</label>
                      {mortgageInput.downPayment <= minDownPaymentWan && (
                        <span className="text-xs font-semibold text-[#B5382A] tabular-nums">
                          最低 {Math.round(minDownPaymentWan)}
                        </span>
                      )}
                    </div>
                    <input
                      id="m-down"
                      type="number"
                      className={FIELD_CLASS}
                      value={mortgageInput.downPayment}
                      onChange={(e) => setMortgageInput((prev) => ({ ...prev, downPayment: parseFloat(e.target.value) || 0 }))}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="m-ltv" className={LABEL_CLASS}>貸款成數 (%)</label>
                    <input
                      id="m-ltv"
                      type="number"
                      disabled
                      className={`${FIELD_CLASS} bg-[#ECEAE3] text-[#4A5260]`}
                      value={loanPct.toFixed(1)}
                    />
                  </div>
                  <div>
                    <label htmlFor="m-rate" className={LABEL_CLASS}>年利率 (%)</label>
                    <input
                      id="m-rate"
                      type="number"
                      step="0.1"
                      className={FIELD_CLASS}
                      value={loanConfig.rate}
                      onChange={(e) => setLoanConfig((prev) => ({ ...prev, rate: parseFloat(e.target.value) || 0 }))}
                    />
                  </div>
                </div>

                <div className="mt-2 border-t-2 border-[#0F4C5C] border-b border-[#D8D4C9] py-4 flex flex-col gap-2">
                  <div className="flex items-baseline justify-between border-b border-[#E5E2D9] pb-2">
                    <span className="text-xs font-semibold text-[#4A5260]">預估房屋總價</span>
                    <span className="text-base font-bold text-[#16181D] tabular-nums">
                      {Math.round(estimatedTotalPriceWan).toLocaleString()} 萬
                    </span>
                  </div>
                  <div className="pt-1">
                    <p className="text-xs font-semibold text-[#4A5260]">預估每月還款（30 年本息均攤）</p>
                    <p className="mt-1 flex items-baseline gap-1.5 tabular-nums">
                      <span className="font-serif text-3xl font-bold text-[#0F4C5C]">
                        NT$ {monthlyPayment.toLocaleString()}
                      </span>
                      <span className="text-xs text-[#4A5260]">元 / 月</span>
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

      {/* 4. 開放式全寬報表：最新成交紀錄明細（粗頂線、細列線、無圓角盒） */}
      <section aria-label="最新成交紀錄明細" className="min-w-0 border-t-2 border-[#16181D] pt-6">
        <div className="flex flex-col justify-between gap-4 pb-5 sm:flex-row sm:items-end">
          <div className="min-w-0">
            <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#16181D]">最新成交紀錄明細</h2>
            <p className="mt-1 text-xs text-[#4A5260]">
              {stats.total_count > detailList.length && detailList.length > 0
                ? `為保障瀏覽效能，明細載入最新 ${detailList.length.toLocaleString()} 筆（上方圖表與統計仍涵蓋全部 ${stats.total_count.toLocaleString()} 筆）`
                : "顯示符合上方查詢條件之所有清洗後實價登錄紀錄"}
            </p>
            <p className="sm:hidden mt-1 text-xs font-semibold text-[#0F4C5C]">
              提示：表格支援左右滑動檢視完整欄位
            </p>
          </div>

          <div className="relative w-full sm:w-72">
            <MagnifyingGlassIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#616A78]" />
            <input
              type="text"
              aria-label="搜尋路名或地址"
              placeholder="搜尋路名或地址..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
              className="h-10 w-full border border-[#C8C4B8] bg-white pl-9 pr-3 text-sm text-[#16181D] placeholder:text-[#616A78] focus:border-[#0F4C5C] focus:outline-none"
            />
          </div>
        </div>

        <div className="overflow-x-auto border-t border-[#16181D]">
          <table className="w-full min-w-[920px] table-auto text-left">
            <thead>
              <tr className="border-b border-[#D8D4C9] bg-[#ECEAE3]/70 text-xs font-bold text-[#4A5260]">
                <th className="py-3 px-3 sm:px-4">交易日期</th>
                <th className="py-3 px-3 sm:px-4">地址</th>
                <th className="py-3 px-3 sm:px-4">建物型態</th>
                <th className="py-3 px-3 sm:px-4">成交屋齡</th>
                <th className="py-3 px-3 sm:px-4 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort("total_price")}
                    className="inline-flex items-center gap-1 font-bold text-[#4A5260] hover:text-[#0F4C5C]"
                  >
                    總價 (元)
                    <ArrowsUpDownIcon className={`h-3.5 w-3.5 ${sortConfig.key === "total_price" ? "text-[#0F4C5C]" : "text-[#616A78]"}`} />
                  </button>
                </th>
                <th className="py-3 px-3 sm:px-4 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort("unit_price_per_ping")}
                    className="inline-flex items-center gap-1 font-bold text-[#4A5260] hover:text-[#0F4C5C]"
                  >
                    單價 (萬/坪)
                    <ArrowsUpDownIcon className={`h-3.5 w-3.5 ${sortConfig.key === "unit_price_per_ping" ? "text-[#0F4C5C]" : "text-[#616A78]"}`} />
                  </button>
                </th>
                <th className="py-3 px-3 sm:px-4 text-right">坪數</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E2D9]">
              {currentItems.length > 0 ? (
                currentItems.map((item, idx) => {
                  const isBargain =
                    item.unit_price_per_ping && stats.avg_price && item.unit_price_per_ping < stats.avg_price * 0.7;
                  const rowKey =
                    item.serial_number ||
                    `${item.transaction_western_date}-${item.address}-${item.total_price}-${idx}`;
                  return (
                    <tr
                      key={rowKey}
                      className={`transition-colors ${isBargain ? "bg-[#EFECE4]/80" : "hover:bg-white/70"}`}
                    >
                      <td className="py-3 px-3 sm:px-4 text-sm text-[#4A5260] tabular-nums whitespace-nowrap">
                        {item.transaction_western_date}
                      </td>
                      <td className="py-3 px-3 sm:px-4 text-sm font-medium text-[#16181D]">
                        {isBargain && (
                          <span className="mr-2 text-xs font-bold text-[#B5382A]">
                            [低價]
                          </span>
                        )}
                        <span>{item.address}</span>
                      </td>
                      <td className="py-3 px-3 sm:px-4 text-sm text-[#4A5260]">{item.building_state}</td>
                      <td className="py-3 px-3 sm:px-4 text-sm text-[#4A5260] tabular-nums whitespace-nowrap">
                        {item.building_age_at_transaction != null ? `${item.building_age_at_transaction} 年` : "—"}
                      </td>
                      <td className="py-3 px-3 sm:px-4 text-right text-sm font-bold text-[#B5382A] tabular-nums whitespace-nowrap">
                        {item.total_price?.toLocaleString()}
                      </td>
                      <td className="py-3 px-3 sm:px-4 text-right text-sm font-bold text-[#16181D] tabular-nums whitespace-nowrap">
                        {item.unit_price_per_ping?.toLocaleString()}
                      </td>
                      <td className="py-3 px-3 sm:px-4 text-right text-sm text-[#4A5260] tabular-nums whitespace-nowrap">
                        {item.building_pings} 坪
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan="7" className="px-4 py-14 text-center">
                    <p className="text-sm text-[#616A78]">
                      目前查無符合條件的交易明細，請試著放寬屋齡、建物型態或搜尋關鍵字。
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="flex flex-col items-center justify-between gap-3 border-t border-[#D8D4C9] pt-4 sm:flex-row">
            <p className="text-xs text-[#4A5260] tabular-nums">
              顯示第 {indexOfFirstItem + 1} 至 {Math.min(indexOfLastItem, sortedData.length)} 筆，共 {sortedData.length.toLocaleString()} 筆
            </p>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="inline-flex items-center gap-1 border border-[#C8C4B8] bg-white px-3 py-1.5 text-xs font-semibold text-[#16181D] hover:border-[#0F4C5C] hover:text-[#0F4C5C] disabled:opacity-40 transition-colors"
              >
                <ChevronLeftIcon className="h-3.5 w-3.5" /> 上一頁
              </button>
              <span className="text-xs font-bold text-[#16181D] tabular-nums">
                {currentPage} / {totalPages}
              </span>
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="inline-flex items-center gap-1 border border-[#C8C4B8] bg-white px-3 py-1.5 text-xs font-semibold text-[#16181D] hover:border-[#0F4C5C] hover:text-[#0F4C5C] disabled:opacity-40 transition-colors"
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
