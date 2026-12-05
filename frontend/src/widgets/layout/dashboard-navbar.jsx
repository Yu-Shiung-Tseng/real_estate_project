import { Link, useLocation } from "react-router-dom";

const NAV_LINKS = [
  { label: "房價儀表板", to: "/dashboard/home" },
  { label: "解約與賣壓觀察", to: "/dashboard/risk-watch" },
  { label: "關於本站", to: "/dashboard/about" },
  { label: "隱私權政策", to: "/dashboard/privacy" },
  { label: "免責聲明", to: "/dashboard/terms" },
];

export function DashboardNavbar() {
  const { pathname } = useLocation();

  return (
    <div className="flex flex-col justify-between gap-2.5 py-3 md:flex-row md:items-center">
      <Link to="/dashboard/home" className="group flex items-baseline gap-2.5 min-w-0">
        <span className="text-lg font-bold tracking-tight text-[#141923] group-hover:text-[#0F4C5C] transition-colors">
          台灣房價儀表板
        </span>
        <span className="hidden sm:inline text-xs font-medium text-[#596374]">
          實價登錄與住宅供給視覺化平台 · 每季同步更新
        </span>
      </Link>

      <nav aria-label="主導覽列" className="flex flex-wrap items-center gap-1 sm:gap-1.5">
        {NAV_LINKS.map((item) => {
          const isActive = pathname === item.to;
          return (
            <Link
              key={item.to}
              to={item.to}
              aria-current={isActive ? "page" : undefined}
              className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors duration-150 ${
                isActive
                  ? "bg-[#0F4C5C] text-white"
                  : "text-[#3F4959] hover:bg-[#EFEDE7] hover:text-[#141923]"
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
