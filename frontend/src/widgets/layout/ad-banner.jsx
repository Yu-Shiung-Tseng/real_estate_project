import React from "react";

/**
 * 符合 Google AdSense 政策的頁面內嵌橫幅廣告元件（純 Tailwind，不依賴外部 UI 框架）。
 */
export function AdBanner({ slotName = "橫幅廣告版位" }) {
  /*
   * React.useEffect(() => {
   *   try {
   *     (window.adsbygoogle = window.adsbygoogle || []).push({});
   *   } catch (err) {
   *     console.error("AdSense banner render error:", err);
   *   }
   * }, []);
   */

  return (
    <div className="border-y border-[#D8D4C9] bg-[#F1EFE9] py-4 px-4">
      <div className="mb-2 flex items-center justify-between text-xs text-[#596374]">
        <span className="font-semibold tracking-wide uppercase">Advertisement · 網站維運廣告</span>
        <span>本站無商業贊助，廣告收益僅供支付架站成本</span>
      </div>

      <div className="flex min-h-[96px] w-full flex-col items-center justify-center border border-dashed border-[#C7C2B6] bg-[#F7F6F2] px-4 py-4 text-center">
        {/*
          審核通過後請移除下方佔位文字並取消註解此 <ins> 區塊，並填入後台產生的 data-ad-slot：
          <ins
            className="adsbygoogle"
            style={{ display: "block", width: "100%" }}
            data-ad-client="ca-pub-7081505201679474"
            data-ad-slot="XXXXXXXXXX"
            data-ad-format="horizontal"
            data-full-width-responsive="true"
          />
        */}
        <p className="text-sm font-semibold text-[#4A5260]">{slotName}（Google AdSense Responsive Banner）</p>
        <p className="mt-0.5 text-xs text-[#646D7A]">
          待申請核准後將於此處自動顯示自適應橫幅廣告，不干擾圖表與明細閱讀
        </p>
      </div>
    </div>
  );
}

AdBanner.displayName = "/src/widgets/layout/ad-banner.jsx";

export default AdBanner;
