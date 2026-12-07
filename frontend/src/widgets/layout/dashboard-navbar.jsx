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
    <div className="flex flex-col justify-between gap-2 py-3.5 md:flex-row md:items-baseline">
      <Link to="/dashboard/home" className="group flex flex-wrap items-baseline gap-x-3 gap-y-0.5 min-w-0">
        <span className="font-serif text-xl font-bold tracking-tight text-[#16181D] group-hover:text-[#0F4C5C] transition-colors">
          台灣房價儀表板
        </span>
        <span className="hidden sm:inline text-xs text-[#616A78]">
          內政部實價登錄與住宅供給觀測 · 每季同步更新
        </span>
      </Link>

      <nav aria-label="主導覽列" className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
        {NAV_LINKS.map((item) => {
          const isActive = pathname === item.to;
          return (
            <Link
              key={item.to}
              to={item.to}
              aria-current={isActive ? "page" : undefined}
              className={`whitespace-nowrap pb-1 text-xs font-semibold transition-colors duration-150 border-b-2 ${
                isActive
                  ? "border-[#0F4C5C] text-[#0F4C5C]"
                  : "border-transparent text-[#4A5260] hover:border-[#C8C4B8] hover:text-[#16181D]"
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
