import React, { useState, useEffect, useRef } from "react";
import {
  Typography,
  Card,
  CardBody,
  Checkbox,
  Input,
  Button,
} from "@material-tailwind/react";
import {
  CurrencyDollarIcon,
  ChartBarIcon,
  HomeModernIcon,
  BanknotesIcon,
  ClockIcon,
  MagnifyingGlassIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ArrowsUpDownIcon,
  SparklesIcon,
  CalculatorIcon,
} from "@heroicons/react/24/solid";
import { StatisticsCard, AiValuationCard } from "@/widgets/cards";
// 待需要顯示廣告時再取消註解啟用：
// import { AdPopupModal, AdBanner } from "@/widgets/layout";
import axios from "axios";

const API_BASE_URL = import.meta.env.VITE_API_URL || '';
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

  // 將陣列攤平，產生 building_types=大樓&building_types=透天 的格式
  if (filters.types?.length > 0) {
    filters.types.forEach((type) => params.append("building_types", type));
  }

  return params;
};

import ReactECharts from "echarts-for-react";
import * as echarts from "echarts";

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

  // UI 表單草稿狀態（使用者調整時不直接觸發數據 API）
  const [selectedCity, setSelectedCity] = useState("臺南市");
  const [districts, setDistricts] = useState([]);
  const [selectedDistrict, setSelectedDistrict] = useState("all");

  const [selectedTypes, setSelectedTypes] = useState([]);
  const [ageRange, setAgeRange] = useState({ min: "", max: "" });
  const [dateRange, setDateRange] = useState(() => ({ ...defaultDateRange }));

  // 實際生效的查詢條件（預設：臺南市、全部行政區、2022-01 至當前季度；點擊「執行查詢」才更新）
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
  // 2. 數據狀態與進階列表狀態 (新增搜尋、排序、分頁)
  // ==========================================
  const [stats, setStats] = useState({
    total_count: 0,
    avg_price: 0,
    avg_pings: 0,
    total_amount_yi: 0,
    avg_age: 0,
  });
  const [trendData, setTrendData] = useState([]);
  const [showForecast, setShowForecast] = useState(true);
  const [forecastData, setForecastData] = useState(null);
  const [isForecastLoading, setIsForecastLoading] = useState(false);
  const [detailList, setDetailList] = useState([]);

  // 新增：列表功能狀態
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
  // 3. 房貸試算連動狀態（移至右欄卡片下方並預設收合）
  // ==========================================
  const [showMortgageCalc, setShowMortgageCalc] = useState(false);
  const mortgageCardRef = useRef(null);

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
  // 4. 初始化與副作用 (Side Effects)
  // ==========================================
  useEffect(() => {
    const handleResize = () => {
      setIsMobileViewport(window.innerWidth < 640);
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // 按需載入單一縣市簡化地圖圖資（僅 4~65 KB，大幅加速手機載入並省頻寬）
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

  // ==========================================
  // A-3. 抓取熱力圖數據 (延遲載入拆分 - 3，依賴 activeFilters)
  // ==========================================
  useEffect(() => {
    if (viewMode !== "map" || !activeFilters.city) return;

    let isCancelled = false;
    const params = buildFilterParams(activeFilters);
    params.append("mode", mapMode); // 額外加入 map 專屬參數

    api.get("/api/map-data", { params })
      .then((res) => {
        if (isCancelled) return;
        const normalizedData = res.data.map((item) => ({
          ...item,
          name: item.name.replace(/臺/g, "台"),
        }));
        setMapData(normalizedData);
      })
      .catch((err) => console.error("地圖 API 失敗:", err));

    return () => {
      isCancelled = true;
    };
  }, [activeFilters, mapMode, viewMode]);

  // 縣市變更時即時更新行政區選單（不觸發統計／明細／走勢／地圖查詢）
  useEffect(() => {
    let isCancelled = false;
    if (selectedCity) {
      api.get(`/api/districts`, { params: { city: selectedCity } })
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

  // ==========================================
  // C. 核心數據抓取 (延遲載入拆分 - 1. 常駐查詢，依賴 activeFilters)
  // ==========================================
  useEffect(() => {
    let isCancelled = false;
    const params = buildFilterParams(activeFilters);

    setIsSearching(true);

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

    Promise.allSettled([statsRequest, transactionsRequest]).finally(() => {
      if (!isCancelled) setIsSearching(false);
    });

    return () => {
      isCancelled = true;
    };
  }, [activeFilters]);

  // ==========================================
  // C-1. 獨立查詢：走勢圖 (延遲載入拆分 - 2，依賴 activeFilters)
  // ==========================================
  useEffect(() => {
    if (viewMode !== "chart") return;

    let isCancelled = false;
    const params = buildFilterParams(activeFilters);

    api.get("/api/trends", { params })
      .then((res) => {
        if (!isCancelled) setTrendData(res.data);
      })
      .catch((err) => console.error("獲取走勢資料失敗:", err));

    return () => {
      isCancelled = true;
    };
  }, [activeFilters, viewMode]);

  // ==========================================
  // C-2. 機器學習未來 4 季走勢預測 (依賴 activeFilters)
  // ==========================================
  useEffect(() => {
    if (viewMode !== "chart" || !showForecast) return;

    let isCancelled = false;
    const params = buildFilterParams(activeFilters);
    params.append("horizon", "4");

    setIsForecastLoading(true);
    setForecastData(null);

    api
      .get("/api/ml/forecast", { params })
      .then((res) => {
        if (!isCancelled) setForecastData(res.data);
      })
      .catch((err) => {
        console.error("獲取 AI 趨勢預測失敗:", err);
        if (!isCancelled) setForecastData(null);
      })
      .finally(() => {
        if (!isCancelled) setIsForecastLoading(false);
      });

    return () => {
      isCancelled = true;
    };
  }, [activeFilters, viewMode, showForecast]);

  const handleApplyAiToMortgage = ({ unitPrice, pings, parkingPrice }) => {
    const newTotal = unitPrice * pings + parkingPrice;
    setMortgageInput({
      unitPrice,
      pings,
      parkingPrice,
      downPayment: Number((newTotal * 0.2).toFixed(1)),
    });
    setShowMortgageCalc(true);
    setTimeout(() => {
      mortgageCardRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 80);
  };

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
  // 💡 5. 進階列表處理邏輯 (搜尋 -> 排序 -> 分頁)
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
  // 6. ECharts 配置（價量分離上下雙圖：上區專注單價與預測，下區呈現真實成交量，消除右側 Y 軸視覺干擾）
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
    if (hasValidForecast) {
      legendData.push("模型預測單價");
    }
    legendData.push(`${districtName}交易量`);

    const series = [
      {
        name: `${districtName}單價`,
        type: "line",
        xAxisIndex: 0,
        yAxisIndex: 0,
        data: [...trendData.map((d) => d.district_avg), ...forecastPad],
        smooth: true,
        symbolSize: 6,
        lineStyle: { width: 3, type: "solid", color: "#2196F3" },
        itemStyle: { color: "#2196F3" },
      },
      {
        name: `${cityName}單價`,
        type: "line",
        xAxisIndex: 0,
        yAxisIndex: 0,
        data: [...trendData.map((d) => d.city_avg), ...forecastPad],
        smooth: true,
        symbolSize: 6,
        lineStyle: { width: 2, type: "dashed", color: "#F44336" },
        itemStyle: { color: "#F44336" },
      },
      {
        name: `${districtName}交易量`,
        type: "bar",
        xAxisIndex: 1,
        yAxisIndex: 1,
        data: [...trendData.map((d) => d.district_volume), ...forecastPad],
        barMaxWidth: 30,
        itemStyle: {
          color: "rgba(96, 165, 250, 0.55)",
          borderRadius: [4, 4, 0, 0],
        },
      },
    ];

    if (hasValidForecast && lastActualPrice != null) {
      const preNulls = Array(Math.max(0, trendData.length - 1)).fill(null);

      // 80% 信賴區間帶（利用 ECharts 堆疊面積繪製下界 + 差值帶）
      series.push(
        {
          name: "__band_lower",
          type: "line",
          xAxisIndex: 0,
          yAxisIndex: 0,
          stack: "ai-confidence-band",
          data: [...preNulls, lastActualPrice, ...forecastPoints.map((p) => p.lower_bound)],
          smooth: true,
          symbol: "none",
          silent: true,
          lineStyle: { opacity: 0 },
          areaStyle: { opacity: 0 },
          tooltip: { show: false },
        },
        {
          name: "__band_upper",
          type: "line",
          xAxisIndex: 0,
          yAxisIndex: 0,
          stack: "ai-confidence-band",
          data: [
            ...preNulls,
            0,
            ...forecastPoints.map((p) => Number((p.upper_bound - p.lower_bound).toFixed(2))),
          ],
          smooth: true,
          symbol: "none",
          silent: true,
          lineStyle: { opacity: 0 },
          areaStyle: { color: "rgba(124, 58, 237, 0.14)" },
          tooltip: { show: false },
        },
        {
          name: "模型預測單價",
          type: "line",
          xAxisIndex: 0,
          yAxisIndex: 0,
          data: [...preNulls, lastActualPrice, ...forecastPoints.map((p) => p.predicted_price)],
          smooth: true,
          symbol: "diamond",
          symbolSize: 7,
          lineStyle: { width: 3, type: "dashed", color: "#7C3AED" },
          itemStyle: { color: "#7C3AED" },
        }
      );
    }

    const formatCompactVolume = (val) => {
      if (val >= 10000) return `${(val / 10000).toFixed(1)}萬`;
      if (val >= 1000) return `${(val / 1000).toFixed(val % 1000 === 0 ? 0 : 1)}k`;
      return `${val}`;
    };

    return {
      axisPointer: {
        link: [{ xAxisIndex: "all" }],
      },
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "cross" },
        formatter: (params) => {
          if (!params || params.length === 0) return "";
          const axisLabel = params[0].name;
          const isForecastQuarter = Boolean(forecastByLabel[axisLabel]);
          let res = `<div style="font-weight:bold;margin-bottom:4px;border-bottom:1px solid #ccc;padding-bottom:4px;">${axisLabel}${
            isForecastQuarter ? ' <span style="color:#7C3AED;">(模型預測)</span>' : ""
          }</div>`;

          const seen = new Set();
          params.forEach((p) => {
            if (!p.seriesName || p.seriesName.startsWith("__band_") || p.value == null) return;
            if (seen.has(p.seriesName)) return;
            seen.add(p.seriesName);
            if (!isForecastQuarter && p.seriesName === "模型預測單價") return;
            const unit = p.seriesType === "bar" ? "筆" : "萬/坪";
            const displayVal = p.seriesType === "bar" ? Number(p.value).toLocaleString() : p.value;
            res += `${p.marker} ${p.seriesName}: <span style="font-weight:bold;">${displayVal} ${unit}</span><br/>`;
          });

          if (isForecastQuarter) {
            const fp = forecastByLabel[axisLabel];
            res += `<div style="margin-top:4px;color:#6D28D9;font-size:12px;">80% 預測區間：<b>${fp.lower_bound} ~ ${fp.upper_bound} 萬/坪</b></div>`;
          }

          return res;
        },
      },
      legend: {
        type: "scroll",
        data: legendData,
        bottom: 0,
        itemGap: isMobileViewport ? 10 : 14,
        textStyle: { fontSize: isMobileViewport ? 11 : 12, color: "#475569" },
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
          axisLine: { lineStyle: { color: "#cbd5e1" } },
          axisTick: { show: false },
          axisLabel: { show: false },
        },
        {
          type: "category",
          gridIndex: 1,
          data: allLabels,
          axisLine: { lineStyle: { color: "#cbd5e1" } },
          axisLabel: { color: "#64748b", fontSize: isMobileViewport ? 10 : 11 },
          axisPointer: { type: "shadow" },
        },
      ],
      yAxis: [
        {
          type: "value",
          gridIndex: 0,
          name: "單價 (萬/坪)",
          nameTextStyle: { color: "#64748b", fontSize: isMobileViewport ? 10 : 11, padding: [0, 0, 4, 0] },
          axisLabel: { color: "#64748b", fontSize: isMobileViewport ? 10 : 11 },
          splitLine: { lineStyle: { color: "#f1f5f9" } },
        },
        {
          type: "value",
          gridIndex: 1,
          name: "成交量 (筆)",
          nameTextStyle: { color: "#94a3b8", fontSize: isMobileViewport ? 10 : 11, padding: [0, 0, 2, 0] },
          splitNumber: 2,
          axisLabel: {
            color: "#94a3b8",
            fontSize: isMobileViewport ? 10 : 11,
            formatter: formatCompactVolume,
          },
          splitLine: { lineStyle: { color: "#f8fafc" } },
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
        formatter: (params) => {
          if (!params.data) return `<div><b>${params.name}</b><br/>無成交資料</div>`;
          return `
          <div>
            <div style="font-weight:bold;font-size:14px;">${params.name}</div>
            <div style="margin-top:6px;">${isPriceMode ? "價格強度" : "成交熱度"}：<b>${params.value}%</b></div>
            <div style="margin-top:4px;">成交筆數：<b>${params.data.actual_count}</b></div>
          </div>`;
        },
      },
      visualMap: {
        min: mapMode === "price" ? 70 : 50,
        max: mapMode === "price" ? 130 : 200,
        orient: isMobileViewport ? "horizontal" : "vertical",
        left: isMobileViewport ? "center" : "left",
        bottom: isMobileViewport ? 6 : 20,
        itemWidth: isMobileViewport ? 12 : 18,
        itemHeight: isMobileViewport ? 100 : 130,
        calculable: !isMobileViewport,
        text: ["熱", "冷"],
        inRange: { color: ["#3b82f6", "#93c5fd", "#dbeafe", "#f8fafc", "#fee2e2", "#fca5a5", "#ef4444"] },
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
            fontSize: isMobileViewport ? 9 : 10,
            color: "#1e293b",
            formatter: (params) => (params.name || "").replace(stdCity, ""),
          },
          itemStyle: { borderColor: "#94a3b8", borderWidth: 0.8, areaColor: "#f1f5f9" },
          emphasis: { label: { color: "#111", fontWeight: "bold" }, itemStyle: { borderColor: "#222", borderWidth: 2 } },
          data: mapData,
        },
      ],
    };
  };

  return (
    <div className="mt-4 sm:mt-8 flex flex-col gap-5 sm:gap-8 min-w-0">
      {/* 頂部三欄位佈局 */}
      <div className="grid grid-cols-1 gap-5 sm:gap-6 md:grid-cols-12 min-w-0">
        {/* === 左欄：區域與交易條件篩選 === */}
        <div className="md:col-span-3 min-w-0">
          <Card className="h-fit">
            <CardBody className="p-4 sm:p-6 flex flex-col gap-5 sm:gap-6">
              <form onSubmit={handleSearchSubmit} className="flex flex-col gap-6">
                <div>
                  <Typography variant="h6" color="blue-gray" className="mb-4">區域搜尋</Typography>
                  <div className="flex flex-col gap-4">
                    <div className="w-full">
                      <label className="block text-xs font-bold text-blue-gray-500 mb-1 uppercase">選擇縣市</label>
                      <select
                        className="w-full h-11 px-3 border border-blue-gray-200 rounded-lg text-sm text-blue-gray-700 bg-white focus:border-gray-900 focus:outline-none transition-all cursor-pointer"
                        value={selectedCity}
                        onChange={(e) => handleCityChange(e.target.value)}
                      >
                        {cities.map((c) => <option key={c} value={c}>{c}</option>)}
                      </select>
                    </div>
                    <div className="w-full">
                      <label className="block text-xs font-bold text-blue-gray-500 mb-1 uppercase">選擇行政區</label>
                      <select
                        className="w-full h-11 px-3 border border-blue-gray-200 rounded-lg text-sm text-blue-gray-700 bg-white focus:border-gray-900 focus:outline-none transition-all cursor-pointer"
                        value={selectedDistrict}
                        onChange={(e) => setSelectedDistrict(e.target.value)}
                      >
                        <option value="all">全部行政區</option>
                        {districts.map((d) => <option key={d.trim()} value={d.trim()}>{d.trim()}</option>)}
                      </select>
                    </div>
                  </div>
                </div>

                {/* 交易條件篩選 (移除了價格區間，變更排版) */}
                <div>
                  <Typography variant="small" className="font-bold text-blue-gray-500 mb-3 uppercase">
                    交易條件篩選
                  </Typography>
                  <div className="grid grid-cols-2 gap-3 mb-4">
                    <Input label="最短屋齡" type="number" containerProps={{ className: "!min-w-0" }} value={ageRange.min} onChange={(e) => setAgeRange({ ...ageRange, min: e.target.value })} />
                    <Input label="最長屋齡" type="number" containerProps={{ className: "!min-w-0" }} value={ageRange.max} onChange={(e) => setAgeRange({ ...ageRange, max: e.target.value })} />
                  </div>
                  <div className="grid grid-cols-1 2xl:grid-cols-2 gap-3">
                    <Input label="起始月份" type="month" containerProps={{ className: "!min-w-0" }} value={dateRange.min} onChange={(e) => setDateRange({ ...dateRange, min: e.target.value })} />
                    <Input label="結束月份" type="month" containerProps={{ className: "!min-w-0" }} value={dateRange.max} onChange={(e) => setDateRange({ ...dateRange, max: e.target.value })} />
                  </div>
                </div>

                {/* 建物型態 */}
                <div>
                  <Typography variant="small" className="font-bold text-blue-gray-500 mb-2 uppercase">建物型態</Typography>
                  <div className="grid grid-cols-2 gap-1">
                    {["住宅大樓", "華廈", "公寓", "透天厝"].map((type) => (
                      <Checkbox
                        key={type}
                        label={type}
                        checked={selectedTypes.includes(type)}
                        ripple={false}
                        containerProps={{ className: "p-0" }}
                        labelProps={{ className: "text-sm font-medium text-blue-gray-700" }}
                        onChange={(e) => handleTypeChange(type, e.target.checked)}
                      />
                    ))}
                  </div>
                </div>

                {/* 顯式執行查詢按鈕 */}
                <div>
                  <Button
                    type="submit"
                    color="blue"
                    size="lg"
                    fullWidth
                    className="flex items-center justify-center gap-2 text-sm font-bold shadow-md hover:shadow-lg transition-all"
                  >
                    <MagnifyingGlassIcon className="h-4 w-4" />
                    {isSearching ? "查詢中..." : "執行查詢"}
                  </Button>
                  {hasPendingFilterChanges && !isSearching && (
                    <Typography
                      variant="small"
                      className="mt-2 text-center text-xs font-medium text-amber-700"
                    >
                      條件已變更，請點擊「執行查詢」更新數據
                    </Typography>
                  )}
                </div>
              </form>
            </CardBody>
          </Card>
        </div>

        {/* === 中欄：核心視覺化 === */}
        <div className="md:col-span-6 min-w-0">
          <Card className="h-[540px] sm:h-[640px] md:h-[780px]">
            <CardBody className="p-4 sm:p-6 flex flex-col h-full min-w-0">
              <div className="flex flex-col sm:flex-row sm:flex-wrap justify-between items-start gap-3 mb-3 sm:mb-4">
                <div className="min-w-0">
                  <Typography variant="h5" color="blue-gray" className="text-lg sm:text-xl leading-snug">
                    {viewMode === "chart" ? `${activeFilters.city}${activeFilters.district === "all" ? "" : activeFilters.district} 房價強弱走勢` : `${activeFilters.city} 行政區房價熱力分佈`}
                  </Typography>
                  <Typography variant="small" className="text-xs sm:text-sm text-blue-gray-400 font-normal mt-0.5">
                    {viewMode === "chart" ? "對照縣市大盤之相對趨勢與 AI 未來 4 季預測" : "以該縣市篩選均價為 100% 基準之區域強弱分佈"}
                  </Typography>
                </div>
                <div className="flex flex-wrap sm:flex-col items-center sm:items-end justify-between sm:justify-start gap-2 w-full sm:w-auto">
                  <div className="flex bg-blue-gray-100 p-1 rounded-xl">
                    <button onClick={() => setViewMode("chart")} className={`px-4 sm:px-5 py-1.5 sm:py-2 text-xs sm:text-sm font-bold rounded-lg transition-all ${viewMode === "chart" ? "bg-white shadow-md text-blue-500" : "text-gray-600 hover:text-gray-900"}`}>
                      走勢圖
                    </button>
                    <button onClick={() => setViewMode("map")} className={`px-4 sm:px-5 py-1.5 sm:py-2 text-xs sm:text-sm font-bold rounded-lg transition-all ${viewMode === "map" ? "bg-white shadow-md text-blue-500" : "text-gray-600 hover:text-gray-900"}`}>
                      熱力圖
                    </button>
                  </div>
                  {viewMode === "chart" && (
                    <button
                      type="button"
                      onClick={() => setShowForecast((prev) => !prev)}
                      className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-bold rounded-lg border transition-all ${
                        showForecast
                          ? "bg-purple-50 text-purple-700 border-purple-200 shadow-sm"
                          : "bg-gray-50 text-gray-500 border-gray-200 hover:bg-gray-100"
                      }`}
                    >
                      <SparklesIcon className="h-3.5 w-3.5" />
                      AI 未來 4 季預測：{showForecast ? "開啟" : "關閉"}
                    </button>
                  )}
                  {viewMode === "map" && (
                    <div className="flex bg-orange-50 p-1 rounded-lg border border-orange-100">
                      <button onClick={() => setMapMode("price")} className={`px-2.5 sm:px-3 py-1.5 text-[11px] font-bold rounded-md transition-all ${mapMode === "price" ? "bg-orange-500 text-white shadow-sm" : "text-orange-800 hover:bg-orange-100"}`}>
                        價格強度 %
                      </button>
                      <button onClick={() => setMapMode("volume")} className={`px-2.5 sm:px-3 py-1.5 text-[11px] font-bold rounded-md transition-all ${mapMode === "volume" ? "bg-orange-500 text-white shadow-sm" : "text-orange-800 hover:bg-orange-100"}`}>
                        成交熱度 %
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {viewMode === "chart" && showForecast && (
                <div className="mb-4 rounded-xl border border-purple-100 bg-purple-50/60 px-4 py-2.5 text-xs text-purple-900 flex flex-wrap items-center justify-between gap-2">
                  {isForecastLoading ? (
                    <span className="font-medium text-purple-700">AI 時間序列模型運算未來 4 季走勢中...</span>
                  ) : forecastData?.available ? (
                    <>
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full px-2.5 py-0.5 font-bold ${
                            forecastData.expected_change_pct >= 1.5
                              ? "bg-green-100 text-green-800"
                              : forecastData.expected_change_pct <= -1.5
                              ? "bg-amber-100 text-amber-800"
                              : "bg-blue-100 text-blue-800"
                          }`}
                        >
                          {forecastData.trend_direction}
                        </span>
                        <span>
                          預估至 <strong>{forecastData.forecast[forecastData.forecast.length - 1]?.label}</strong>：
                          <strong className="text-purple-800 ml-1">
                            {forecastData.final_predicted_price} 萬/坪
                          </strong>
                          （{forecastData.expected_change_pct >= 0 ? "+" : ""}
                          {forecastData.expected_change_pct}%）
                        </span>
                      </div>
                      <span className="text-[11px] text-purple-700/80">
                        回測誤差 MAPE {forecastData.backtest_mape}% · 參考近 {forecastData.training_quarters} 季
                      </span>
                    </>
                  ) : (
                    <span className="text-purple-700/80">
                      {forecastData?.reason || "歷史季度資料不足，暫無法顯示 AI 趨勢預測"}
                    </span>
                  )}
                </div>
              )}

              <div className="flex-grow min-h-0">
                {viewMode === "chart" ? (
                  trendData.length > 0 ? (
                    <ReactECharts key="trend-chart" option={getTrendOption()} style={{ height: "100%", width: "100%" }} notMerge={true} />
                  ) : (
                    <div className="flex h-full items-center justify-center bg-gray-50 rounded-3xl border-2 border-dashed border-gray-200 p-4 text-center">
                      <Typography color="blue-gray" className="opacity-40 font-bold">暫無篩選範圍內之走勢數據</Typography>
                    </div>
                  )
                ) : isMapLoaded ? (
                  <ReactECharts key={`${currentMapName}_${isMobileViewport ? "m" : "d"}`} option={getMapOption()} style={{ height: "100%", width: "100%" }} notMerge={true} lazyUpdate={false} />
                ) : mapLoadError ? (
                  <div className="flex h-full flex-col items-center justify-center gap-3 bg-blue-gray-50 rounded-3xl border-2 border-dashed border-blue-gray-100 p-6 text-center">
                    <Typography color="blue-gray" className="font-bold text-base">{mapLoadError}</Typography>
                    <Button
                      size="sm"
                      color="blue"
                      onClick={() => setMapRetryKey((k) => k + 1)}
                      className="font-bold"
                    >
                      重新載入地圖
                    </Button>
                  </div>
                ) : (
                  <div className="flex h-full flex-col items-center justify-center bg-blue-gray-50 rounded-3xl border-2 border-dashed border-blue-gray-100 p-6 text-center">
                    <Typography color="blue-gray" className="font-bold text-base sm:text-lg mb-1">
                      載入 {activeFilters.city} 地圖圖資中...
                    </Typography>
                    <Typography variant="small" className="text-xs text-blue-gray-400">
                      已最佳化為單縣市輕量圖資
                    </Typography>
                  </div>
                )}
              </div>
            </CardBody>
          </Card>
        </div>

        {/* === 右欄：統計卡片 + 可收合房貸試算工具 === */}
        <div className="md:col-span-3 min-w-0 flex flex-col gap-4 sm:gap-5">
          <StatisticsCard title="平均成交單價" value={`${stats.avg_price?.toLocaleString() || 0} 萬/坪`} color="blue" icon={<CurrencyDollarIcon className="h-7 w-7 text-white" />} />
          <StatisticsCard title="總成交件數" value={`${stats.total_count?.toLocaleString() || 0} 筆`} color="green" icon={<ChartBarIcon className="h-7 w-7 text-white" />} />
          <StatisticsCard title="累積成交總額" value={`${stats.total_amount_yi || 0} 億元`} color="red" icon={<BanknotesIcon className="h-7 w-7 text-white" />} />
          <StatisticsCard title="平均移轉面積" value={`${stats.avg_pings || 0} 坪`} color="orange" icon={<HomeModernIcon className="h-7 w-7 text-white" />} />
          <StatisticsCard title="平均成交屋齡" value={stats.avg_age ? `${Number(stats.avg_age).toFixed(1)} 年` : "無資料"} color="indigo" icon={<ClockIcon className="h-7 w-7 text-white" />} />

          {/* 房貸試算（獨立於查詢條件之外，透過開關展開） */}
          <Card ref={mortgageCardRef} className="border border-blue-gray-100 shadow-sm">
            <CardBody className="p-4">
              <button
                type="button"
                role="switch"
                aria-checked={showMortgageCalc}
                aria-label="切換顯示房貸試算工具"
                onClick={() => setShowMortgageCalc((prev) => !prev)}
                className="w-full flex items-center justify-between gap-3 text-left cursor-pointer focus:outline-none"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gradient-to-tr from-cyan-600 to-blue-500 text-white shadow-sm">
                    <CalculatorIcon className="h-6 w-6" />
                  </div>
                  <div className="min-w-0">
                    <Typography variant="h6" color="blue-gray" className="text-sm font-bold leading-tight">
                      房貸試算工具
                    </Typography>
                    <Typography variant="small" className="text-[11px] text-blue-gray-400 font-normal truncate">
                      {showMortgageCalc ? "已展開（獨立試算，非查詢條件）" : "開啟開關即可試算月付金"}
                    </Typography>
                  </div>
                </div>
                <span
                  aria-hidden="true"
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-200 ${
                    showMortgageCalc ? "bg-blue-500" : "bg-blue-gray-200"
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
                <div className="mt-4 pt-4 border-t border-blue-gray-50 flex flex-col gap-4">
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                      <Input label="單價 (萬/坪)" type="number" step="0.1" containerProps={{ className: "!min-w-0" }} value={mortgageInput.unitPrice} onChange={(e) => setMortgageInput({ ...mortgageInput, unitPrice: parseFloat(e.target.value) || 0 })} />
                      <Input label="預計坪數" type="number" containerProps={{ className: "!min-w-0" }} value={mortgageInput.pings} onChange={(e) => setMortgageInput({ ...mortgageInput, pings: parseFloat(e.target.value) || 0 })} />
                    </div>
                    <Input label="車位總價 (萬)" type="number" containerProps={{ className: "!min-w-0" }} value={mortgageInput.parkingPrice} onChange={(e) => setMortgageInput({ ...mortgageInput, parkingPrice: parseFloat(e.target.value) || 0 })} />
                    <div className="relative pb-2">
                      <Input label="自備款 (萬)" type="number" containerProps={{ className: "!min-w-0" }} value={mortgageInput.downPayment} onChange={(e) => setMortgageInput({ ...mortgageInput, downPayment: parseFloat(e.target.value) || 0 })} />
                      {mortgageInput.downPayment <= minDownPaymentWan && (
                        <Typography variant="small" color="red" className="absolute -bottom-3 right-0 text-[10px] font-bold">
                          *最低自備款: {Math.round(minDownPaymentWan)} 萬
                        </Typography>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <Input label="貸款成數 (%)" type="number" disabled containerProps={{ className: "!min-w-0" }} value={loanPct.toFixed(1)} className="bg-gray-50" />
                      <Input label="年利率 (%)" type="number" step="0.1" containerProps={{ className: "!min-w-0" }} value={loanConfig.rate} onChange={(e) => setLoanConfig({ ...loanConfig, rate: parseFloat(e.target.value) || 0 })} />
                    </div>
                  </div>

                  <div className="p-4 bg-blue-50 rounded-2xl border border-blue-100 flex flex-col gap-2.5 shadow-sm">
                    <div className="flex justify-between items-center border-b border-blue-200 pb-2">
                      <Typography variant="small" className="font-bold text-blue-800">預估房屋總價</Typography>
                      <Typography variant="h6" color="blue">{Math.round(estimatedTotalPriceWan).toLocaleString()} 萬</Typography>
                    </div>
                    <div>
                      <Typography variant="small" className="font-bold text-blue-800 mb-1">預估每月還款（30 年）</Typography>
                      <div className="flex items-baseline gap-1">
                        <Typography variant="h4" color="blue">${monthlyPayment.toLocaleString()}</Typography>
                        <Typography variant="small" className="text-blue-gray-500 font-bold">元</Typography>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </CardBody>
          </Card>
        </div>
      </div>

      {/* --- 單戶智慧行情估價模組 --- */}
      <AiValuationCard
        cities={cities}
        activeCity={activeFilters.city}
        activeDistrict={activeFilters.district}
        initialDistricts={selectedCity === activeFilters.city ? districts : []}
        onApplyToMortgage={handleApplyAiToMortgage}
      />

      {/* --- Google AdSense 廣告位（目前已註解關閉） --- */}
      {/* <AdPopupModal /> */}
      {/* <AdBanner slotName="實價登錄分析橫幅廣告位" /> */}

      {/* --- 下半部：成交清單 (加入搜尋、排序、分頁) --- */}
      <Card className="min-w-0 overflow-hidden shadow-lg border border-blue-gray-100">
        <CardBody className="p-0">
          <div className="bg-gray-50 p-4 sm:p-5 border-b border-gray-200 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 sm:gap-4">
            <div className="min-w-0">
              <Typography variant="h6" color="blue-gray">最新成交紀錄明細</Typography>
              <Typography variant="small" className="text-blue-gray-400 text-xs sm:text-sm font-medium italic">
                {stats.total_count > detailList.length && detailList.length > 0
                  ? `為保障瀏覽效能，明細顯示最新 ${detailList.length.toLocaleString()} 筆（上方統計與圖表仍涵蓋全部 ${stats.total_count.toLocaleString()} 筆資料）`
                  : "顯示符合條件之所有紀錄"}
              </Typography>
              <Typography variant="small" className="sm:hidden mt-1 text-[11px] font-medium text-blue-500">
                提示：表格支援左右滑動檢視完整欄位
              </Typography>
            </div>
            {/* 💡 搜尋輸入框 */}
            <div className="w-full sm:w-72">
              <Input
                type="text"
                placeholder="搜尋路名或地址..."
                containerProps={{ className: "!min-w-0" }}
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setCurrentPage(1);
                }}
                icon={<MagnifyingGlassIcon className="h-4 w-4 text-gray-400" />}
                className="bg-white"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[1000px] table-auto text-left">
              <thead>
                <tr className="bg-blue-gray-50/20">
                  {["交易日期", "地址", "建物型態", "成交屋齡"].map((h) => (
                    <th key={h} className="p-5 border-b border-blue-gray-100 opacity-80 text-xs font-bold text-blue-gray-600 uppercase">
                      {h}
                    </th>
                  ))}
                  {/* 💡 加入可排序表頭 */}
                  <th
                    className="p-5 border-b border-blue-gray-100 opacity-80 text-xs font-bold text-blue-gray-600 uppercase cursor-pointer hover:bg-gray-100/50"
                    onClick={() => handleSort("total_price")}
                  >
                    <div className="flex items-center gap-1">
                      總價 (元)
                      <ArrowsUpDownIcon className={`h-3 w-3 ${sortConfig.key === "total_price" ? "text-blue-500" : "text-gray-300"}`} />
                    </div>
                  </th>
                  <th
                    className="p-5 border-b border-blue-gray-100 opacity-80 text-xs font-bold text-blue-gray-600 uppercase cursor-pointer hover:bg-gray-100/50"
                    onClick={() => handleSort("unit_price_per_ping")}
                  >
                    <div className="flex items-center gap-1">
                      單價 (萬/坪)
                      <ArrowsUpDownIcon className={`h-3 w-3 ${sortConfig.key === "unit_price_per_ping" ? "text-blue-500" : "text-gray-300"}`} />
                    </div>
                  </th>
                  <th className="p-5 border-b border-blue-gray-100 opacity-80 text-xs font-bold text-blue-gray-600 uppercase">
                    坪數
                  </th>
                </tr>
              </thead>
              <tbody>
                {currentItems.length > 0 ? (
                  currentItems.map((item, index) => {
                    const isBargain = item.unit_price_per_ping && stats.avg_price && item.unit_price_per_ping < stats.avg_price * 0.7;
                    return (
                      <tr key={index} className={`transition-all ${isBargain ? "bg-yellow-50" : "hover:bg-blue-50/50"}`}>
                        <td className="p-5 border-b border-blue-gray-50 text-sm font-medium">{item.transaction_western_date}</td>
                        <td className="p-5 border-b border-blue-gray-50 text-sm font-bold flex items-center">
                          {isBargain && (
                            <span className="bg-red-500 text-white text-[10px] px-2 py-0.5 rounded-full mr-2 shadow-sm">
                              低價
                            </span>
                          )}
                          {item.address}
                        </td>
                        <td className="p-5 border-b border-blue-gray-50 text-sm text-gray-600">{item.building_state}</td>
                        {/* 💡 屋齡防呆處理 */}
                        <td className="p-5 border-b border-blue-gray-50 text-sm text-gray-600">
                          {item.building_age_at_transaction != null ? `${item.building_age_at_transaction} 年` : "-"}
                        </td>
                        <td className="p-5 border-b border-blue-gray-50 text-sm font-black text-red-600">{item.total_price?.toLocaleString()}</td>
                        <td className="p-5 border-b border-blue-gray-50 text-sm font-black text-blue-gray-900">{item.unit_price_per_ping?.toLocaleString()}</td>
                        <td className="p-5 border-b border-blue-gray-50 text-sm text-blue-gray-700">{item.building_pings} 坪</td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan="7" className="p-16 text-center">
                      <Typography color="blue-gray" className="opacity-30 font-bold italic">
                        目前查無相關交易明細，請試著調整篩選條件或搜尋字詞。
                      </Typography>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* 💡 分頁控制列 */}
          {totalPages > 1 && (
            <div className="p-4 flex flex-col sm:flex-row items-center justify-between gap-4 bg-white">
              <Typography variant="small" color="blue-gray" className="font-normal">
                顯示第 {indexOfFirstItem + 1} 至 {Math.min(indexOfLastItem, sortedData.length)} 筆，共 {sortedData.length} 筆
              </Typography>
              <div className="flex items-center gap-2">
                <Button
                  variant="outlined"
                  size="sm"
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="flex items-center gap-1 border-gray-300"
                >
                  <ChevronLeftIcon strokeWidth={2} className="h-4 w-4" /> 上一頁
                </Button>
                <Typography variant="small" color="blue-gray" className="font-bold px-2">
                  {currentPage} / {totalPages}
                </Typography>
                <Button
                  variant="outlined"
                  size="sm"
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                  className="flex items-center gap-1 border-gray-300"
                >
                  下一頁 <ChevronRightIcon strokeWidth={2} className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </CardBody>
      </Card>
    </div>
  );
}

export default Home;