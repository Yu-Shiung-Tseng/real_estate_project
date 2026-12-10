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
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[#0F172A]/60 p-4"
    >
      <div className="w-full max-w-sm rounded border border-[#CBD5E1] bg-white p-5 text-left">
        <p id="mobile-notice-title" className="text-base font-bold text-[#111827]">
          建議使用平板或桌機瀏覽
        </p>

        <p className="mt-2 text-sm leading-relaxed text-[#475569]">
          本網站包含走勢圖、行政區熱力圖與多欄位交易明細表，建議使用螢幕寬度 768px 以上裝置檢視以獲得完整畫面。
        </p>

        <button
          type="button"
          onClick={() => setIsDismissed(true)}
          className="mt-5 w-full rounded bg-[#1D4ED8] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1E40AF] transition-colors"
        >
          繼續瀏覽
        </button>
      </div>
    </div>
  );
}

MobileNoticeModal.displayName = "/src/widgets/layout/mobile-notice-modal.jsx";

export default MobileNoticeModal;
