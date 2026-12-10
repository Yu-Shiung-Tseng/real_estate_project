import React, { useState, useEffect, useRef, useMemo } from "react";
import { Link } from "react-router-dom";
import { MagnifyingGlassIcon } from "@heroicons/react/24/outline";
import axios from "axios";
import { EChartsBox, echarts } from "@/utils/echarts";
import { SupplyQuickCard } from "@/components/dashboard/SupplyQuickCard";
import { MortgageCalculator } from "@/components/dashboard/MortgageCalculator";
import { TransactionsTable } from "@/components/dashboard/TransactionsTable";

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
  "w-full h-9 rounded border border-[#C9C4B8] bg-white px-2.5 text-sm text-[#141923] placeholder:text-[#596374] focus:border-[#0F4C5C] focus:outline-none disabled:bg-[#F4F2EC] disabled:text-[#596374]";
const LABEL_CLASS = "block text-xs font-medium text-[#3F4959] mb-1";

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

  const [viewMode, setViewMode] = useState("chart");
  const [mapMode, setMapMode] = useState("price");
  const [mapData, setMapData] = useState([]);
  const [isMapLoaded, setIsMapLoaded] = useState(false);
  const [currentMapName, setCurrentMapName] = useState("");

  const handleCityChange = (newCity) => {
    setSelectedCity(newCity);
    setSelectedDistrict("all");
    setDistricts([]);
  };

  const handleSearchSubmit = (e) => {
    if (e) e.preventDefault();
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
        if (!isCancelled) setDetailList(res.data);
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

  const handleTypeChange = (type, checked) => {
    if (checked) {
      setSelectedTypes((prev) => [...prev, type]);
    } else {
      setSelectedTypes((prev) => prev.filter((t) => t !== type));
    }
  };

  const trendOption = useMemo(() => {
    const districtName = activeFilters.district === "all" ? "全區" : activeFilters.district;
    const cityName = activeFilters.city;

    const histLabels = trendData.map((d) => `${d.year}-Q${d.season}`);
    const lastHistLabel = histLabels[histLabels.length - 1];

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
        itemStyle: { color: "#0F4C5C" },
        lineStyle: { width: 2.2, color: "#0F4C5C" },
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
        itemStyle: { color: "#B91C1C" },
        lineStyle: { width: 1.6, type: "dashed", color: "#B91C1C" },
        z: 3,
      },
      {
        name: `${districtName}件數`,
        type: "bar",
        xAxisIndex: 1,
        yAxisIndex: 1,
        barMaxWidth: 20,
        data: [...trendData.map((d) => d.district_volume), ...forecastPad],
        itemStyle: { color: "rgba(15, 76, 92, 0.30)" },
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
          areaStyle: { color: "rgba(180, 118, 22, 0.14)" },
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
          itemStyle: { color: "#9A5B13" },
          lineStyle: { width: 2, type: "dotted", color: "#9A5B13" },
          z: 5,
        }
      );
    }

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
          const axisLabel = params[0].axisValue;
          const isForecastQuarter = Boolean(forecastByLabel[axisLabel]);
          let res = `<div style="font-weight:700;margin-bottom:4px;border-bottom:1px solid #ECEAE2;padding-bottom:4px;">${axisLabel}${
            isForecastQuarter ? ' <span style="color:#9A5B13;">(推估)</span>' : ""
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
            res += `<div style="margin-top:4px;color:#3F4959;font-size:12px;">80% 區間：<b>${fp.lower_bound} ～ ${fp.upper_bound} 萬/坪</b></div>`;
          }
          return res;
        },
      },
      legend: {
        type: "scroll",
        data: legendData,
        bottom: 0,
        itemGap: isMobileViewport ? 10 : 18,
        textStyle: { fontSize: 12, color: "#3F4959" },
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
          axisLine: { lineStyle: { color: "#DEDBD2" } },
          axisTick: { show: false },
          axisLabel: { show: false },
        },
        {
          type: "category",
          gridIndex: 1,
          data: allLabels,
          axisLine: { lineStyle: { color: "#C9C4B8" } },
          axisLabel: { color: "#3F4959", fontSize: 11 },
          axisPointer: { type: "shadow" },
        },
      ],
      yAxis: [
        {
          type: "value",
          gridIndex: 0,
          name: "萬/坪",
          nameTextStyle: { color: "#596374", fontSize: 11, padding: [0, 0, 4, 0] },
          axisLabel: { color: "#3F4959", fontSize: 11 },
          splitLine: { lineStyle: { color: "#ECEAE2" } },
        },
        {
          type: "value",
          gridIndex: 1,
          name: "筆數",
          nameTextStyle: { color: "#596374", fontSize: 11, padding: [0, 0, 2, 0] },
          splitNumber: 2,
          axisLabel: { color: "#596374", fontSize: 11, formatter: formatCompactVolume },
          splitLine: { lineStyle: { color: "#F4F2EC" } },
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
        borderColor: "#DEDBD2",
        borderWidth: 1,
        textStyle: { color: "#141923", fontSize: 12 },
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
        textStyle: { color: "#3F4959", fontSize: 12 },
        inRange: {
          color: ["#0F4C5C", "#4E8290", "#CBDCE0", "#F6F5F1", "#FECACA", "#D17365", "#B91C1C"],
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
            color: "#141923",
            formatter: (params) => (params.name || "").replace(stdCity, ""),
          },
          itemStyle: { borderColor: "#A6A092", borderWidth: 0.8, areaColor: "#ECEAE2" },
          emphasis: {
            label: { color: "#141923", fontWeight: "bold" },
            itemStyle: { borderColor: "#141923", borderWidth: 1.5 },
          },
          data: mapData,
        },
      ],
    };
  }, [activeFilters.city, currentMapName, mapData, mapMode, isMobileViewport]);

  const activeScopeTitle = `${activeFilters.city}${activeFilters.district === "all" ? "" : activeFilters.district}`;
  const txTypeLabel = TX_TYPE_OPTIONS.find((o) => o.value === activeFilters.txType)?.label || "全部交易";

  return (
    <div className="flex flex-col gap-4 min-w-0">
      {/* 1. 緊湊工具列：標題 ＋ 查詢表單 */}
      <section aria-label="查詢條件" className="rounded border border-[#DEDBD2] bg-white p-3.5 sm:p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#ECEAE2] pb-2.5">
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1 min-w-0">
            <h1 className="text-lg sm:text-xl font-bold text-[#141923]">
              {activeScopeTitle} 實價行情
            </h1>
            <span className="text-xs text-[#596374] tabular-nums">
              {activeFilters.dateRange.min}～{activeFilters.dateRange.max} · {txTypeLabel} · 拆車位純住宅口徑
            </span>
          </div>
          <Link
            to="/dashboard/risk-watch"
            className="text-xs font-semibold text-[#0F4C5C] hover:underline"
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
                className="flex h-9 w-full items-center justify-center gap-1.5 rounded bg-[#0F4C5C] px-3 text-sm font-semibold text-white hover:bg-[#0B3B48] disabled:opacity-60 transition-colors"
              >
                <MagnifyingGlassIcon className="h-4 w-4" />
                {isSearching ? "查詢中" : "查詢"}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <fieldset className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
              <legend className="sr-only">建物型態</legend>
              <span className="text-xs text-[#596374]">建物型態：</span>
              {BUILDING_TYPES.map((type) => {
                const checked = selectedTypes.includes(type);
                return (
                  <label
                    key={type}
                    className={`inline-flex items-center gap-1.5 text-xs cursor-pointer select-none ${
                      checked ? "font-semibold text-[#0F4C5C]" : "text-[#3F4959] hover:text-[#141923]"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => handleTypeChange(type, e.target.checked)}
                      className="h-3.5 w-3.5 rounded accent-[#0F4C5C]"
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
            className="rounded border border-[#B91C1C] bg-white px-2.5 py-1 font-semibold text-[#B91C1C] hover:bg-[#FEE2E2]"
          >
            重新載入
          </button>
        </div>
      )}

      {/* 2. 緊湊 6 指標數據條（拆車位均價與中位數並列，一眼判讀偏態） */}
      <section aria-label="核心統計指標" className="rounded border border-[#DEDBD2] bg-white">
        <dl className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6">
          <div className="p-3.5 border-b lg:border-b-0 border-r border-[#DEDBD2]">
            <dt className="text-xs text-[#596374]">平均單價（拆車位）</dt>
            <dd className="mt-1 text-xl font-bold text-[#141923] tabular-nums">
              {stats.avg_price?.toLocaleString() || 0}{" "}
              <span className="text-xs font-normal text-[#596374]">萬/坪</span>
            </dd>
          </div>
          <div className="p-3.5 border-b lg:border-b-0 sm:border-r border-[#DEDBD2]">
            <dt className="text-xs text-[#596374]">中位單價（拆車位）</dt>
            <dd className="mt-1 text-xl font-bold text-[#0F4C5C] tabular-nums">
              {stats.median_price?.toLocaleString() || 0}{" "}
              <span className="text-xs font-normal text-[#596374]">萬/坪</span>
            </dd>
          </div>
          <div className="p-3.5 border-b lg:border-b-0 border-r sm:border-r-0 lg:border-r border-[#DEDBD2]">
            <dt className="text-xs text-[#596374]">成交件數</dt>
            <dd className="mt-1 text-xl font-bold text-[#141923] tabular-nums">
              {stats.total_count?.toLocaleString() || 0}{" "}
              <span className="text-xs font-normal text-[#596374]">筆</span>
            </dd>
          </div>
          <div className="p-3.5 border-b sm:border-b-0 sm:border-r border-[#DEDBD2]">
            <dt className="text-xs text-[#596374]">總成交金額</dt>
            <dd className="mt-1 text-xl font-bold text-[#141923] tabular-nums">
              {Number(stats.total_amount_yi || 0).toLocaleString()}{" "}
              <span className="text-xs font-normal text-[#596374]">億</span>
            </dd>
          </div>
          <div className="p-3.5 border-r border-[#DEDBD2]">
            <dt className="text-xs text-[#596374]">平均坪數（純屋）</dt>
            <dd className="mt-1 text-xl font-bold text-[#141923] tabular-nums">
              {stats.avg_pings || 0}{" "}
              <span className="text-xs font-normal text-[#596374]">坪</span>
            </dd>
          </div>
          <div className="p-3.5">
            <dt className="text-xs text-[#596374]">平均成屋屋齡</dt>
            <dd className="mt-1 text-xl font-bold text-[#141923] tabular-nums">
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
          className="lg:col-span-9 min-w-0 rounded border border-[#DEDBD2] bg-white p-4 flex flex-col"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DEDBD2] pb-3">
            <div className="flex flex-wrap items-baseline gap-2 min-w-0">
              <h2 className="text-base font-bold text-[#141923]">
                {viewMode === "chart" ? `${activeScopeTitle} 季度單價與成交量` : `${activeFilters.city} 行政區熱力圖`}
              </h2>
              <span className="text-xs text-[#596374]">
                {viewMode === "chart" ? "依實際交易季統計" : "以縣市均價／均量為 100%"}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex rounded border border-[#C9C4B8] bg-[#F4F2EC] p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setViewMode("chart")}
                  className={`rounded-sm px-3 py-1 font-semibold transition-colors ${
                    viewMode === "chart"
                      ? "bg-[#0F4C5C] text-white"
                      : "text-[#3F4959] hover:text-[#141923]"
                  }`}
                >
                  走勢圖
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("map")}
                  className={`rounded-sm px-3 py-1 font-semibold transition-colors ${
                    viewMode === "map"
                      ? "bg-[#0F4C5C] text-white"
                      : "text-[#3F4959] hover:text-[#141923]"
                  }`}
                >
                  熱力圖
                </button>
              </div>

              {viewMode === "chart" && (
                <label className="inline-flex items-center gap-1.5 text-xs text-[#3F4959] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={showForecast}
                    onChange={(e) => setShowForecast(e.target.checked)}
                    className="h-3.5 w-3.5 accent-[#0F4C5C]"
                  />
                  <span>未來 4 季推估</span>
                </label>
              )}

              {viewMode === "map" && (
                <div className="inline-flex rounded border border-[#C9C4B8] bg-[#F4F2EC] p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setMapMode("price")}
                    className={`rounded-sm px-2.5 py-1 font-semibold ${
                      mapMode === "price" ? "bg-[#141923] text-white" : "text-[#3F4959] hover:text-[#141923]"
                    }`}
                  >
                    價格強度 %
                  </button>
                  <button
                    type="button"
                    onClick={() => setMapMode("volume")}
                    className={`rounded-sm px-2.5 py-1 font-semibold ${
                      mapMode === "volume" ? "bg-[#141923] text-white" : "text-[#3F4959] hover:text-[#141923]"
                    }`}
                  >
                    成交熱度 %
                  </button>
                </div>
              )}
            </div>
          </div>

          {viewMode === "chart" && showForecast && (
            <div className="border-b border-[#ECEAE2] bg-[#F4F2EC] -mx-4 px-4 py-2 text-xs text-[#3F4959] flex flex-wrap items-center justify-between gap-2 tabular-nums">
              {isForecastLoading ? (
                <span>計算趨勢推估中...</span>
              ) : forecastData?.available ? (
                <>
                  <div>
                    <span
                      className={`font-bold ${
                        forecastData.expected_change_pct <= -2.0
                          ? "text-[#0F4C5C]"
                          : forecastData.expected_change_pct >= 2.0
                          ? "text-[#B91C1C]"
                          : "text-[#3F4959]"
                      }`}
                    >
                      {forecastData.trend_direction}
                    </span>
                    <span className="mx-2 text-[#C9C4B8]">|</span>
                    <span>
                      {forecastData.forecast[forecastData.forecast.length - 1]?.label} 推估{" "}
                      <strong className="text-[#141923]">{forecastData.final_predicted_price} 萬/坪</strong>
                      （{forecastData.expected_change_pct >= 0 ? "+" : ""}
                      {forecastData.expected_change_pct}%）
                    </span>
                  </div>
                  <span className="text-[#596374]">
                    {forecastData.backtest_horizon || 4}季滾動回測 MAPE {forecastData.backtest_mape}%
                    {forecastData.excluded_partial_quarter ? ` · 已略過未滿季 ${forecastData.excluded_partial_quarter}` : ""}
                    {" "}· 純歷史價量（不含利率／政策）
                  </span>
                </>
              ) : (
                <span className="text-[#596374]">{forecastData?.reason || "歷史季數不足，暫無推估"}</span>
              )}
            </div>
          )}

          <div className="mt-3 h-[420px] sm:h-[490px] lg:h-[530px] min-w-0">
            {viewMode === "chart" ? (
              trendData.length > 0 ? (
                <EChartsBox key="trend-chart" option={trendOption} style={{ height: "100%", width: "100%" }} notMerge={true} />
              ) : (
                <div className="flex h-full items-center justify-center rounded border border-dashed border-[#C9C4B8] bg-[#F4F2EC] p-4 text-sm text-[#596374]">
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
              <div className="flex h-full flex-col items-center justify-center gap-2.5 rounded border border-dashed border-[#C9C4B8] bg-[#F4F2EC] p-4 text-center">
                <p className="text-sm font-semibold text-[#141923]">{mapLoadError}</p>
                <button
                  type="button"
                  onClick={() => setMapRetryKey((k) => k + 1)}
                  className="rounded bg-[#0F4C5C] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0B3B48]"
                >
                  重試
                </button>
              </div>
            ) : (
              <div className="flex h-full items-center justify-center rounded border border-dashed border-[#C9C4B8] bg-[#F4F2EC] text-sm text-[#596374]">
                載入 {activeFilters.city} 地圖中...
              </div>
            )}
          </div>
        </section>

        {/* 右 3 欄：區域官方供給快訊 ＋ 獨立收合房貸試算 */}
        <aside aria-label="供給統計與房貸試算" className="lg:col-span-3 min-w-0 flex flex-col gap-4">
          <SupplyQuickCard
            scopeTitle={activeScopeTitle}
            supplySummary={supplySummary}
            isLoading={isSupplyLoading}
          />
          <MortgageCalculator defaultUnitPrice={stats.avg_price} />
        </aside>
      </div>

      {/* 4. 成交明細表 */}
      <TransactionsTable
        detailList={detailList}
        totalCount={stats.total_count}
        avgPrice={stats.avg_price}
      />
    </div>
  );
}

export default Home;
