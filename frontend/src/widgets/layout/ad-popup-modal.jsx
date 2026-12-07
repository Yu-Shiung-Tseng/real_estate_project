import React, { useState, useEffect, useRef } from "react";
import { XMarkIcon } from "@heroicons/react/24/outline";

const POPUP_DELAY_MS = 3000;
const AD_CLIENT_ID = "ca-pub-7081505201679474";
const AD_SLOT_ID = "";

export function AdPopupModal() {
  const [isOpen, setIsOpen] = useState(false);
  const pushedRef = useRef(false);

  useEffect(() => {
    const timer = setTimeout(() => setIsOpen(true), POPUP_DELAY_MS);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || pushedRef.current) return;
    pushedRef.current = true;
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch (err) {
      console.error("AdSense render error:", err);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ad-popup-label"
      className="fixed inset-0 z-[90] flex items-center justify-center bg-[#16181D]/55 p-4"
      onClick={() => setIsOpen(false)}
    >
      <div
        className="relative w-full max-w-md border border-[#16181D] bg-[#F7F6F2]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#D8D4C9] px-5 py-3">
          <p id="ad-popup-label" className="text-xs font-semibold text-[#4A5260]">
            網站維運廣告（無商業贊助，僅支付架站成本）
          </p>
          <button
            type="button"
            aria-label="關閉廣告"
            onClick={() => setIsOpen(false)}
            className="p-1 text-[#4A5260] hover:text-[#16181D] transition-colors"
          >
            <XMarkIcon className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5">
          <div className="flex min-h-[250px] w-full flex-col items-center justify-center border border-[#D8D4C9] bg-white p-3 text-center overflow-hidden">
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

        <div className="flex justify-end border-t border-[#D8D4C9] px-5 py-3">
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            className="border border-[#16181D] bg-white px-4 py-1.5 text-xs font-semibold text-[#16181D] hover:bg-[#16181D] hover:text-white transition-colors"
          >
            關閉廣告
          </button>
        </div>
      </div>
    </div>
  );
}

AdPopupModal.displayName = "/src/widgets/layout/ad-popup-modal.jsx";

export default AdPopupModal;
