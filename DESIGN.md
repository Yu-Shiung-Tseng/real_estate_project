# DESIGN.md — 台灣房價儀表板設計系統（Taiwan Market Utility v2.3）

## Aesthetic Direction (Operate Mode)
依循台灣在地財經與房產實戰工具（如樂居、財報狗、Goodinfo）的 **Operate Mode** 原則：工具退到任務之後，放棄歐美米色報紙風、大號襯線體、紫藍漸層與 AI 廢話副標題；改採**純白冷灰、單一無襯線字體、高資訊密度、俐落直線圖表與高度一致的表單元件**，讓使用者一開頁就能即時查詢並比對數據。

## Color Tokens（全站內文與輔助字皆 ≥ 4.5:1 WCAG AA）
| Role | Hex | Usage |
|---|---|---|
| Ground (Canvas) | `#F3F5F8` | 全站底色（冷靜中性淺灰） |
| Surface (Panel) | `#FFFFFF` | 工具列、指標條、圖表與表格容器（`1px solid #E2E8F0`、`rounded` 4px、無重陰影） |
| Surface Muted | `#F8FAFC` | 表頭與區塊標題帶 |
| Border | `#E2E8F0` / `#CBD5E1` | 面板邊框、輸入框與分隔線 |
| Ink Primary | `#111827` | 標題、主要數值、強調文字 |
| Ink Secondary | `#475569` | 標籤、表格內文、頁尾輔助資訊（於 `#F3F5F8` 對比 > 6.8:1） |
| Ink Muted | `#64748B` | 純白底輔助標註（對比 4.76:1，僅用於 `#FFFFFF`／`#F8FAFC` 上） |
| Brand Primary | `#1D4ED8` | 查詢按鈕、作用中導覽頁籤、中位單價、主走勢線（hover `#1E40AF`） |
| Alert / Benchmark | `#DC2626` / `#B91C1C` | 縣市大盤對照虛線、總價、解約潮、高空屋率／折價警示 |

## Typography（單一無襯線字體家族，零襯線展示字）
- **Font Family**：`"Noto Sans TC", "PingFang TC", "Microsoft JhengHei", system-ui, sans-serif`
- **Tighter Scale（Operate Mode）**：`h1` `20px`、`h2` `16px`、KPI 數據 `20px`、`body/table` `13px–14px`、最小功能字 `12px`；所有數字一律 `tabular-nums`。
- **Copy Discipline**：杜絕長破折號作文與重複說明副標題，所有圖表與標籤直陳重點。
- **Charts**：全站折線採俐落直線（`smooth: false`），熱力圖沿用台灣直覺藍冷（低於均價）至紅熱（高於均價）色階。
