import React from "react";
import { Link } from "react-router-dom";
import { ArrowLeftIcon } from "@heroicons/react/24/outline";

export function TermsDisclaimerPage() {
  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-[#111827]">使用條款與免責聲明</h1>
        <Link
          to="/dashboard/home"
          className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:underline"
        >
          <ArrowLeftIcon className="h-3.5 w-3.5" />
          返回實價行情
        </Link>
      </div>

      <article className="rounded border border-[#E2E8F0] bg-white divide-y divide-[#E2E8F0] text-sm leading-7 text-[#334155]">
        <section className="p-5 sm:p-6 max-w-[68ch]">
          <h2 className="mb-1.5 text-base font-bold text-[#111827]">1. 資料來源與更新週期</h2>
          <p>
            本站交易統計、走勢圖表、預售屋解約與成交明細皆彙整自內政部實價登錄公開資料，待售新成屋與低度使用空屋源自內政部不動產資訊平台。由於官方整批季檔每三個月釋出一次，本站亦每三個月更新新一季資料。受限於官方申報時間差與清洗門檻，本站不對資料之絕對即時性與完整性作任何明示或默示保證。
          </p>
        </section>

        <section className="p-5 sm:p-6 max-w-[68ch]">
          <h2 className="mb-1.5 text-base font-bold text-[#111827]">2. 趨勢推估與房貸試算免責</h2>
          <p>
            未來 4 季價格趨勢推估與房貸月付試算係以歷史實價登錄資料與統計公式計算，未納入未來利率、房市政策或個別屋況條件，<strong className="text-[#111827]">僅供資料研究參考，絕不構成買賣、投資、貸款或正式鑑價建議</strong>。
          </p>
        </section>

        <section className="p-5 sm:p-6 max-w-[68ch]">
          <h2 className="mb-1.5 text-base font-bold text-[#111827]">3. 合理使用與責任限制</h2>
          <p>
            請以正常方式瀏覽本站，禁止惡意爬蟲或阻斷服務攻擊。因使用本站資訊或外部連結所衍生之任何直接或間接損失，本站開發者不負賠償責任。聯絡信箱：{" "}
            <a
              href="mailto:a0977455870@gmail.com"
              className="font-semibold text-[#1D4ED8] hover:underline"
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
