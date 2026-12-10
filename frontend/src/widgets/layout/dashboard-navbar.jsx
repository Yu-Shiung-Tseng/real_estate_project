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
        <span className="text-base font-bold tracking-tight text-[#111827] hover:text-[#1D4ED8] transition-colors">
          台灣房價儀表板
        </span>
        <span className="hidden md:inline text-xs text-[#64748B]">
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
                  ? "bg-[#EFF6FF] text-[#1D4ED8]"
                  : "text-[#475569] hover:bg-[#F8FAFC] hover:text-[#111827]"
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
