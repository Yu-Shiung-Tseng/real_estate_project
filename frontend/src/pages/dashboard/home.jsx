import React, { useState, useEffect, useRef, useMemo } from "react";
import { Link } from "react-router-dom";
import {
  MagnifyingGlassIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronDownIcon,
  ArrowsUpDownIcon,
} from "@heroicons/react/24/outline";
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

const BUILDING_TYPES = ["住宅大樓", "華廈", "公寓", "透天厝", "套房"];

const TX_TYPE_OPTIONS = [
  { value: "all", label: "全部交易" },
  { value: "existing", label: "僅成屋" },
  { value: "presale", label: "僅預售屋" },
];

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
  if (filters.txType && filters.txType !== "all") params.append("tx_type", filters.txType);
  if (filters.txType !== "presale") {
    if (filters.ageRange?.min) params.append("min_age", filters.ageRange.min);
    if (filters.ageRange?.max) params.append("max_age", filters.ageRange.max);
  }
  if (filters.dateRange?.min) params.append("min_date", filters.dateRange.min);
  if (filters.dateRange?.max) params.append("max_date", filters.dateRange.max);
  if (filters.types?.length > 0) {
    filters.types.forEach((type) => params.append("building_types", type));
  }
  return params;
};

const INPUT_CLASS =
  "w-full h-9 rounded border border-[#CBD5E1] bg-white px-2.5 text-sm text-[#111827] placeholder:text-[#64748B] focus:border-[#1D4ED8] focus:outline-none disabled:bg-[#F1F5F9] disabled:text-[#64748B]";
const LABEL_CLASS = "block text-xs font-medium text-[#475569] mb-1";

