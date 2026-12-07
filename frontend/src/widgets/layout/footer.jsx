import { Link } from "react-router-dom";
import { EnvelopeIcon } from "@heroicons/react/24/outline";

export function Footer({ brandName = "Doban" }) {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t-2 border-[#16181D] pt-6 pb-8">
      <div className="flex w-full flex-col justify-between gap-6 md:flex-row md:items-end">
        {/* 左側：版權宣告、更新頻率與無贊助聲明 */}
        <div className="flex flex-col gap-1.5">
          <p className="text-sm text-[#16181D]">
            &copy; {year}, made with personal interests by{" "}
            <Link
              to="/dashboard/about#contact"
              className="font-bold text-[#0F4C5C] underline underline-offset-4 hover:text-[#0A3743]"
            >
              {brandName}
            </Link>
          </p>
          <p className="text-xs text-[#4A5260] max-w-[68ch]">
            資料來源：中華民國內政部實價登錄（每三個月更新一次新一季資料）與不動產資訊平台住宅供給統計。
          </p>
          <p className="text-xs text-[#616A78] max-w-[68ch]">
            本網站沒有任何商業贊助，刊登廣告僅為了支付架設網站與網域之維運成本。
          </p>
        </div>

        {/* 右側：站內說明、政策與聯絡信封圖示 */}
        <ul className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-semibold text-[#4A5260]">
          <li>
            <Link to="/dashboard/risk-watch" className="hover:text-[#0F4C5C] transition-colors">
              解約與賣壓觀察
            </Link>
          </li>
          <li>
            <Link to="/dashboard/about" className="hover:text-[#0F4C5C] transition-colors">
              關於本站
            </Link>
          </li>
          <li>
            <Link to="/dashboard/privacy" className="hover:text-[#0F4C5C] transition-colors">
              隱私權政策
            </Link>
          </li>
          <li>
            <Link to="/dashboard/terms" className="hover:text-[#0F4C5C] transition-colors">
              使用條款與免責聲明
            </Link>
          </li>
          <li>
            <Link
              to="/dashboard/about#contact"
              title="聯絡站長"
              aria-label="聯絡站長"
              className="inline-flex items-center gap-1.5 border border-[#C8C4B8] px-2.5 py-1 text-[#16181D] hover:border-[#0F4C5C] hover:text-[#0F4C5C] transition-colors"
            >
              <EnvelopeIcon className="h-3.5 w-3.5" />
              <span>聯絡站長</span>
            </Link>
          </li>
        </ul>
      </div>
    </footer>
  );
}

Footer.displayName = "/src/widgets/layout/footer.jsx";

export default Footer;
