import React, { useState, useEffect } from "react";
import { ComputerDesktopIcon } from "@heroicons/react/24/outline";

const MOBILE_BREAKPOINT = 768;

export function MobileNoticeModal() {
  const [isSmallScreen, setIsSmallScreen] = useState(
    () => typeof window !== "undefined" && window.innerWidth < MOBILE_BREAKPOINT
  );
  const [isDismissed, setIsDismissed] = useState(false);

  useEffect(() => {
    const handleResize = () => {
      setIsSmallScreen(window.innerWidth < MOBILE_BREAKPOINT);
    };

    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  if (!isSmallScreen || isDismissed) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="mobile-notice-title"
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[#141923]/60 backdrop-blur-sm p-4"
    >
      <div className="w-full max-w-sm rounded-xl border border-[#DEDBD2] bg-white p-6 shadow-xl text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[#E6F1F3] text-[#0F4C5C]">
          <ComputerDesktopIcon className="h-6 w-6" />
        </div>

        <p
          id="mobile-notice-title"
          className="mb-2.5 text-lg font-bold text-[#141923]"
        >
          建議使用平板或桌機瀏覽
        </p>

        <p className="mb-6 text-sm leading-relaxed text-[#3F4959]">
          為求最佳大數據圖表與明細瀏覽體驗，本網站建議使用平板與桌機版解析度（螢幕寬度 768px 以上）。
        </p>

        <button
          type="button"
          onClick={() => setIsDismissed(true)}
          className="w-full rounded-lg bg-[#0F4C5C] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0B3B48] transition-colors"
        >
          仍要繼續瀏覽
        </button>
      </div>
    </div>
  );
}

MobileNoticeModal.displayName = "/src/widgets/layout/mobile-notice-modal.jsx";

export default MobileNoticeModal;
