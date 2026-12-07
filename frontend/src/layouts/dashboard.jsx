import React, { Suspense } from "react";
import { Routes, Route } from "react-router-dom";
import { DashboardNavbar, Footer } from "@/widgets/layout";
import routes from "@/routes";

export function Dashboard() {
  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-[#F6F5F1] text-[#16181D]">
      <header className="sticky top-0 z-30 border-b border-[#D8D4C9] bg-[#F6F5F1]">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-8">
          <DashboardNavbar />
        </div>
      </header>

      <div className="mx-auto flex min-h-[calc(100vh-57px)] max-w-[1440px] flex-col justify-between px-4 py-6 sm:px-8 sm:py-10 min-w-0">
        <main className="min-w-0">
          <Suspense
            fallback={
              <div className="border-t-2 border-[#16181D] py-16 text-sm text-[#4A5260]">
                載入頁面模組中...
              </div>
            }
          >
            <Routes>
              {routes.map(
                ({ layout, pages }) =>
                  layout === "dashboard" &&
                  pages.map(({ path, element }) => (
                    <Route key={path} exact path={path} element={element} />
                  ))
              )}
            </Routes>
          </Suspense>
        </main>

        <div className="mt-16 sm:mt-20">
          <Footer />
        </div>
      </div>
    </div>
  );
}

export default Dashboard;
