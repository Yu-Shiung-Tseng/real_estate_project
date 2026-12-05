# DESIGN.md — 台灣房價儀表板設計系統（Editorial Civic Data Desk）

## Aesthetic Direction (Operate Mode)
從公版 Material Tailwind 與紫藍漸層 AI 模板徹底脫離，轉向**台灣財經與城市統計圖冊**的克制專業感：溫潤礦物紙底色、極細暖石邊框、高對比深港青主色、等寬對齊數字（`tabular-nums`），讓 410 萬筆實登數據與官方供給指標本身成為視覺主角，而非彩色漸層方塊裝飾。

## Color Tokens (All Body Text >= 4.5:1 WCAG AA)
| Role | Hex | Usage |
|---|---|---|
| Ground (Canvas) | `#F6F5F1` | 全站底色（溫潤礦物白，長時間看表不刺眼） |
| Surface (Panel) | `#FFFFFF` | 卡片、篩選面板、圖表區、明細表 |
| Surface Subtle | `#EFEDE7` | 表頭、次要分組底色、切換器軌道 |
| Border | `#DEDBD2` | 1px 暖灰外框與內部分隔線 |
| Border Subtle | `#ECEAE2` | 表格橫列分隔線 |
| Ink Primary | `#141923` | 標題、主要數值、強調文字（對比 > 15:1） |
| Ink Secondary | `#3F4959` | 一般內文、表單標籤、次要說明（對比 > 8.5:1） |
| Ink Muted | `#596374` | 輔助註記、Placeholder、頁尾說明（對比 >= 5.5:1） |
| Brand Accent | `#0F4C5C` | 主按鈕、作用中導覽頁籤、區域走勢主線（白字對比 9.3:1） |
| Brand Accent Hover | `#0B3B48` | 主按鈕懸停態 |
| Brand Soft | `#E6F1F3` | 主色淺底標註（搭 `#0B3B48` 文字，對比 > 10:1） |
| Benchmark / Alert | `#B91C1C` | 縣市大盤基準線、解約警示、總價強調（白底對比 6.4:1） |
| Alert Soft | `#FEF2F2` | 警示淺底（搭 `#991B1B` 文字，對比 > 7:1） |
| Forecast / Warning | `#9A5B13` | AI 未來 4 季預測線（取代紫藍漸層）、賣壓與空屋警示（白底對比 5.3:1） |
| Warning Soft | `#FEF7E6` | 預測摘要條與賣壓提示底色（搭 `#78350F` 文字，對比 > 8:1） |
| Positive / Calm | `#166534` | 低空屋／穩健狀態（白底對比 7.1:1，搭 `#ECFDF5` 底） |

## Typography & Hierarchy
- **Font Family**: `"Noto Sans TC", "PingFang TC", "Microsoft JhengHei", system-ui, sans-serif`
- **Tabular Numerals**: 所有價格、筆數、坪數、比率與表格數值強制套用 `tabular-nums`。
- **Scale & Semantic Outline**（嚴格禁止跳階，數值不得用 `<h4>` 標籤）:
  - `h1`: `26px` (`text-[26px] font-bold tracking-tight text-[#141923]`) — 頁面主標題
  - `h2`: `18px` (`text-lg font-bold text-[#141923]`) — 區塊標題（走勢圖、解約追蹤、成交明細）
  - `h3`: `15px` (`text-[15px] font-bold text-[#141923]`) — 次級卡片與面板標題
  - Body: `14px` (`text-sm`)；Prose 說明區塊一律限制 `max-w-[70ch]`
  - Minimum Functional UI Text: **`12px` (`text-xs`)** — 禁止 10px 功能性標籤或按鈕文字。

## Structural Rules
- **零巢狀卡片（No Nested Cards）**：卡片內不再包圓角陰影卡片，改以 `1px solid #ECEAE2` 分隔線、留白與淺底條區隔資訊層級。
- **零 AI 味裝飾**：全面禁用紫藍／青藍漸層方塊、星星圖示（SparklesIcon）與過度發光陰影；所有圖示統一採纖細線條（`@heroicons/react/24/outline`）或低彩度實心標記。
- **統一簽名式資訊面板（Market & Supply Ledger）**：主頁右側以單一俐落的「行情與供給總覽面板」取代 5 張零散漸層方塊卡，結合實登統計、該區官方待售新成屋／空屋快訊與獨立收合房貸試算。
