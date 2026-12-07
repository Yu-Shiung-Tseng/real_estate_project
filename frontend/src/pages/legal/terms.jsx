import React from "react";
import { Link } from "react-router-dom";
import { ArrowLeftIcon } from "@heroicons/react/24/outline";

const TERMS_SECTIONS = [
  { id: "source", label: "一、資料來源與更新頻率" },
  { id: "disclaimer", label: "二、趨勢推估與房貸試算免責" },
  { id: "ip", label: "三、合理使用與智慧財產權" },
  { id: "liability", label: "四、責任限制與聯絡方式" },
];

export function TermsDisclaimerPage() {
  return (
    <div className="mx-auto max-w-5xl">
      <div className="flex flex-col justify-between gap-4 border-b-2 border-[#16181D] pb-6 sm:flex-row sm:items-end">
        <div className="min-w-0">
          <h1 className="font-serif text-3xl sm:text-[36px] font-bold tracking-tight text-[#16181D] leading-tight">
            使用條款與免責聲明
          </h1>
          <p className="mt-2 text-sm text-[#4A5260]">
            台灣房價儀表板資料更新週期、使用規範與責任聲明
          </p>
        </div>
        <Link
          to="/dashboard/home"
          className="inline-flex w-fit items-center gap-1.5 border-b border-[#16181D] pb-0.5 text-xs font-semibold text-[#16181D] hover:border-[#0F4C5C] hover:text-[#0F4C5C] transition-colors"
        >
          <ArrowLeftIcon className="h-3.5 w-3.5" />
          返回台灣房價儀表板
        </Link>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-12">
        <aside className="lg:col-span-3">
          <nav aria-label="條款索引" className="lg:sticky lg:top-20 flex flex-col gap-2.5 border-b border-[#D8D4C9] pb-6 lg:border-b-0 lg:pb-0">
            <p className="text-xs font-bold text-[#16181D]">條款索引</p>
            {TERMS_SECTIONS.map((s) => (
              <a
                key={s.id}
                href={`#${s.id}`}
                className="text-xs text-[#4A5260] hover:text-[#0F4C5C] transition-colors"
              >
                {s.label}
              </a>
            ))}
          </nav>
        </aside>

        <article className="lg:col-span-9 divide-y divide-[#D8D4C9] text-[15px] leading-8 text-[#4A5260]">
          <section id="source" className="scroll-mt-24 pb-7 max-w-[65ch]">
            <h2 className="mb-2.5 font-serif text-lg font-bold text-[#16181D]">一、資料來源與更新頻率說明</h2>
            <p>
              <strong className="text-[#16181D]">台灣房價儀表板</strong>展示之不動產交易統計、走勢圖表、預售屋解約與交易明細，均彙整自中華民國內政部不動產交易實價登錄公開資料，並經由自動化程序清洗與統計計算；待售新成屋與低度使用（空屋）數據取自內政部不動產資訊平台公開統計。由於內政部季度整批實價登錄資料<strong className="text-[#16181D]">每三個月釋出一次</strong>，因此本網站亦<strong className="text-[#16181D]">每三個月更新一次新一季資料</strong>（待售新成屋與空屋則隨官方每半年公布週期同步）。受限於官方原始申報時間差、欄位缺漏或清洗門檻差異，本站不對資料之絕對即時性與完整性作任何明示或默示保證。
            </p>
          </section>

          <section id="disclaimer" className="scroll-mt-24 py-7 max-w-[65ch]">
            <h2 className="mb-2.5 font-serif text-lg font-bold text-[#16181D]">二、趨勢推估與房貸試算免責聲明</h2>
            <p>
              本站提供之未來 4 季房價走勢預測與房貸月付試算結果，係基於歷史實價登錄資料與統計演算法推估之參考數值，<strong className="text-[#16181D]">僅供視覺化資料參考與市場趨勢研究之用，絕不構成任何不動產買賣、投資理財、貸款決策或正式鑑價建議</strong>。實際房屋價值受個別屋況、樓層、座向、裝潢、社區管理、總體經濟與政策法規影響甚鉅，請務必自行審慎評估並諮詢專業不動產估價師或金融機構。
            </p>
          </section>

          <section id="ip" className="scroll-mt-24 py-7 max-w-[65ch]">
            <h2 className="mb-2.5 font-serif text-lg font-bold text-[#16181D]">三、合理使用與智慧財產權</h2>
            <p>
              使用者應以合法、合理方式存取本站介面與公開圖表，不得對本站伺服器進行惡意爬蟲、阻斷服務攻擊（DoS）或未經授權之商業轉載。本站介面設計、程式碼與視覺化呈現之著作權歸站長（Doban）所有；原始實價登錄與住宅供給統計數據之權利歸屬中華民國內政部開放資料授權條款。
            </p>
          </section>

          <section id="liability" className="scroll-mt-24 pt-7 max-w-[65ch]">
            <h2 className="mb-2.5 font-serif text-lg font-bold text-[#16181D]">四、責任限制與聯絡方式</h2>
            <p>
              因使用或無法使用本站提供之數據、圖表、試算結果或外部廣告連結所衍生之任何直接或間接損失，本站及開發者概不負任何賠償責任。如有任何問題，請聯繫{" "}
              <a
                href="mailto:a0977455870@gmail.com"
                className="font-bold text-[#0F4C5C] underline underline-offset-4 hover:text-[#0A3743]"
              >
                a0977455870@gmail.com
              </a>
              。
            </p>
          </section>
        </article>
      </div>
    </div>
  );
}

export default TermsDisclaimerPage;
