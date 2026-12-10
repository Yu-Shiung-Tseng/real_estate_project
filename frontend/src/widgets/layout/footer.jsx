import { Link } from "react-router-dom";
import { EnvelopeIcon } from "@heroicons/react/24/outline";

export function Footer({ brandName = "Doban" }) {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-[#DEDBD2] pt-5 pb-6 text-xs text-[#3F4959]">
      <div className="flex w-full flex-col justify-between gap-4 md:flex-row md:items-center">
        <div className="flex flex-col gap-1">
          <p className="text-sm text-[#141923]">
            &copy; {year}, made with personal interests by{" "}
            <Link
              to="/dashboard/about#contact"
              className="font-bold text-[#0F4C5C] hover:underline"
            >
              {brandName}
            </Link>
          </p>
          <p className="text-xs text-[#3F4959]">
            資料來源：內政部實價登錄（每三個月更新新一季）與不動產資訊平台住宅供給統計。
          </p>
          <p className="text-xs text-[#596374]">
            本網站沒有任何商業贊助，刊登廣告僅為了支付架設網站與網域之維運成本。
          </p>
        </div>

        <ul className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-medium text-[#3F4959]">
          <li>
            <Link to="/dashboard/risk-watch" className="hover:text-[#0F4C5C]">
              解約與供給賣壓
            </Link>
          </li>
          <li>
            <Link to="/dashboard/about" className="hover:text-[#0F4C5C]">
              資料說明
            </Link>
          </li>
          <li>
            <Link to="/dashboard/privacy" className="hover:text-[#0F4C5C]">
              隱私權政策
            </Link>
          </li>
          <li>
            <Link to="/dashboard/terms" className="hover:text-[#0F4C5C]">
              使用條款與免責聲明
            </Link>
          </li>
          <li>
            <Link
              to="/dashboard/about#contact"
              title="聯絡站長"
              aria-label="聯絡站長"
              className="inline-flex items-center gap-1 rounded border border-[#C9C4B8] bg-white px-2.5 py-1 font-semibold text-[#141923] hover:border-[#0F4C5C] hover:text-[#0F4C5C] transition-colors"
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
