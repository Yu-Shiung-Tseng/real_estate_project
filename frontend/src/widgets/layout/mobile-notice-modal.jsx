import React, { useState, useEffect } from "react";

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
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[#16181D]/65 p-5"
    >
      <div className="w-full max-w-sm border border-[#16181D] bg-[#F6F5F1] p-6 text-left">
        <p
          id="mobile-notice-title"
          className="font-serif text-xl font-bold text-[#16181D]"
        >
          建議使用平板或桌機瀏覽
        </p>

        <p className="mt-3 text-sm leading-relaxed text-[#4A5260]">
          為求最佳大數據圖表、地圖與交易明細閱讀體驗，本網站建議使用平板或桌機解析度（螢幕寬度 768px 以上）。
        </p>

        <button
          type="button"
          onClick={() => setIsDismissed(true)}
          className="mt-6 w-full bg-[#0F4C5C] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0A3743] transition-colors"
        >
          仍要繼續瀏覽
        </button>
      </div>
    </div>
  );
}

MobileNoticeModal.displayName = "/src/widgets/layout/mobile-notice-modal.jsx";

export default MobileNoticeModal;
