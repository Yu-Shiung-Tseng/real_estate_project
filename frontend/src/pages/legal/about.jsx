import React, { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowLeftIcon } from "@heroicons/react/24/outline";

export function AboutPage() {
  const { hash } = useLocation();

  useEffect(() => {
    if (hash === "#contact") {
      const target = document.getElementById("contact");
      if (target) {
        setTimeout(() => {
          target.scrollIntoView({ behavior: "smooth", block: "center" });
        }, 80);
      }
    }
  }, [hash]);

  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-[#111827]">關於本站與資料處理口徑</h1>
        <Link
          to="/dashboard/home"
          className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:underline"
        >
          <ArrowLeftIcon className="h-3.5 w-3.5" />
          返回實價行情
        </Link>
      </div>

      <article className="rounded border border-[#E2E8F0] bg-white divide-y divide-[#E2E8F0] text-sm leading-7 text-[#334155]">
        <section className="p-5 sm:p-6">
          <h2 className="mb-2 text-base font-bold text-[#111827]">建站目的</h2>
          <p className="max-w-[68ch]">
            台灣房價儀表板由個人基於興趣獨立建置與維護（made with personal interests by Doban），整理內政部實價登錄與不動產資訊平台公開檔案，方便自住買家直接查詢各縣市與行政區房價走勢、區域價位熱力分佈與住宅供給庫存。
          </p>
        </section>

        <section className="p-5 sm:p-6">
          <h2 className="mb-2 text-base font-bold text-[#111827]">資料來源與更新頻率</h2>
          <ul className="list-disc pl-5 space-y-1.5 max-w-[68ch]">
            <li>
              <strong className="text-[#111827]">實價登錄成交與預售屋解約</strong>：源自內政部不動產交易實價登錄公開整批資料。因官方整批季檔<strong className="text-[#111827]">每三個月釋出一次</strong>，本站亦<strong className="text-[#111827]">每三個月同步更新新一季資料</strong>。
            </li>
            <li>
              <strong className="text-[#111827]">待售新成屋與低度使用（空屋）</strong>：源自內政部不動產資訊平台第二版現行方法統計（22 縣市與 368 鄉鎮市區），待售新成屋按季統計、低度使用空屋按半年統計，隨官方發布週期同步。
            </li>
          </ul>
        </section>

        <section className="p-5 sm:p-6">
          <h2 className="mb-2 text-base font-bold text-[#111827]">資料清洗與統計口徑</h2>
          <ul className="list-disc pl-5 space-y-2 max-w-[68ch]">
            <li>
              <strong className="text-[#111827]">純住宅範圍</strong>：僅納入住宅大樓、華廈、公寓、透天厝與套房；排除純土地、純車位、店面、商辦、工業廠房、倉庫與農舍，並限定合理單價（2～400 萬/坪）與住宅面積（3～300 坪）。
            </li>
            <li>
              <strong className="text-[#111827]">以實際交易日期歸季</strong>：所有季度走勢均以「實際交易日期」換算民國年與季別（並排除早於 2012 年或超過當期之異常登錄日），不使用內政部 ZIP 檔釋出季別，避免申報時間差造成走勢位移。
            </li>
            <li>
              <strong className="text-[#111827]">成屋與預售分離、剔除已解約</strong>：資料明確區分成屋與預售屋（可於主頁獨立篩選），並自成交統計表中完全排除已解約之預售屋紀錄。
            </li>
            <li>
              <strong className="text-[#111827]">車位拆算處理</strong>：有同時申報車位面積與車位總價之案件，均已扣除車位面積與價格計算純屋單價與坪數；若僅有車位面積但車位總價為 0（未拆算車位），則於均價與中位數統計中排除以避免拉低單價，並於明細表中明確標示。
            </li>
            <li>
              <strong className="text-[#111827]">特殊交易排除</strong>：自動排除備註含親友、二親等、關係人、員工、借名、持分、共有人、法拍、標售、合建、毛胚等非常態交易。
            </li>
            <li>
              <strong className="text-[#111827]">未來 4 季趨勢推估</strong>：依真實日曆季距建立阻尼季節性時間序列，融合近期動能與長期斜率，並以相同函式執行 4 季滾動樣本外回測（MAPE）與區間校準。模型純依歷史價量推估，未納入利率、政策或信用管制變數，僅供趨勢參考。
            </li>
          </ul>
        </section>

        <section className="p-5 sm:p-6">
          <h2 className="mb-2 text-base font-bold text-[#111827]">網站維運與廣告說明</h2>
          <p className="max-w-[68ch]">
            <strong className="text-[#111827]">本網站沒有任何商業贊助</strong>，亦不與建商或房仲合作業配。本站僅透過 Google AdSense 自動廣告支付網域與伺服器維運成本。
          </p>
        </section>

        <section id="contact" className="scroll-mt-20 p-5 sm:p-6 bg-[#F8FAFC]">
          <h2 className="mb-1.5 text-base font-bold text-[#111827]">聯絡站長</h2>
          <p className="max-w-[68ch]">
            若對資料口徑、錯誤回報或功能建議有任何想法，歡迎寄信至{" "}
            <a
              href="mailto:a0977455870@gmail.com"
              className="font-bold text-[#1D4ED8] hover:underline"
            >
              a0977455870@gmail.com
            </a>
            。
          </p>
        </section>
      </article>
    </div>
  );
}

export default AboutPage;
