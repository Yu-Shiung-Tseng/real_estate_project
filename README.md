# 台灣房價儀表板（Taiwan Housing Price Dashboard）

線上服務：**[https://doban.uk](https://doban.uk)**

以中華民國內政部公開資料為基礎打造的台灣房市視覺化與供給觀測平台，涵蓋 **410 萬筆以上清洗後實價登錄交易紀錄**、**22 縣市／368 鄉鎮市區官方待售新成屋與低度使用（空屋）統計**、**預售屋公開解約潮**與**寬限期賣壓追蹤**。

> 本專案由個人興趣獨立維護（made with personal interests by Doban），無任何商業贊助。

---

## 核心功能一覽

### 1. 主頁：實價行情總覽（`/dashboard/home`）
- **多維條件篩選**：支援 22 縣市與各行政區、屋齡區間、成交月份起迄與建物型態（住宅大樓、華廈、公寓、透天厝）即時查詢。
- **價量分離走勢與未來 4 季推估**：上方呈現區域單坪均價（對照縣市大盤基準線）與 Recency-Weighted Seasonal Ridge 時間序列未來 4 季推估（含 80% 預測區間與回測 MAPE），下方同步呈現各季成交筆數。
- **22 縣市按需輕量熱力圖**：將原始 33.3 MB 鄉鎮界線預先拆分並簡化為 22 個獨立縣市 GeoJSON（單檔約 4～14 KB gzip），支援「價格強度 %」與「成交熱度 %」切換，相對於縣市篩選均價 100% 基準線直觀呈現高低分佈。
- **區域新成屋與空屋快訊**：隨所選縣市／行政區與查詢截止期同步顯示最新待售新成屋宅數（按季）與低度使用空屋量／空屋率（按半年）。
- **獨立收合房貸試算工具**：預設收合、與查詢條件完全獨立，自動帶入當前查詢區域均價並即時試算 30 年本息均攤月付金。
- **可搜尋排序成交明細**：自動標記低於同區均價 70% 之低價物件，並支援路名搜尋、總價／單價排序與分頁。

### 2. 解約與賣壓觀察（`/dashboard/risk-watch`）
- **預售屋公開解約追蹤**：依解約日期連續統計 `112-Q3` 迄今各季解約金額（上）與解約件數（下），搭配 Top 12 縣市／行政區排行、高解約建案 Top 15 與最新 100 筆可搜尋明細。
- **待售新成屋與低度使用空屋觀測**：整合內政部不動產資訊平台第二版現行口徑（待售新成屋 `111Q1～114Q4`、空屋 `111H1～114H2`），支援縣市與行政區下鑽及點擊排行表即時聯動趨勢圖。
- **交屋後 3～5 年寬限期賣壓**：追蹤屋齡 3～5 年成屋季轉手量、市佔率變化及低於同區同屋齡均價 85% 之讓利熱區排行。

---

## 技術架構（Tech Stack）

- **Frontend**：React 18、Vite 4、Tailwind CSS（純手寫編輯式設計系統，無第三方 UI 套件包袱）、模組化 `echarts/core`、React Router v6（`React.lazy` 分包載入）、Axios
- **Backend**：FastAPI、Python 3.11、SQLAlchemy 2.0、Pandas、NumPy、scikit-learn（Ridge 時間序列趨勢推估）、執行緒安全 TTL 記憶體快取
- **Database**：PostgreSQL 15（針對實價登錄、預售解約、新成屋餘屋與空屋建立複合／部分索引）
- **Infra & Security**：Docker Compose（前後端皆以非 `root` 身分執行）、Nginx（速率限制、Gzip、全路徑一致安全標頭）、Cloudflare Tunnel（Zero Trust 零暴露公網 IP 部署）

### 系統架構圖

```text
User (Desktop / Mobile Browser)
 │ HTTPS  https://doban.uk (Cloudflare Edge SSL)
 ▼
Cloudflare Tunnel (Zero Trust)
 │
 ▼
[ Docker Compose ]
┌────────────────────────────────────────────────────────────────┐
│  Nginx (Non-root :8080 ◄─ Host :80)                            │
│   ├─ Static SPA + 22 Split County GeoJSON (/data/maps/*.json)  │
│   └─ /api/* (Rate Limit 8r/s) ──► FastAPI (Non-root :8000)     │
│                                     │ SQLAlchemy + TTL Cache   │
│                                     ▼                          │
│                                   PostgreSQL 15 (:5432)        │
└────────────────────────────────────────────────────────────────┘
```

---

## 介面設計原則（Editorial Civic Data Desk）

全站遵循克制的**編輯式資訊設計（Editorial Design）**方向，消除公版儀表板與 AI 模板感：
1. **開放式排版**：摒棄圓角矩形卡片盒、側邊色條與懸浮陰影，改以留白、統一基線網格、粗細分割線與字階對比建立層級。
2. **克制雙色＋雙字體系統**：僅使用深港青（`#0F4C5C`）為主色、磚紅（`#B5382A`）為強調色及溫潤礦物紙中性色（`#F6F5F1`）；全站僅採用 `Noto Serif TC`（標題與主數字）與 `Noto Sans TC`（內文與 `tabular-nums` 等寬表格）。
3. **零無意義裝飾**：不使用漸層、玻璃擬態、膠囊標籤或泛濫線性圖標，所有視覺元素皆承擔明確資訊功能並符合 WCAG AA 對比標準。

---

## 主要 API 端點

| Method | Path | 說明 |
|---|---|---|
| `GET` | `/api/health` | 服務健康檢查（供 Docker healthcheck 使用） |
| `GET` | `/api/districts` | 取得指定縣市之行政區清單 |
| `GET` | `/api/stats` | 依篩選條件回傳均價、件數、總額、均坪與均屋齡 |
| `GET` | `/api/trends` | 回傳區域與縣市季度單價及成交量走勢 |
| `GET` | `/api/transactions` | 回傳最新成交明細（含 `serial_number` 唯一鍵與 `limit` 防護） |
| `GET` | `/api/map-data` | 回傳行政區價格強度 % 或成交熱度 % 熱力圖數據 |
| `GET` | `/api/ml/forecast` | 未來 1～8 季房價趨勢推估與 80% 預測區間 |
| `GET` | `/api/risk/presale-cancellations` | 預售屋公開解約統計、連續季度走勢與建案／明細排行 |
| `GET` | `/api/risk/grace-period-pressure` | 交屋後 3～5 年轉手量、市佔與讓利熱區統計 |
| `GET` | `/api/supply/summary` | 單一縣市／行政區最新待售新成屋與空屋快訊 |
| `GET` | `/api/supply/overview` | 待售新成屋季度走勢、空屋半年走勢與 Top 12 排行 |

> 所有支援 `min_date` / `max_date` 的端點皆強制驗證 `YYYY-MM` 格式，異常輸入將回傳標準 `HTTP 422`。

---

## 本機部署與資料更新流程

### 1. 設定環境變數
先複製範本檔並填入資料庫連線資訊（`.env` 已列入 `.gitignore`，不會進入版控）：

```bash
cp .env.example .env
```

### 2. 啟動容器化服務
```bash
docker compose up -d --build
```
啟動後可由 `http://localhost` 存取前端介面，後端健康檢查位址為 `http://127.0.0.1:8000/api/health`。

### 3. 定期資料匯入（每季／每半年）
- **實價登錄季度更新**：執行 [src/extract_real_estate.py](src/extract_real_estate.py)、[src/translator.py](src/translator.py)、[src/loader.py](src/loader.py) 與 [src/db_cleaner.py](src/db_cleaner.py) 進行增量匯入與異常值清洗。
- **官方待售新成屋與空屋統計更新**：
  ```bash
  python src/import_housing_supply.py
  ```
  腳本預設啟用完整 TLS 憑證驗證（`certifi`），自動由內政部不動產資訊平台抓取最新期別並 Upsert 至 `housing_newbuild_unsold_stats` 與 `housing_vacancy_stats`。

---

## 資料來源與更新頻率

- **實價登錄成交與預售屋解約**：中華民國內政部不動產交易實價登錄公開資料（每三個月隨官方季度整批資料同步更新）。
- **待售新成屋與低度使用（空屋）**：中華民國內政部不動產資訊平台第二版現行方法統計（新成屋按季、空屋按半年發布）。
- 本站圖表、趨勢推估與房貸試算僅供資料視覺化與研究參考，不構成任何不動產買賣、投資或鑑價建議。
