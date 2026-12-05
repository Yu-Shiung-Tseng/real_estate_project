import React from "react";
import { Link } from "react-router-dom";
import { ArrowLeftIcon } from "@heroicons/react/24/outline";

export function TermsDisclaimerPage() {
  return (
    <div className="mx-auto max-w-4xl flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-[#141923]">
            使用條款與免責聲明
          </h1>
          <p className="mt-1 text-sm text-[#475162]">
            台灣房價儀表板資料更新週期與使用須知
          </p>
        </div>
        <Link
          to="/dashboard/home"
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#DEDBD2] bg-white px-3.5 py-2 text-xs font-semibold text-[#141923] hover:border-[#0F4C5C] hover:text-[#0F4C5C] transition-colors"
        >
          <ArrowLeftIcon className="h-4 w-4" /> 返回台灣房價儀表板
        </Link>
      </div>

      <article className="rounded-xl border border-[#DEDBD2] bg-white p-6 sm:p-10 flex flex-col gap-6 text-[15px] leading-8 text-[#3F4959]">
        <section className="max-w-[68ch]">
          <h2 className="mb-2 text-lg font-bold text-[#141923]">1. 資料來源與更新頻率說明</h2>
          <p>
            <strong className="text-[#141923]">台灣房價儀表板</strong>展示之不動產交易統計、走勢圖表、預售屋解約與交易明細，均彙整自中華民國內政部不動產交易實價登錄公開資料，並經由自動化程序清洗與統計計算；待售新成屋與低度使用（空屋）數據取自內政部不動產資訊平台公開統計。由於內政部季度整批實價登錄資料<strong className="text-[#141923]">每三個月釋出一次</strong>，因此本網站亦<strong className="text-[#141923]">每三個月更新一次新一季資料</strong>（待售新成屋與空屋則隨官方每半年公布週期同步）。受限於官方原始申報時間差、欄位缺漏或清洗門檻差異，本站不對資料之絕對即時性與完整性作任何明示或默示保證。
          </p>
        </section>

        <section className="max-w-[68ch]">
          <h2 className="mb-2 text-lg font-bold text-[#141923]">2. 趨勢推估與房貸試算免責聲明</h2>
          <p>
            本站提供之未來 4 季房價走勢預測與房貸月付試算結果，係基於歷史實價登錄資料與統計演算法推估之參考數值，<strong className="text-[#141923]">僅供視覺化資料參考與市場趨勢研究之用，絕不構成任何不動產買賣、投資理財、貸款決策或正式鑑價建議</strong>。實際房屋價值受個別屋況、樓層、座向、裝潢、社區管理、總體經濟與政策法規影響甚鉅，請務必自行審慎評估並諮詢專業不動產估價師或金融機構。
          </p>
        </section>

        <section className="max-w-[68ch]">
          <h2 className="mb-2 text-lg font-bold text-[#141923]">3. 合理使用與智慧財產權</h2>
          <p>
            使用者應以合法、合理方式存取本站介面與公開圖表，不得對本站伺服器進行惡意爬蟲、阻斷服務攻擊（DoS）或未經授權之商業轉載。本站介面設計、程式碼與視覺化呈現之著作權歸站長（Doban）所有；原始實價登錄與住宅供給統計數據之權利歸屬中華民國內政部開放資料授權條款。
          </p>
        </section>

        <section className="max-w-[68ch]">
          <h2 className="mb-2 text-lg font-bold text-[#141923]">4. 責任限制與聯絡方式</h2>
          <p>
            因使用或無法使用本站提供之數據、圖表、試算結果或外部廣告連結所衍生之任何直接或間接損失，本站及開發者概不負任何賠償責任。如有任何問題，請聯繫{" "}
            <a
              href="mailto:a0977455870@gmail.com"
              className="font-bold text-[#0F4C5C] underline underline-offset-4 hover:text-[#0B3B48]"
            >
              a0977455870@gmail.com
            </a>
            。
          </p>
        </section>
      </article>
    </div>
  );
}

export default TermsDisclaimerPage;
