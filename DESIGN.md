# DESIGN.md — 台灣房價儀表板設計系統（Taiwan Market Utility v2.4）

## Aesthetic Direction (Operate Mode × Warm Mineral Palette)
依循台灣在地財經與房產實戰工具（如樂居、財報狗、Goodinfo）的 **Operate Mode** 結構原則：工具退到任務之後，維持**單一無襯線字體、高資訊密度、俐落直線圖表與一致的表單元件**；同時採用使用者偏好的**暖礦物白與深港青配色系統**，兼顧長時間查表閱讀舒適度與清晰數據辨識度。

## Color Tokens（全站內文與輔助字皆 ≥ 4.5:1 WCAG AA）
| Role | Hex | Usage |
|---|---|---|
| Ground (Canvas) | `#F6F5F1` | 全站底色（暖礦物白，降低長時閱讀眩光） |
| Surface (Panel) | `#FFFFFF` | 工具列、指標條、圖表與表格容器（`1px solid #DEDBD2`、`rounded` 4px、無重陰影） |
| Surface Muted | `#F4F2EC` | 表頭、區塊標題帶與次要底色 |
| Border | `#DEDBD2` / `#C9C4B8` / `#ECEAE2` | 面板邊框、表單輸入框與表格橫向分隔線 |
| Ink Primary | `#141923` | 標題、主要數值、強調文字（對比 > 15:1） |
| Ink Secondary | `#3F4959` | 標籤、表格內文、頁尾輔助資訊（對比 > 8.5:1） |
| Ink Muted | `#596374` | 輔助標註與期別說明（於 `#F6F5F1` 對比 5.7:1、於 `#FFFFFF` 對比 6.2:1） |
| Brand Primary | `#0F4C5C` | 查詢按鈕、作用中導覽頁籤、中位單價、主走勢線（hover `#0B3B48`、淺底 `#E6F1F3`） |
| Alert / Benchmark | `#B91C1C` | 縣市大盤對照虛線、總價、預售解約潮、高空屋率／折價警示 |
| Forecast / Ochre | `#9A5B13` | 未來 4 季趨勢推估虛線與 80% 區間帶、解約累計金額線、空屋率線 |

## Typography（單一無襯線字體家族，零襯線展示字）
- **Font Family**：`"Noto Sans TC", "PingFang TC", "Microsoft JhengHei", system-ui, sans-serif`
- **Tighter Scale（Operate Mode）**：`h1` `20px`、`h2` `16px`、KPI 數據 `20px`、`body/table` `13px–14px`、最小功能字 `12px`；所有數字一律 `tabular-nums`。
- **Copy Discipline**：杜絕長破折號作文與重複說明副標題，所有圖表與標籤直陳重點。
- **Charts**：全站折線採俐落直線（`smooth: false`），熱力圖採深港青（低於均價）→ 暖白（基準 100%）→ 磚紅（高於均價）發散色階。
