# DESIGN.md — 台灣房價儀表板設計系統（Editorial Civic Data Desk v2.2）

## Aesthetic Direction (Operate + Read Modes)
依循**國際財經報紙與編輯式資料圖冊（Editorial Design）**邏輯：放棄圓角卡片盒、側邊強調色條、懸浮陰影、膠囊標籤與泛濫線性圖標；改採開放式紙張排版，透過有意識的負空間、統一基線網格、非對稱比例（8/4、4/8、7/5）、強字號對比（`Noto Serif TC` × `Noto Sans TC`）與粗細分割線（`2px #16181D` 主章節線、`1px #D8D4C9` 次分割線）建立清晰閱讀動線。

## Color Tokens（嚴格 1 主色 × 1 強調色 × 中性色；全站文字皆 ≥ 4.5:1 WCAG AA）
| Role | Hex | Usage |
|---|---|---|
| Ground (Paper) | `#F6F5F1` | 全站開放式礦物紙底色 |
| Surface Input | `#FFFFFF` | 表單輸入欄與表格懸停底色（平切無圓角盒、無陰影） |
| Surface Band | `#ECEAE3` | 表頭、選中列、低價列微幅底紋 |
| Rule Strong | `#16181D` | 2px 頁面刊頭與重大專題頂線、表頭頂線 |
| Rule Hairline | `#D8D4C9` | 1px 欄間垂直線與區塊底線 |
| Rule Soft | `#E5E2D9` | 1px 表格列線與內部細分隔線 |
| Ink Primary | `#16181D` | 主標題、主指標數字、重點文字（對比 > 15:1） |
| Ink Secondary | `#4A5260` | 內文、標籤、圖表軸標籤（對比 > 7.5:1） |
| Ink Muted | `#616A78` | 註記、期別、來源說明（對比 > 5.1:1） |
| **Brand Primary（唯一主色）** | `#0F4C5C` | 主按鈕、作用中底線頁籤、區域單價線、待售新成屋主色（hover `#0A3743`） |
| **Brand Accent（唯一強調色）** | `#B5382A` | 縣市大盤基準虛線、預售解約警示、高空屋率／高讓利佔比、低價標記（深版 `#8F281D`） |

## Typography（嚴格不超過兩種字體家族）
- **Editorial Serif**：`"Noto Serif TC", "Songti TC", serif` — 頁面 `h1`（36～38px）、專題 `h2`（22～26px）、主要頭條數字（36～46px）
- **UI & Data Sans**：`"Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif` — 正文（14～15px）、表格與輸入項、最小功能文字 `12px`（`text-xs`）
- **Tabular Numerals**：所有價格、筆數、坪數、比率與日期強制套用 `tabular-nums`。

## Five Editorial Rules Enforced Across All Routes
1. **開放式無卡片容器**：零 `rounded-xl` / `rounded-lg` 卡片盒、零側邊色條、零 `shadow-*` 懸浮陰影。
2. **零 AI Slop**：禁用漸層、發光、玻璃擬態（`backdrop-blur`）、裝飾性幾何圖形、膠囊標籤（`rounded-full` 徽章）與純裝飾性線性圖標（僅保留搜尋、排序、分頁、收合箭頭與站長聯絡信封等功能圖示）。
3. **非對稱構圖與張力字階**：主頁採「水平開放查詢條 → 8/4 圖表與右側帳冊 → 全寬報表」；解約與賣壓頁三章節分別採「4/8＋5/7」、「雙頭條＋7/5 互動排行」、「8/4＋全寬表」的節奏變化；關於／法務頁採「左 3～4 欄目錄題名｜右 8～9 欄 65ch 專欄」。
4. **雙色雙字體克制系統**：移除過往綠／黃／橘／琥珀等五彩狀態標籤，圖表熱力圖色階亦收斂於深港青 `#0F4C5C` ⇄ 暖紙白 `#F6F5F1` ⇄ 磚紅 `#B5382A`。
5. **依敘事目的獨立版式**：拒絕「標題＋副標＋四格等寬卡＋兩格等寬卡」重複套版。
