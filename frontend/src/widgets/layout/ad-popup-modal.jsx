import React, { useState, useEffect, useRef } from "react";
import { Typography, Button } from "@material-tailwind/react";
import { XMarkIcon } from "@heroicons/react/24/solid";

const POPUP_DELAY_MS = 3000;
const AD_CLIENT_ID = "ca-pub-7081505201679474";
// 若已於 Google AdSense 後台建立「多媒體廣告單元」，請將 10 碼 data-ad-slot 填入下方：
const AD_SLOT_ID = "";

export function AdPopupModal() {
  const [isOpen, setIsOpen] = useState(false);
  const pushedRef = useRef(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setIsOpen(true);
    }, POPUP_DELAY_MS);

    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        setIsOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  // 彈窗開啟時觸發 Google AdSense 渲染廣告單元（防重複 push）
  useEffect(() => {
    if (!isOpen || pushedRef.current) return;
    pushedRef.current = true;
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch (err) {
      console.error("AdSense render error:", err);
    }
  }, [isOpen]);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ad-popup-label"
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/40 backdrop-blur-[2px] p-4"
      onClick={() => setIsOpen(false)}
    >
      <div
        className="relative w-full max-w-md rounded-2xl bg-white shadow-2xl border border-blue-gray-100 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 頂部標題列 */}
        <div className="flex items-center justify-between px-5 py-3 bg-blue-gray-50/70 border-b border-blue-gray-100">
          <div className="flex items-center gap-2">
            <span className="rounded bg-blue-gray-200/80 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-blue-gray-700">
              AD
            </span>
            <Typography
              id="ad-popup-label"
              variant="small"
              color="blue-gray"
              className="font-semibold text-xs"
            >
              網站維運廣告（無商業贊助，僅支付架站成本）
            </Typography>
          </div>
          <button
            type="button"
            aria-label="關閉廣告"
            onClick={() => setIsOpen(false)}
            className="rounded-lg p-1 text-blue-gray-500 hover:bg-blue-gray-100 hover:text-blue-gray-800 transition-colors"
          >
            <XMarkIcon className="h-5 w-5" />
          </button>
        </div>

        {/* Google AdSense <ins> 廣告單元容器 */}
        <div className="p-5">
          <div className="flex min-h-[250px] w-full flex-col items-center justify-center rounded-xl border border-blue-gray-100 bg-blue-gray-50/30 p-3 text-center overflow-hidden">
            <ins
              className="adsbygoogle"
              style={{ display: "block", width: "100%", minHeight: "250px" }}
              data-ad-client={AD_CLIENT_ID}
              {...(AD_SLOT_ID ? { "data-ad-slot": AD_SLOT_ID } : {})}
              data-ad-format="auto"
              data-full-width-responsive="true"
            />
          </div>
        </div>

        {/* 底部關閉按鈕 */}
        <div className="flex justify-end px-5 pb-5">
          <Button
            variant="outlined"
            color="blue-gray"
            size="sm"
            onClick={() => setIsOpen(false)}
            className="font-bold border-blue-gray-200 hover:bg-blue-gray-50"
          >
            關閉廣告
          </Button>
        </div>
      </div>
    </div>
  );
}

AdPopupModal.displayName = "/src/widgets/layout/ad-popup-modal.jsx";

export default AdPopupModal;
