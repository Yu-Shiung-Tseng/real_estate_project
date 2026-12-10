# 台灣房價儀表板（Taiwan Housing Price Dashboard）

線上服務：**[https://doban.uk](https://doban.uk)**

以中華民國內政部公開資料為基礎建置的台灣房價查詢與住宅供給觀測平台，整合 **383 萬筆以上純住宅實價登錄清洗紀錄**、**22 縣市／368 鄉鎮市區官方待售新成屋與低度使用（空屋）統計**、**預售屋公開解約潮**與**成屋轉手折價觀測**。

> 本專案由個人興趣獨立維護（made with personal interests by Doban），無任何商業贊助，僅透過 Google AdSense 自動廣告支應網域與主機維運成本。

---

## 核心功能與資料口徑

### 1. 實價行情查詢（`/dashboard/home`）
- **嚴謹純住宅清洗口徑**：
  - 僅保留純住宅型態（住宅大樓、華廈、公寓、透天厝、套房），排除純土地、純車位、店面、商辦、廠房、倉庫與農舍，並限縮合理單價（2～400 萬/坪）與住宅面積（3～300 坪）。
  - **以實際交易日期歸季**：排除畸形登錄日，所有季度走勢均以「實際交易日期」換算民國年與季別（而非內政部 ZIP 檔釋出季）。
  - **成屋與預售屋分離、剔除已解約**：支援「全部交易／僅成屋／僅預售屋」切換，並自成交統計表完全移除所有已解約預售屋。
  - **拆車位計算與防稀釋**：有申報車位面積與價格者皆已扣除車位面積與金額；僅有車位面積但車位總價為 0（未拆車位）者於均價／中位數聚合中排除稀釋並於明細表標示 `[未拆車位]`。
  - **擴充特殊交易過濾**：自動排除親友、二親等、關係人、員工、借名、持分、共有人、法拍、標售、合建、毛胚等異常交易。
- **均價與中位數並列**：同步顯示拆車位「平均單價」與「中位單價」，避免少數豪宅或極端物件拉偏判讀。
- **價量分離走勢與未來 4 季推估**：上方為各季單價（對照縣市大盤）與阻尼季節性時間序列推估（融合近期動能、自動排除申報未滿尾季、提供口徑一致之 4 季滾動樣本外回測 MAPE），下方為各季成交件數。
- **22 縣市按需輕量熱力圖**：將 33.3 MB 鄉鎮圖資拆分簡化為 22 個獨立縣市 GeoJSON（單檔 4～14 KB gzip），支援價格強度 % 與成交熱度 % 切換。
- **區域新成屋／空屋快訊 ＋ 獨立收合房貸試算**：右側同步顯示官方供給快訊與獨立於查詢條件的 30 年本息均攤房貸試算。

### 2. 解約與供給賣壓（`/dashboard/risk-watch`）
- **預售屋公開解約**：依解約日期連續呈現 `112-Q3` 迄今金額（上）與件數（下），搭配 Top 12 區域排行、高解約建案 Top 15 與最新 100 筆明細；載入器採 `ON CONFLICT DO UPDATE` 確保日後補登解約能正確更新。
- **待售新成屋與低度使用空屋**：整合內政部不動產資訊平台第二版口徑（新成屋 `111Q1～114Q4`、空屋 `111H1～114H2`），支援縣市／行政區下鑽及點擊排行表聯動趨勢圖。
- **屋齡 3～5 年純成屋轉手與折價觀察**：限縮純成屋且扣除未拆車位，以「同行政區 × 同建物型態均價 85%」為折價比較基準，並自動略過申報未滿尾季避免季變動失真。

---

## 技術架構（Tech Stack）

- **Frontend**：React 18、Vite 4、Tailwind CSS、模組化 `echarts/core`、React Router v6（`React.lazy` 分包載入）、Axios、Google AdSense（純自動廣告 Auto Ads）
- **Backend**：FastAPI、Python 3.11、SQLAlchemy 2.0、Pandas、NumPy、scikit-learn（阻尼 Ridge 時間序列）、執行緒安全 TTL 快取
- **Database**：PostgreSQL 15（純住宅清洗複合索引、預售解約部分索引、官方供給與空屋統計表）
- **Infra & Security**：Docker Compose（前後端皆以非 `root` 身分執行）、Nginx（8r/s 限流、Gzip、全路徑一致安全標頭）、Cloudflare Tunnel（Zero Trust）

```text
User (Desktop / Mobile)
 │ HTTPS  https://doban.uk (Cloudflare Edge SSL)
 ▼
Cloudflare Tunnel (Zero Trust)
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

## 主要 API 端點

| Method | Path | 說明 |
|---|---|---|
| `GET` | `/api/health` | 服務健康檢查 |
| `GET` | `/api/districts` | 指定縣市之行政區清單 |
| `GET` | `/api/stats` | 拆車位均價、中位價、件數、總額、純屋均坪與均屋齡（支援 `tx_type`） |
| `GET` | `/api/trends` | 依實際交易季統計之區域與縣市單價及成交量走勢 |
| `GET` | `/api/transactions` | 最新成交明細（含 `serial_number`、`is_presale`、`has_unsplit_berth`） |
| `GET` | `/api/map-data` | 行政區價格強度 % 或成交熱度 % 熱力圖數據 |
| `GET` | `/api/ml/forecast` | 阻尼季節性未來 1～8 季推估、80% 區間與多步滾動回測 MAPE |
| `GET` | `/api/risk/presale-cancellations` | 預售屋公開解約統計、連續季度走勢與建案／明細排行 |
| `GET` | `/api/risk/grace-period-pressure` | 屋齡 3～5 年純成屋轉手與同型態折價熱區統計 |
| `GET` | `/api/supply/summary` | 單一縣市／行政區待售新成屋與空屋快訊 |
| `GET` | `/api/supply/overview` | 待售新成屋季度走勢、空屋半年走勢與 Top 12 排行 |

> 所有 `min_date` / `max_date` 皆強制驗證 `YYYY-MM`、`tx_type` 強制驗證 `all|existing|presale`，異常輸入回傳 `HTTP 422`。

---

## 模組架構與自動化測試

- **後端模組化（FastAPI `APIRouter`）**：
  - [src/api_main.py](src/api_main.py)：應用程式進入點、CORS 設定、`/api/health` 與路由掛載
  - [src/core.py](src/core.py)：資料庫連線池、`BoundedTTLCache`、`YYYY-MM` 日期驗證與共用 SQL 過濾組裝器
  - [src/routers/market.py](src/routers/market.py)：行政區、統計、走勢、明細、熱力圖與趨勢推估端點
  - [src/routers/risk.py](src/routers/risk.py)：預售屋公開解約與屋齡 3～5 年成屋賣壓端點
  - [src/routers/supply.py](src/routers/supply.py)：官方待售新成屋與低度使用空屋端點
  - [src/ml_engine.py](src/ml_engine.py)：真實日曆季阻尼季節性時間序列與多步滾動回測核心
- **前端元件拆分**：
  - [frontend/src/pages/dashboard/home.jsx](frontend/src/pages/dashboard/home.jsx)：查詢表單、6 指標數據條與主圖表／熱力圖容器
  - [frontend/src/components/dashboard/SupplyQuickCard.jsx](frontend/src/components/dashboard/SupplyQuickCard.jsx)、[MortgageCalculator.jsx](frontend/src/components/dashboard/MortgageCalculator.jsx)、[TransactionsTable.jsx](frontend/src/components/dashboard/TransactionsTable.jsx)：狀態隔離之右側供給快訊、獨立收合房貸試算與成交明細表
- **自動化回歸測試（`tests/`）**：
  - 涵蓋工具與日期／快取單元測試（[tests/test_core_utils.py](tests/test_core_utils.py)）、時間序列演算法測試（[tests/test_ml_engine.py](tests/test_ml_engine.py)）與全端點契約／安全性／資料一致性測試（[tests/test_api_contract.py](tests/test_api_contract.py)）。
  ```bash
  # 使用 Python 內建 unittest 直接執行
  python -m unittest discover -s tests -v

  # 或安裝開發相依套件後使用 pytest
  pip install -r requirements-dev.txt
  pytest -v
  ```

---

## 本機部署與資料更新流程

### 1. 設定環境變數
```bash
cp .env.example .env
```

### 2. 啟動容器化服務
```bash
docker compose up -d --build
```

### 3. 定期資料匯入（每季／每半年）
- **實價登錄季度更新**：執行 [src/extract_real_estate.py](src/extract_real_estate.py)（自動串接 `translator.py` → `loader.py` → `db_cleaner.py`；全量重洗可加 `--full`）。
- **官方待售新成屋與空屋更新**：
  ```bash
  python src/import_housing_supply.py
  ```

---

## 免責聲明
本站資料皆彙整自中華民國內政部公開檔案，每三個月同步更新新一季實價登錄資料；圖表、時間序列趨勢推估與房貸試算僅供資料研究參考，不構成任何不動產買賣、投資或鑑價建議。
