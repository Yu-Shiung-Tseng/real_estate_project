import PropTypes from "prop-types";
import { Link } from "react-router-dom";
import { EnvelopeIcon } from "@heroicons/react/24/outline";

export function Footer({ brandName }) {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-[#DEDBD2] py-6">
      <div className="flex w-full flex-wrap items-center justify-center gap-4 md:justify-between">
        {/* 左側：版權宣告、更新頻率與無贊助聲明 */}
        <div className="flex flex-col items-center gap-1.5 text-center md:items-start md:text-left">
          <p className="text-sm text-[#141923]">
            &copy; {year}, made with personal interests by{" "}
            <Link
              to="/dashboard/about#contact"
              className="font-bold text-[#0F4C5C] underline-offset-4 hover:underline"
            >
              {brandName}
            </Link>
          </p>
          <p className="text-xs text-[#475162] max-w-[70ch]">
            資料來源：中華民國內政部實價登錄（每三個月更新一次新一季資料）與不動產資訊平台住宅供給統計。
          </p>
          <p className="text-xs text-[#596374] max-w-[70ch]">
            本網站沒有任何商業贊助，刊登廣告僅為了支付架設網站與網域之維運成本。
          </p>
        </div>

        {/* 右側：站內說明、政策與聯絡圖示 */}
        <ul className="flex flex-wrap items-center justify-center gap-4 text-xs font-semibold text-[#3F4959]">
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
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#DEDBD2] bg-white text-[#3F4959] hover:border-[#0F4C5C] hover:bg-[#E6F1F3] hover:text-[#0F4C5C] transition-colors"
            >
              <EnvelopeIcon className="h-4 w-4" />
            </Link>
          </li>
        </ul>
      </div>
    </footer>
  );
}

Footer.defaultProps = {
  brandName: "Doban",
};

Footer.propTypes = {
  brandName: PropTypes.string,
};

Footer.displayName = "/src/widgets/layout/footer.jsx";

export default Footer;
