import React, { lazy } from "react";

const Home = lazy(() => import("@/pages/dashboard/home"));
const RiskWatchPage = lazy(() => import("@/pages/dashboard/risk-watch"));
const AboutPage = lazy(() => import("@/pages/legal/about"));
const PrivacyPolicyPage = lazy(() => import("@/pages/legal/privacy"));
const TermsDisclaimerPage = lazy(() => import("@/pages/legal/terms"));

export const routes = [
  {
    layout: "dashboard",
    pages: [
      { name: "房價儀表板", path: "/home", element: <Home /> },
      { name: "解約與賣壓觀察", path: "/risk-watch", element: <RiskWatchPage /> },
      { name: "關於本站", path: "/about", element: <AboutPage /> },
      { name: "隱私權政策", path: "/privacy", element: <PrivacyPolicyPage /> },
      { name: "免責聲明", path: "/terms", element: <TermsDisclaimerPage /> },
    ],
  },
];

export default routes;