export function Home() {
  const [defaultDateRange] = useState(getDefaultDateRange);
  const [selectedCity, setSelectedCity] = useState("臺南市");
  const [districts, setDistricts] = useState([]);
  const [selectedDistrict, setSelectedDistrict] = useState("all");
  const [selectedTxType, setSelectedTxType] = useState("all");
  const [selectedTypes, setSelectedTypes] = useState([]);
  const [ageRange, setAgeRange] = useState({ min: "", max: "" });
  const [dateRange, setDateRange] = useState(() => ({ ...defaultDateRange }));

  const [activeFilters, setActiveFilters] = useState(() => ({
    city: "臺南市",
    district: "all",
    txType: "all",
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

  const [stats, setStats] = useState({
    total_count: 0,
    avg_price: 0,
    median_price: 0,
    avg_pings: 0,
    total_amount_yi: 0,
    avg_age: 0,
    presale_count: 0,
    unsplit_berth_count: 0,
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

  const [viewMode, setViewMode] = useState("chart");
  const [mapMode, setMapMode] = useState("price");
  const [mapData, setMapData] = useState([]);
  const [isMapLoaded, setIsMapLoaded] = useState(false);
  const [currentMapName, setCurrentMapName] = useState("");

  // 房貸試算（獨立工具，預設收合）
  const [showMortgageCalc, setShowMortgageCalc] = useState(false);
  const [mortgageInput, setMortgageInput] = useState({
    unitPrice: 0,
    pings: 30,
    parkingPrice: 200,
    downPayment: 0,
  });
  const [loanConfig, setLoanConfig] = useState({ years: 30, rate: 2.2 });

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
      txType: selectedTxType,
      types: [...selectedTypes],
      ageRange: selectedTxType === "presale" ? { min: "", max: "" } : { ...ageRange },
      dateRange: { ...dateRange },
    });
  };

  const hasPendingFilterChanges =
    selectedCity !== activeFilters.city ||
    selectedDistrict !== activeFilters.district ||
    selectedTxType !== activeFilters.txType ||
    (selectedTxType !== "presale" &&
      (ageRange.min !== activeFilters.ageRange.min || ageRange.max !== activeFilters.ageRange.max)) ||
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

  useEffect(() => {
    const handleResize = () => setIsMobileViewport(window.innerWidth < 640);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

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
        setMapLoadError("地圖載入失敗，請重試。");
      });

    return () => {
      isCancelled = true;
    };
  }, [viewMode, activeFilters.city, mapRetryKey]);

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
        if (!isCancelled) setApiError("熱力圖資料載入失敗，請點重試。");
      });

    return () => {
      isCancelled = true;
    };
  }, [activeFilters, mapMode, viewMode, retryTick]);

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
        console.error("獲取供給統計失敗:", err);
        if (!isCancelled) setSupplySummary(null);
      })
      .finally(() => {
        if (!isCancelled) setIsSupplyLoading(false);
      });

    Promise.allSettled([statsRequest, transactionsRequest, supplyRequest]).finally(() => {
      if (!isCancelled) {
        if (failedCore) setApiError("資料連線失敗，請點擊重新載入。");
        setIsSearching(false);
      }
    });

    return () => {
      isCancelled = true;
    };
  }, [activeFilters, retryTick]);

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

  useEffect(() => {
    if (viewMode !== "chart" || !showForecast || !activeFilters.city) return undefined;
    let isCancelled = false;
    const params = new URLSearchParams();
    params.append("city", activeFilters.city);
    if (activeFilters.district && activeFilters.district !== "all") {
      params.append("district", activeFilters.district);
    }
    if (activeFilters.txType && activeFilters.txType !== "all") {
      params.append("tx_type", activeFilters.txType);
    }
    if (activeFilters.txType !== "presale") {
      if (activeFilters.ageRange?.min) params.append("min_age", activeFilters.ageRange.min);
      if (activeFilters.ageRange?.max) params.append("max_age", activeFilters.ageRange.max);
    }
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
        console.error("獲取趨勢推估失敗:", err);
        if (!isCancelled) setForecastData(null);
      })
      .finally(() => {
        if (!isCancelled) setIsForecastLoading(false);
      });

    return () => {
      isCancelled = true;
    };
  }, [activeFilters, viewMode, showForecast, retryTick]);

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
      prev.downPayment < minDownPaymentWan ? { ...prev, downPayment: minDownPaymentWan } : prev
    );
  }, [minDownPaymentWan]);

  const handleTypeChange = (type, checked) => {
    if (checked) {
      setSelectedTypes((prev) => [...prev, type]);
    } else {
      setSelectedTypes((prev) => prev.filter((t) => t !== type));
    }
  };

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

    const legendData = [`${districtName}均價`, `${cityName}均價`];
    if (hasValidForecast) legendData.push("4季趨勢推估");
    legendData.push(`${districtName}件數`);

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
        name: `${districtName}均價`,
        type: "line",
        xAxisIndex: 0,
        yAxisIndex: 0,
        smooth: false,
        symbolSize: 5,
        data: [...trendData.map((d) => d.district_avg), ...forecastPad],
        itemStyle: { color: "#1D4ED8" },
        lineStyle: { width: 2.2, color: "#1D4ED8" },
        z: 4,
      },
      {
        name: `${cityName}均價`,
        type: "line",
        xAxisIndex: 0,
        yAxisIndex: 0,
        smooth: false,
        symbolSize: 4,
        data: [...trendData.map((d) => d.city_avg), ...forecastPad],
        itemStyle: { color: "#DC2626" },
        lineStyle: { width: 1.6, type: "dashed", color: "#DC2626" },
        z: 3,
      },
      {
        name: `${districtName}件數`,
        type: "bar",
        xAxisIndex: 1,
        yAxisIndex: 1,
        barMaxWidth: 20,
        data: [...trendData.map((d) => d.district_volume), ...forecastPad],
        itemStyle: { color: "#93C5FD" },
        z: 1,
      },
    ];

    if (hasValidForecast) {
      const anchorIdx = forecastData.last_complete_quarter
        ? histLabels.indexOf(forecastData.last_complete_quarter)
        : histLabels.length - 1;
      const validAnchorIdx = anchorIdx >= 0 ? anchorIdx : histLabels.length - 1;
      const anchorPrice = Number(trendData[validAnchorIdx].district_avg);
      const gapCount = Math.max(0, histLabels.length - 1 - validAnchorIdx);

      const prefixNulls = Array(validAnchorIdx).fill(null);
      const firstFp = forecastPoints[0];
      const firstSpan = Number((firstFp.upper_bound - firstFp.lower_bound).toFixed(2));
      const bridgeBase = [];
      const bridgeSpan = [];
      const bridgeLine = [];
      for (let g = 1; g <= gapCount; g += 1) {
        const ratio = g / (gapCount + 1);
        bridgeBase.push(Number((anchorPrice + (firstFp.lower_bound - anchorPrice) * ratio).toFixed(2)));
        bridgeSpan.push(Number((firstSpan * ratio).toFixed(2)));
        bridgeLine.push(Number((anchorPrice + (firstFp.predicted_price - anchorPrice) * ratio).toFixed(2)));
      }

      const bandBaseData = [
        ...prefixNulls,
        anchorPrice,
        ...bridgeBase,
        ...forecastPoints.map((p) => p.lower_bound),
      ];
      const bandSpanData = [
        ...prefixNulls,
        0,
        ...bridgeSpan,
        ...forecastPoints.map((p) => Number((p.upper_bound - p.lower_bound).toFixed(2))),
      ];
      const forecastLineData = [
        ...prefixNulls,
        anchorPrice,
        ...bridgeLine,
        ...forecastPoints.map((p) => p.predicted_price),
      ];

      series.push(
        {
          name: "__band_base",
          type: "line",
          xAxisIndex: 0,
          yAxisIndex: 0,
          stack: "forecast_band",
          smooth: false,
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
          smooth: false,
          symbol: "none",
          silent: true,
          lineStyle: { opacity: 0 },
          areaStyle: { color: "rgba(71, 85, 105, 0.12)" },
          data: bandSpanData,
        },
        {
          name: "4季趨勢推估",
          type: "line",
          xAxisIndex: 0,
          yAxisIndex: 0,
          smooth: false,
          symbol: "circle",
          symbolSize: 5,
          data: forecastLineData,
          itemStyle: { color: "#334155" },
          lineStyle: { width: 2, type: "dotted", color: "#334155" },
          z: 5,
        }
      );
    }

    return {
      backgroundColor: "#FFFFFF",
      axisPointer: {
        link: [{ xAxisIndex: "all" }],
        lineStyle: { color: "#94A3B8", width: 1, type: "dashed" },
      },
      tooltip: {
        trigger: "axis",
        confine: true,
        backgroundColor: "#FFFFFF",
        borderColor: "#CBD5E1",
        borderWidth: 1,
        textStyle: { color: "#111827", fontSize: 12 },
        axisPointer: { type: "line" },
        formatter: (params) => {
          if (!params || params.length === 0) return "";
          const axisLabel = params[0].axisValue;
          const isForecastQuarter = Boolean(forecastByLabel[axisLabel]);
          let res = `<div style="font-weight:700;margin-bottom:4px;border-bottom:1px solid #E2E8F0;padding-bottom:4px;">${axisLabel}${
            isForecastQuarter ? ' <span style="color:#475569;">(推估)</span>' : ""
          }</div>`;
          const seen = new Set();
          params.forEach((p) => {
            if (!p.seriesName || p.seriesName.startsWith("__band_") || p.value == null) return;
            if (seen.has(p.seriesName)) return;
            seen.add(p.seriesName);
            if (!isForecastQuarter && p.seriesName === "4季趨勢推估") return;
            const unit = p.seriesType === "bar" ? "筆" : "萬/坪";
            const displayVal = p.seriesType === "bar" ? Number(p.value).toLocaleString() : p.value;
            res += `${p.marker} ${p.seriesName}：<b>${displayVal} ${unit}</b><br/>`;
          });
          if (isForecastQuarter) {
            const fp = forecastByLabel[axisLabel];
            res += `<div style="margin-top:4px;color:#475569;font-size:12px;">80% 區間：<b>${fp.lower_bound} ～ ${fp.upper_bound} 萬/坪</b></div>`;
          }
          return res;
        },
      },
      legend: {
        type: "scroll",
        data: legendData,
        bottom: 0,
        itemGap: isMobileViewport ? 10 : 18,
        textStyle: { fontSize: 12, color: "#475569" },
      },
      grid: [
        { left: isMobileViewport ? 42 : 52, right: isMobileViewport ? 12 : 16, top: 28, height: isMobileViewport ? "50%" : "54%" },
        { left: isMobileViewport ? 42 : 52, right: isMobileViewport ? 12 : 16, top: isMobileViewport ? "68%" : "70%", height: "18%" },
      ],
      xAxis: [
        {
          type: "category",
          gridIndex: 0,
          data: allLabels,
          axisLine: { lineStyle: { color: "#E2E8F0" } },
          axisTick: { show: false },
          axisLabel: { show: false },
        },
        {
          type: "category",
          gridIndex: 1,
          data: allLabels,
          axisLine: { lineStyle: { color: "#CBD5E1" } },
          axisLabel: { color: "#475569", fontSize: 11 },
          axisPointer: { type: "shadow" },
        },
      ],
      yAxis: [
        {
          type: "value",
          gridIndex: 0,
          name: "萬/坪",
          nameTextStyle: { color: "#64748B", fontSize: 11, padding: [0, 0, 4, 0] },
          axisLabel: { color: "#475569", fontSize: 11 },
          splitLine: { lineStyle: { color: "#F1F5F9" } },
        },
        {
          type: "value",
          gridIndex: 1,
          name: "筆數",
          nameTextStyle: { color: "#64748B", fontSize: 11, padding: [0, 0, 2, 0] },
          splitNumber: 2,
          axisLabel: { color: "#64748B", fontSize: 11, formatter: formatCompactVolume },
          splitLine: { lineStyle: { color: "#F8FAFC" } },
        },
      ],
      series,
    };
  }, [activeFilters.city, activeFilters.district, trendData, forecastData, showForecast, isMobileViewport]);

  const mapOption = useMemo(() => {
    const isPriceMode = mapMode === "price";
    const stdCity = (activeFilters.city || "").replace(/臺/g, "台").trim();
    return {
      backgroundColor: "#FFFFFF",
      tooltip: {
        trigger: "item",
        confine: true,
        backgroundColor: "#FFFFFF",
        borderColor: "#CBD5E1",
        borderWidth: 1,
        textStyle: { color: "#111827", fontSize: 12 },
        formatter: (params) => {
          if (!params.data) return `<b>${params.name}</b><br/>無成交資料`;
          return `<b>${params.name}</b><br/>${isPriceMode ? "價格強度" : "成交熱度"}：<b>${params.value}%</b><br/>成交筆數：<b>${params.data.actual_count}</b> 筆`;
        },
      },
      visualMap: {
        min: mapMode === "price" ? 70 : 50,
        max: mapMode === "price" ? 130 : 200,
        orient: isMobileViewport ? "horizontal" : "vertical",
        left: isMobileViewport ? "center" : "left",
        bottom: isMobileViewport ? 6 : 16,
        itemWidth: isMobileViewport ? 12 : 14,
        itemHeight: isMobileViewport ? 96 : 124,
        calculable: !isMobileViewport,
        text: ["較高", "較低"],
        textStyle: { color: "#475569", fontSize: 12 },
        inRange: {
          color: ["#1D4ED8", "#60A5FA", "#DBEAFE", "#F8FAFC", "#FECACA", "#F87171", "#DC2626"],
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
            color: "#111827",
            formatter: (params) => (params.name || "").replace(stdCity, ""),
          },
          itemStyle: { borderColor: "#94A3B8", borderWidth: 0.8, areaColor: "#F1F5F9" },
          emphasis: {
            label: { color: "#111827", fontWeight: "bold" },
            itemStyle: { borderColor: "#111827", borderWidth: 1.5 },
          },
          data: mapData,
        },
      ],
    };
  }, [activeFilters.city, currentMapName, mapData, mapMode, isMobileViewport]);

  const activeScopeTitle = `${activeFilters.city}${activeFilters.district === "all" ? "" : activeFilters.district}`;
  const txTypeLabel = TX_TYPE_OPTIONS.find((o) => o.value === activeFilters.txType)?.label || "全部交易";
  const nbInfo = supplySummary?.newbuild;
  const vcInfo = supplySummary?.vacancy;

  return (
    <div className="flex flex-col gap-4 min-w-0">
      {/* 1. 緊湊工具列：標題 ＋ 查詢表單 */}
      <section aria-label="查詢條件" className="rounded border border-[#E2E8F0] bg-white p-3.5 sm:p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#F1F5F9] pb-2.5">
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1 min-w-0">
            <h1 className="text-lg sm:text-xl font-bold text-[#111827]">
              {activeScopeTitle} 實價行情
            </h1>
            <span className="text-xs text-[#64748B] tabular-nums">
              {activeFilters.dateRange.min}～{activeFilters.dateRange.max} · {txTypeLabel} · 拆車位純住宅口徑
            </span>
          </div>
          <Link
            to="/dashboard/risk-watch"
            className="text-xs font-semibold text-[#1D4ED8] hover:underline"
          >
            解約與新成屋庫存 →
          </Link>
        </div>

        <form onSubmit={handleSearchSubmit} className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-2">
              <label htmlFor="filter-city" className={LABEL_CLASS}>縣市</label>
              <select
                id="filter-city"
                className={`${INPUT_CLASS} cursor-pointer`}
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
                className={`${INPUT_CLASS} cursor-pointer`}
                value={selectedDistrict}
                onChange={(e) => setSelectedDistrict(e.target.value)}
              >
                <option value="all">全部行政區</option>
                {districts.map((d) => (
                  <option key={d.trim()} value={d.trim()}>{d.trim()}</option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2">
              <label htmlFor="filter-txtype" className={LABEL_CLASS}>交易類型</label>
              <select
                id="filter-txtype"
                className={`${INPUT_CLASS} cursor-pointer`}
                value={selectedTxType}
                onChange={(e) => setSelectedTxType(e.target.value)}
              >
                {TX_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-1.5 col-span-2 sm:col-span-1 lg:col-span-2">
              <div>
                <label htmlFor="filter-min-age" className={LABEL_CLASS}>屋齡起</label>
                <input
                  id="filter-min-age"
                  type="number"
                  min="0"
                  disabled={selectedTxType === "presale"}
                  placeholder={selectedTxType === "presale" ? "—" : "不限"}
                  className={INPUT_CLASS}
                  value={selectedTxType === "presale" ? "" : ageRange.min}
                  onChange={(e) => setAgeRange({ ...ageRange, min: e.target.value })}
                />
              </div>
              <div>
                <label htmlFor="filter-max-age" className={LABEL_CLASS}>屋齡迄</label>
                <input
                  id="filter-max-age"
                  type="number"
                  min="0"
                  disabled={selectedTxType === "presale"}
                  placeholder={selectedTxType === "presale" ? "—" : "不限"}
                  className={INPUT_CLASS}
                  value={selectedTxType === "presale" ? "" : ageRange.max}
                  onChange={(e) => setAgeRange({ ...ageRange, max: e.target.value })}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5 col-span-2 sm:col-span-2 lg:col-span-3">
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

            <div className="col-span-2 sm:col-span-3 lg:col-span-1">
              <button
                type="submit"
                disabled={isSearching}
                className="flex h-9 w-full items-center justify-center gap-1.5 rounded bg-[#1D4ED8] px-3 text-sm font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-60 transition-colors"
              >
                <MagnifyingGlassIcon className="h-4 w-4" />
                {isSearching ? "查詢中" : "查詢"}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <fieldset className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
              <legend className="sr-only">建物型態</legend>
              <span className="text-xs text-[#64748B]">建物型態：</span>
              {BUILDING_TYPES.map((type) => {
                const checked = selectedTypes.includes(type);
                return (
                  <label
                    key={type}
                    className={`inline-flex items-center gap-1.5 text-xs cursor-pointer select-none ${
                      checked ? "font-semibold text-[#1D4ED8]" : "text-[#475569] hover:text-[#111827]"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => handleTypeChange(type, e.target.checked)}
                      className="h-3.5 w-3.5 rounded accent-[#1D4ED8]"
                    />
                    <span>{type}</span>
                  </label>
                );
              })}
            </fieldset>

            {hasPendingFilterChanges && !isSearching && (
              <span className="text-xs font-semibold text-[#B91C1C]">
                篩選已變更，請按「查詢」更新
              </span>
            )}
          </div>
        </form>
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
            className="rounded border border-[#DC2626] bg-white px-2.5 py-1 font-semibold text-[#B91C1C] hover:bg-[#FEE2E2]"
          >
            重新載入
          </button>
        </div>
      )}

      {/* 2. 緊湊 6 指標數據條（拆車位均價與中位數並列，一眼判讀偏態） */}
      <section aria-label="核心統計指標" className="rounded border border-[#E2E8F0] bg-white">
        <dl className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6">
          <div className="p-3.5 border-b lg:border-b-0 border-r border-[#E2E8F0]">
            <dt className="text-xs text-[#64748B]">平均單價（拆車位）</dt>
            <dd className="mt-1 text-xl font-bold text-[#111827] tabular-nums">
              {stats.avg_price?.toLocaleString() || 0}{" "}
              <span className="text-xs font-normal text-[#64748B]">萬/坪</span>
            </dd>
          </div>
          <div className="p-3.5 border-b lg:border-b-0 sm:border-r border-[#E2E8F0]">
            <dt className="text-xs text-[#64748B]">中位單價（拆車位）</dt>
            <dd className="mt-1 text-xl font-bold text-[#1D4ED8] tabular-nums">
              {stats.median_price?.toLocaleString() || 0}{" "}
              <span className="text-xs font-normal text-[#64748B]">萬/坪</span>
            </dd>
          </div>
          <div className="p-3.5 border-b lg:border-b-0 border-r sm:border-r-0 lg:border-r border-[#E2E8F0]">
            <dt className="text-xs text-[#64748B]">成交件數</dt>
            <dd className="mt-1 text-xl font-bold text-[#111827] tabular-nums">
              {stats.total_count?.toLocaleString() || 0}{" "}
              <span className="text-xs font-normal text-[#64748B]">筆</span>
            </dd>
          </div>
          <div className="p-3.5 border-b sm:border-b-0 sm:border-r border-[#E2E8F0]">
            <dt className="text-xs text-[#64748B]">總成交金額</dt>
            <dd className="mt-1 text-xl font-bold text-[#111827] tabular-nums">
              {Number(stats.total_amount_yi || 0).toLocaleString()}{" "}
              <span className="text-xs font-normal text-[#64748B]">億</span>
            </dd>
          </div>
          <div className="p-3.5 border-r border-[#E2E8F0]">
            <dt className="text-xs text-[#64748B]">平均坪數（純屋）</dt>
            <dd className="mt-1 text-xl font-bold text-[#111827] tabular-nums">
              {stats.avg_pings || 0}{" "}
              <span className="text-xs font-normal text-[#64748B]">坪</span>
            </dd>
          </div>
          <div className="p-3.5">
            <dt className="text-xs text-[#64748B]">平均成屋屋齡</dt>
            <dd className="mt-1 text-xl font-bold text-[#111827] tabular-nums">
              {activeFilters.txType === "presale"
                ? "預售屋"
                : stats.avg_age
                ? `${Number(stats.avg_age).toFixed(1)} 年`
                : "—"}
            </dd>
          </div>
        </dl>
      </section>

      {/* 3. 主工作區：左 9 欄圖表／熱力圖 ｜ 右 3 欄供給快訊 ＋ 獨立收合房貸試算 */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 min-w-0 items-start">
        <section
          aria-label="價量走勢與區域熱力圖"
          className="lg:col-span-9 min-w-0 rounded border border-[#E2E8F0] bg-white p-4 flex flex-col"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] pb-3">
            <div className="flex flex-wrap items-baseline gap-2 min-w-0">
              <h2 className="text-base font-bold text-[#111827]">
                {viewMode === "chart" ? `${activeScopeTitle} 季度單價與成交量` : `${activeFilters.city} 行政區熱力圖`}
              </h2>
              <span className="text-xs text-[#64748B]">
                {viewMode === "chart" ? "依實際交易季統計" : "以縣市均價／均量為 100%"}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex rounded border border-[#CBD5E1] bg-[#F8FAFC] p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setViewMode("chart")}
                  className={`rounded-sm px-3 py-1 font-semibold transition-colors ${
                    viewMode === "chart"
                      ? "bg-[#1D4ED8] text-white"
                      : "text-[#475569] hover:text-[#111827]"
                  }`}
                >
                  走勢圖
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("map")}
                  className={`rounded-sm px-3 py-1 font-semibold transition-colors ${
                    viewMode === "map"
                      ? "bg-[#1D4ED8] text-white"
                      : "text-[#475569] hover:text-[#111827]"
                  }`}
                >
                  熱力圖
                </button>
              </div>

              {viewMode === "chart" && (
                <label className="inline-flex items-center gap-1.5 text-xs text-[#475569] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={showForecast}
                    onChange={(e) => setShowForecast(e.target.checked)}
                    className="h-3.5 w-3.5 accent-[#1D4ED8]"
                  />
                  <span>未來 4 季推估</span>
                </label>
              )}

              {viewMode === "map" && (
                <div className="inline-flex rounded border border-[#CBD5E1] bg-[#F8FAFC] p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setMapMode("price")}
                    className={`rounded-sm px-2.5 py-1 font-semibold ${
                      mapMode === "price" ? "bg-[#111827] text-white" : "text-[#475569] hover:text-[#111827]"
                    }`}
                  >
                    價格強度 %
                  </button>
                  <button
                    type="button"
                    onClick={() => setMapMode("volume")}
                    className={`rounded-sm px-2.5 py-1 font-semibold ${
                      mapMode === "volume" ? "bg-[#111827] text-white" : "text-[#475569] hover:text-[#111827]"
                    }`}
                  >
                    成交熱度 %
                  </button>
                </div>
              )}
            </div>
          </div>

          {viewMode === "chart" && showForecast && (
            <div className="border-b border-[#F1F5F9] bg-[#F8FAFC] -mx-4 px-4 py-2 text-xs text-[#475569] flex flex-wrap items-center justify-between gap-2 tabular-nums">
              {isForecastLoading ? (
                <span>計算趨勢推估中...</span>
              ) : forecastData?.available ? (
                <>
                  <div>
                    <span
                      className={`font-bold ${
                        forecastData.expected_change_pct <= -2.0
                          ? "text-[#1D4ED8]"
                          : forecastData.expected_change_pct >= 2.0
                          ? "text-[#B91C1C]"
                          : "text-[#334155]"
                      }`}
                    >
                      {forecastData.trend_direction}
                    </span>
                    <span className="mx-2 text-[#CBD5E1]">|</span>
                    <span>
                      {forecastData.forecast[forecastData.forecast.length - 1]?.label} 推估{" "}
                      <strong className="text-[#111827]">{forecastData.final_predicted_price} 萬/坪</strong>
                      （{forecastData.expected_change_pct >= 0 ? "+" : ""}
                      {forecastData.expected_change_pct}%）
                    </span>
                  </div>
                  <span className="text-[#64748B]">
                    {forecastData.backtest_horizon || 4}季滾動回測 MAPE {forecastData.backtest_mape}%
                    {forecastData.excluded_partial_quarter ? ` · 已略過未滿季 ${forecastData.excluded_partial_quarter}` : ""}
                    {" "}· 純歷史價量（不含利率／政策）
                  </span>
                </>
              ) : (
                <span className="text-[#64748B]">{forecastData?.reason || "歷史季數不足，暫無推估"}</span>
              )}
            </div>
          )}

          <div className="mt-3 h-[420px] sm:h-[490px] lg:h-[530px] min-w-0">
            {viewMode === "chart" ? (
              trendData.length > 0 ? (
                <EChartsBox key="trend-chart" option={trendOption} style={{ height: "100%", width: "100%" }} notMerge={true} />
              ) : (
                <div className="flex h-full items-center justify-center rounded border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-4 text-sm text-[#64748B]">
                  查無符合條件的走勢資料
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
              <div className="flex h-full flex-col items-center justify-center gap-2.5 rounded border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-4 text-center">
                <p className="text-sm font-semibold text-[#111827]">{mapLoadError}</p>
                <button
                  type="button"
                  onClick={() => setMapRetryKey((k) => k + 1)}
                  className="rounded bg-[#1D4ED8] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#1E40AF]"
                >
                  重試
                </button>
              </div>
            ) : (
              <div className="flex h-full items-center justify-center rounded border border-dashed border-[#CBD5E1] bg-[#F8FAFC] text-sm text-[#64748B]">
                載入 {activeFilters.city} 地圖中...
              </div>
            )}
          </div>
        </section>

        {/* 右 3 欄：區域官方供給快訊 ＋ 獨立收合房貸試算 */}
        <aside aria-label="供給統計與房貸試算" className="lg:col-span-3 min-w-0 flex flex-col gap-4">
          <div className="rounded border border-[#E2E8F0] bg-white">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5">
              <h3 className="text-xs font-bold text-[#111827]">新成屋與空屋（{activeScopeTitle}）</h3>
              <Link
                to="/dashboard/risk-watch#supply-section"
                className="text-xs font-semibold text-[#1D4ED8] hover:underline"
              >
                走勢 →
              </Link>
            </div>

            <div className="divide-y divide-[#E2E8F0]">
              <div className="px-3.5 py-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#475569]">待售新成屋</span>
                  <span className="text-[#64748B] tabular-nums">{nbInfo?.period_label || "—"}</span>
                </div>
                {isSupplyLoading ? (
                  <p className="mt-1 text-xs text-[#64748B]">載入中...</p>
                ) : nbInfo ? (
                  <div className="mt-1 flex items-baseline justify-between tabular-nums">
                    <span className="text-lg font-bold text-[#111827]">
                      {nbInfo.unsold_count.toLocaleString()}{" "}
                      <span className="text-xs font-normal text-[#64748B]">宅</span>
                    </span>
                    {nbInfo.qoq_pct !== null && (
                      <span className={`text-xs font-semibold ${nbInfo.qoq_pct > 0 ? "text-[#B91C1C]" : "text-[#475569]"}`}>
                        季 {nbInfo.qoq_pct > 0 ? `+${nbInfo.qoq_pct}%` : `${nbInfo.qoq_pct}%`}
                      </span>
                    )}
                  </div>
                ) : (
                  <p className="mt-1 text-xs text-[#64748B]">無紀錄</p>
                )}
              </div>

              <div className="px-3.5 py-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#475569]">低度使用空屋</span>
                  <span className="text-[#64748B] tabular-nums">{vcInfo?.period_label || "—"}</span>
                </div>
                {isSupplyLoading ? (
                  <p className="mt-1 text-xs text-[#64748B]">載入中...</p>
                ) : vcInfo ? (
                  <div className="mt-1 flex items-baseline justify-between tabular-nums">
                    <span className="text-lg font-bold text-[#111827]">
                      {vcInfo.vacant_count.toLocaleString()}{" "}
                      <span className="text-xs font-normal text-[#64748B]">宅</span>
                    </span>
                    <span className="text-sm font-bold text-[#B91C1C]">
                      {vcInfo.vacant_rate != null ? `${vcInfo.vacant_rate}%` : "—"}
                      {vcInfo.rate_delta_pp !== null && (
                        <span className="ml-1 text-xs font-normal text-[#64748B]">
                          ({vcInfo.rate_delta_pp > 0 ? `+${vcInfo.rate_delta_pp}` : vcInfo.rate_delta_pp}pp)
                        </span>
                      )}
                    </span>
                  </div>
                ) : (
                  <p className="mt-1 text-xs text-[#64748B]">無紀錄</p>
                )}
              </div>
            </div>

            <div className="border-t border-[#F1F5F9] px-3.5 py-2 text-xs text-[#64748B]">
              內政部不動產資訊平台第二版口徑
            </div>
          </div>

          {/* 獨立收合房貸試算（不影響上方查詢條件） */}
          <div className="rounded border border-[#E2E8F0] bg-white">
            <button
              type="button"
              role="switch"
              aria-checked={showMortgageCalc}
              aria-label="切換顯示房貸試算工具"
              onClick={() => setShowMortgageCalc((prev) => !prev)}
              className="flex w-full items-center justify-between px-3.5 py-3 text-left hover:bg-[#F8FAFC] transition-colors cursor-pointer"
            >
              <div>
                <h3 className="text-sm font-bold text-[#111827]">房貸試算</h3>
                <p className="text-xs text-[#64748B]">獨立工具，不影響查詢</p>
              </div>
              <span className="inline-flex items-center gap-1 rounded border border-[#CBD5E1] bg-white px-2 py-1 text-xs font-semibold text-[#334155]">
                {showMortgageCalc ? "收合" : "展開"}
                <ChevronDownIcon className={`h-3.5 w-3.5 transition-transform ${showMortgageCalc ? "rotate-180" : ""}`} />
              </span>
            </button>

            {showMortgageCalc && (
              <div className="border-t border-[#E2E8F0] p-3.5 flex flex-col gap-2.5">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="m-unit-price" className={LABEL_CLASS}>單價 (萬/坪)</label>
                    <input
                      id="m-unit-price"
                      type="number"
                      step="0.1"
                      className={INPUT_CLASS}
                      value={mortgageInput.unitPrice}
                      onChange={(e) => setMortgageInput((prev) => ({ ...prev, unitPrice: parseFloat(e.target.value) || 0 }))}
                    />
                  </div>
                  <div>
                    <label htmlFor="m-pings" className={LABEL_CLASS}>坪數</label>
                    <input
                      id="m-pings"
                      type="number"
                      className={INPUT_CLASS}
                      value={mortgageInput.pings}
                      onChange={(e) => setMortgageInput((prev) => ({ ...prev, pings: parseFloat(e.target.value) || 0 }))}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="m-parking" className={LABEL_CLASS}>車位 (萬)</label>
                    <input
                      id="m-parking"
                      type="number"
                      className={INPUT_CLASS}
                      value={mortgageInput.parkingPrice}
                      onChange={(e) => setMortgageInput((prev) => ({ ...prev, parkingPrice: parseFloat(e.target.value) || 0 }))}
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label htmlFor="m-down" className="text-xs font-medium text-[#475569]">自備 (萬)</label>
                      {mortgageInput.downPayment <= minDownPaymentWan && (
                        <span className="text-xs font-semibold text-[#B91C1C] tabular-nums">
                          ≥{Math.round(minDownPaymentWan)}
                        </span>
                      )}
                    </div>
                    <input
                      id="m-down"
                      type="number"
                      className={INPUT_CLASS}
                      value={mortgageInput.downPayment}
                      onChange={(e) => setMortgageInput((prev) => ({ ...prev, downPayment: parseFloat(e.target.value) || 0 }))}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="m-ltv" className={LABEL_CLASS}>成數 (%)</label>
                    <input id="m-ltv" type="number" disabled className={INPUT_CLASS} value={loanPct.toFixed(1)} />
                  </div>
                  <div>
                    <label htmlFor="m-rate" className={LABEL_CLASS}>年利率 (%)</label>
                    <input
                      id="m-rate"
                      type="number"
                      step="0.1"
                      className={INPUT_CLASS}
                      value={loanConfig.rate}
                      onChange={(e) => setLoanConfig((prev) => ({ ...prev, rate: parseFloat(e.target.value) || 0 }))}
                    />
                  </div>
                </div>

                <div className="mt-1 rounded border border-[#BFDBFE] bg-[#EFF6FF] p-3 tabular-nums">
                  <div className="flex items-center justify-between border-b border-[#BFDBFE] pb-1.5 text-xs">
                    <span className="text-[#1E40AF]">預估總價</span>
                    <span className="font-bold text-[#1E3A8A]">{Math.round(estimatedTotalPriceWan).toLocaleString()} 萬</span>
                  </div>
                  <div className="pt-2">
                    <p className="text-xs text-[#1E40AF]">30 年本息均攤月付</p>
                    <p className="mt-0.5 text-xl font-bold text-[#1D4ED8]">
                      NT$ {monthlyPayment.toLocaleString()}
                      <span className="ml-1 text-xs font-normal text-[#475569]">/月</span>
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* 4. 成交明細表 */}
      <section aria-label="成交明細" className="min-w-0 rounded border border-[#E2E8F0] bg-white">
        <div className="flex flex-col justify-between gap-3 border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 sm:flex-row sm:items-center">
          <div className="flex flex-wrap items-baseline gap-2 min-w-0">
            <h2 className="text-base font-bold text-[#111827]">成交明細</h2>
            <span className="text-xs text-[#64748B] tabular-nums">
              {stats.total_count > detailList.length && detailList.length > 0
                ? `顯示最新 ${detailList.length.toLocaleString()} 筆（總計 ${stats.total_count.toLocaleString()} 筆）`
                : `共 ${detailList.length.toLocaleString()} 筆`}
            </span>
          </div>

          <div className="relative w-full sm:w-64">
            <MagnifyingGlassIcon className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
            <input
              type="text"
              aria-label="搜尋路名或地址"
              placeholder="搜尋路名或地址..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
              className="h-8 w-full rounded border border-[#CBD5E1] bg-white pl-8 pr-2.5 text-xs text-[#111827] placeholder:text-[#64748B] focus:border-[#1D4ED8] focus:outline-none"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px] table-auto text-left text-[13px]">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold text-[#475569]">
                <th className="py-2.5 px-3.5">交易日期</th>
                <th className="py-2.5 px-3.5">地址</th>
                <th className="py-2.5 px-3.5">型態</th>
                <th className="py-2.5 px-3.5">屋齡</th>
                <th className="py-2.5 px-3.5 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort("total_price")}
                    className="inline-flex items-center gap-1 font-semibold text-[#475569] hover:text-[#1D4ED8]"
                  >
                    總價 (元)
                    <ArrowsUpDownIcon className={`h-3.5 w-3.5 ${sortConfig.key === "total_price" ? "text-[#1D4ED8]" : "text-[#94A3B8]"}`} />
                  </button>
                </th>
                <th className="py-2.5 px-3.5 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort("unit_price_per_ping")}
                    className="inline-flex items-center gap-1 font-semibold text-[#475569] hover:text-[#1D4ED8]"
                  >
                    單價 (萬/坪)
                    <ArrowsUpDownIcon className={`h-3.5 w-3.5 ${sortConfig.key === "unit_price_per_ping" ? "text-[#1D4ED8]" : "text-[#94A3B8]"}`} />
                  </button>
                </th>
                <th className="py-2.5 px-3.5 text-right">坪數</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {currentItems.length > 0 ? (
                currentItems.map((item, idx) => {
                  const isLowPrice =
                    !item.has_unsplit_berth &&
                    item.unit_price_per_ping &&
                    stats.avg_price &&
                    item.unit_price_per_ping < stats.avg_price * 0.7;
                  const rowKey =
                    item.serial_number ||
                    `${item.transaction_western_date}-${item.address}-${item.total_price}-${idx}`;
                  return (
                    <tr key={rowKey} className="hover:bg-[#F8FAFC] transition-colors">
                      <td className="py-2.5 px-3.5 text-[#475569] tabular-nums whitespace-nowrap">
                        {item.transaction_western_date}
                      </td>
                      <td className="py-2.5 px-3.5 font-medium text-[#111827]">
                        <span>{item.address}</span>
                        {item.is_presale && (
                          <span className="ml-2 text-xs font-semibold text-[#1D4ED8]">[預售]</span>
                        )}
                        {item.has_unsplit_berth && (
                          <span className="ml-2 text-xs text-[#64748B]">[未拆車位]</span>
                        )}
                        {isLowPrice && (
                          <span className="ml-2 text-xs font-semibold text-[#B91C1C]">[低於均價3成]</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3.5 text-[#475569] whitespace-nowrap">{item.building_state}</td>
                      <td className="py-2.5 px-3.5 text-[#475569] tabular-nums whitespace-nowrap">
                        {item.is_presale
                          ? "預售"
                          : item.building_age_at_transaction != null
                          ? `${item.building_age_at_transaction} 年`
                          : "—"}
                      </td>
                      <td className="py-2.5 px-3.5 text-right font-semibold text-[#B91C1C] tabular-nums whitespace-nowrap">
                        {item.total_price?.toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3.5 text-right font-bold text-[#111827] tabular-nums whitespace-nowrap">
                        {item.unit_price_per_ping?.toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3.5 text-right text-[#475569] tabular-nums whitespace-nowrap">
                        {item.building_pings} 坪
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan="7" className="px-4 py-12 text-center text-sm text-[#64748B]">
                    查無符合條件的成交紀錄
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] px-4 py-2.5 text-xs text-[#475569]">
            <span className="tabular-nums">
              第 {indexOfFirstItem + 1}–{Math.min(indexOfLastItem, sortedData.length)} 筆，共 {sortedData.length.toLocaleString()} 筆
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="inline-flex items-center gap-1 rounded border border-[#CBD5E1] bg-white px-2.5 py-1 font-medium text-[#111827] hover:bg-[#F8FAFC] disabled:opacity-40"
              >
                <ChevronLeftIcon className="h-3.5 w-3.5" /> 上一頁
              </button>
              <span className="font-semibold text-[#111827] tabular-nums">
                {currentPage} / {totalPages}
              </span>
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="inline-flex items-center gap-1 rounded border border-[#CBD5E1] bg-white px-2.5 py-1 font-medium text-[#111827] hover:bg-[#F8FAFC] disabled:opacity-40"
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
