import { Routes, Route } from "react-router-dom";
import { DashboardNavbar, Footer } from "@/widgets/layout";
import routes from "@/routes";

export function Dashboard() {
  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-[#F6F5F1] text-[#141923]">
      <header className="sticky top-0 z-30 border-b border-[#DEDBD2] bg-[#FFFFFF]/95 backdrop-blur-sm">
        <div className="mx-auto max-w-[1600px] px-3 sm:px-6">
          <DashboardNavbar />
        </div>
      </header>

      <div className="mx-auto flex min-h-[calc(100vh-64px)] max-w-[1600px] flex-col justify-between px-3 py-4 sm:px-6 sm:py-6 min-w-0">
        <main className="min-w-0">
          <Routes>
            {routes.map(
              ({ layout, pages }) =>
                layout === "dashboard" &&
                pages.map(({ path, element }) => (
                  <Route key={path} exact path={path} element={element} />
                ))
            )}
          </Routes>
        </main>

        <div className="mt-12">
          <Footer />
        </div>
      </div>
    </div>
  );
}

export default Dashboard;
