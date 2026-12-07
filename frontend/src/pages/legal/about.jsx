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
    <div className="mx-auto max-w-5xl">
      {/* 雜誌刊頭式頁首（無外框卡片、強字階對比） */}
      <div className="flex flex-col justify-between gap-4 border-b-2 border-[#16181D] pb-6 sm:flex-row sm:items-end">
        <div className="min-w-0">
          <h1 className="font-serif text-3xl sm:text-[36px] font-bold tracking-tight text-[#16181D] leading-tight">
            關於本站與資料說明
          </h1>
          <p className="mt-2 text-sm text-[#4A5260] max-w-[60ch]">
            台灣房價儀表板 — 專注於提供乾淨、透明、無商業干擾的實價登錄與住宅供給觀測
          </p>
        </div>
        <Link
          to="/dashboard/home"
          className="inline-flex w-fit items-center gap-1.5 border-b border-[#16181D] pb-0.5 text-xs font-semibold text-[#16181D] hover:border-[#0F4C5C] hover:text-[#0F4C5C] transition-colors"
        >
          <ArrowLeftIcon className="h-3.5 w-3.5" />
          返回台灣房價儀表板
        </Link>
      </div>

      {/* 編輯式非對稱雙欄章節（左欄章節題名 4 欄｜右欄 65ch 正文 8 欄，細線分隔） */}
      <article className="divide-y divide-[#D8D4C9] text-[15px] leading-8 text-[#4A5260]">
        <section className="grid grid-cols-1 gap-4 py-8 md:grid-cols-12 md:gap-8">
          <h2 className="md:col-span-4 font-serif text-lg font-bold text-[#16181D]">
            平台理念與建站初衷
          </h2>
          <div className="md:col-span-8 max-w-[65ch]">
            <p>
              <strong className="text-[#16181D]">台灣房價儀表板</strong>是基於個人興趣獨立打造的公開資料平台（made with personal interests by Doban），初衷是讓一般民眾、首購族與關心房市趨勢的朋友，不必自行下載與清洗數百萬筆原始檔案，也能以清楚直觀的價量走勢、熱力圖與供給庫存掌握區域行情。
            </p>
          </div>
        </section>

        <section className="grid grid-cols-1 gap-4 py-8 md:grid-cols-12 md:gap-8">
          <h2 className="md:col-span-4 font-serif text-lg font-bold text-[#16181D]">
            資料來源與同步週期
          </h2>
          <div className="md:col-span-8 max-w-[65ch] space-y-4">
            <div>
              <h3 className="text-sm font-bold text-[#0F4C5C]">實價登錄成交與預售屋解約</h3>
              <p className="mt-1">
                均源自中華民國內政部不動產交易實價登錄公開資料（涵蓋民國 101 年迄今逾 410 萬筆清洗後紀錄）。由於官方季度整批資料<strong className="text-[#16181D]">每三個月釋出一次</strong>，因此<strong className="text-[#16181D]">本網站亦每三個月同步更新一次新一季資料</strong>。
              </p>
            </div>
            <div className="border-t border-[#E5E2D9] pt-4">
              <h3 className="text-sm font-bold text-[#0F4C5C]">待售新成屋與低度使用（空屋）</h3>
              <p className="mt-1">
                取自內政部不動產資訊平台第二版現行方法統計（涵蓋全台 22 縣市與 368 鄉鎮市區）。待售新成屋按季統計、低度使用空屋按半年統計，隨官方發布週期同步更新。
              </p>
            </div>
          </div>
        </section>

        <section className="grid grid-cols-1 gap-4 py-8 md:grid-cols-12 md:gap-8">
          <h2 className="md:col-span-4 font-serif text-lg font-bold text-[#16181D]">
            資料清洗與統計方法
          </h2>
          <div className="md:col-span-8 max-w-[65ch] space-y-5">
            <div>
              <h3 className="text-sm font-bold text-[#16181D]">嚴謹異常值過濾</h3>
              <p className="mt-1">
                自動排除親友交易、員工優惠等特殊備註案件，以及純土地、純車位、畸零面積與極端異常單價，讓統計均價貼近一般住宅真實行情。
              </p>
            </div>
            <div className="border-t border-[#E5E2D9] pt-4">
              <h3 className="text-sm font-bold text-[#16181D]">未來 4 季房價走勢推估</h3>
              <p className="mt-1">
                擷取選定篩選條件下近 7 年歷史季度均價與成交量，以指數時間遞減加權搭配季度週期與阻尼趨勢建立 Ridge 迴歸模型，並對交易量較少行政區導入縣市平滑縮減，輸出未來 4 季預估單價、80% 預測區間與回測誤差（MAPE），僅供趨勢方向參考。
              </p>
            </div>
            <div className="border-t border-[#E5E2D9] pt-4">
              <h3 className="text-sm font-bold text-[#16181D]">熱力圖價格強度與成交熱度</h3>
              <p className="mt-1">
                以選定縣市在目前篩選條件下之平均單坪價（或各區平均成交件數）作為 100% 基準線，直覺呈現各行政區的相對價位高低與交易量集中度。
              </p>
            </div>
          </div>
        </section>

        <section className="grid grid-cols-1 gap-4 py-8 md:grid-cols-12 md:gap-8">
          <h2 className="md:col-span-4 font-serif text-lg font-bold text-[#16181D]">
            網站維運與廣告原則
          </h2>
          <div className="md:col-span-8 max-w-[65ch]">
            <p>
              <strong className="text-[#16181D]">本網站沒有任何商業贊助</strong>，亦不與任何建商或房仲業者合作推薦物件；若頁面放置 Google 廣告，僅為了支付網域續約、硬體電力與架設網站之基本維運成本，感謝您的理解與支持。
            </p>
          </div>
        </section>

        <section
          id="contact"
          className="scroll-mt-24 grid grid-cols-1 gap-4 py-8 md:grid-cols-12 md:gap-8"
        >
          <h2 className="md:col-span-4 font-serif text-lg font-bold text-[#0F4C5C]">
            聯絡站長
          </h2>
          <div className="md:col-span-8 max-w-[65ch]">
            <p className="text-[#16181D]">
              如果您對本站的資料呈現、功能建議或任何問題想交流，歡迎直接來信：
            </p>
            <p className="mt-2">
              <a
                href="mailto:a0977455870@gmail.com"
                className="font-serif text-lg font-bold text-[#0F4C5C] underline underline-offset-4 hover:text-[#0A3743]"
              >
                a0977455870@gmail.com
              </a>
            </p>
          </div>
        </section>
      </article>
    </div>
  );
}

export default AboutPage;
