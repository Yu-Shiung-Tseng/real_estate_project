import React, { Suspense } from "react";
import { Routes, Route } from "react-router-dom";
import { DashboardNavbar, Footer } from "@/widgets/layout";
import routes from "@/routes";

export function Dashboard() {
  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-[#F3F5F8] text-[#111827]">
      <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-white">
        <div className="mx-auto max-w-[1440px] px-3 sm:px-5">
          <DashboardNavbar />
        </div>
      </header>

      <div className="mx-auto flex min-h-[calc(100vh-49px)] max-w-[1440px] flex-col justify-between px-3 py-4 sm:px-5 sm:py-5 min-w-0">
        <main className="min-w-0">
          <Suspense
            fallback={
              <div className="rounded border border-[#E2E8F0] bg-white px-4 py-12 text-center text-sm text-[#64748B]">
                載入中...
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

        <div className="mt-10">
          <Footer />
        </div>
      </div>
    </div>
  );
}

export default Dashboard;
