import { Link, useLocation } from "react-router-dom";

const NAV_LINKS = [
  { label: "實價行情", to: "/dashboard/home" },
  { label: "解約與供給賣壓", to: "/dashboard/risk-watch" },
  { label: "資料說明", to: "/dashboard/about" },
  { label: "隱私權", to: "/dashboard/privacy" },
  { label: "免責聲明", to: "/dashboard/terms" },
];

export function DashboardNavbar() {
  const { pathname } = useLocation();

  return (
    <div className="flex flex-col justify-between gap-2 py-2.5 sm:flex-row sm:items-center">
      <Link to="/dashboard/home" className="flex items-center gap-2.5 min-w-0">
        <span className="text-base font-bold tracking-tight text-[#141923] hover:text-[#0F4C5C] transition-colors">
          台灣房價儀表板
        </span>
        <span className="hidden md:inline text-xs text-[#596374]">
          內政部實價登錄每季同步
        </span>
      </Link>

      <nav aria-label="主導覽列" className="flex flex-wrap items-center gap-x-1 sm:gap-x-2 gap-y-1">
        {NAV_LINKS.map((item) => {
          const isActive = pathname === item.to;
          return (
            <Link
              key={item.to}
              to={item.to}
              aria-current={isActive ? "page" : undefined}
              className={`whitespace-nowrap rounded px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                isActive
                  ? "bg-[#E6F1F3] text-[#0B3B48]"
                  : "text-[#3F4959] hover:bg-[#F4F2EC] hover:text-[#141923]"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

DashboardNavbar.displayName = "/src/widgets/layout/dashboard-navbar.jsx";

export default DashboardNavbar;
