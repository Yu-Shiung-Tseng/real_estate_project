import React, { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  ArrowLeftIcon,
  CircleStackIcon,
  ShieldCheckIcon,
  ChartBarIcon,
  EnvelopeIcon,
  CalendarDaysIcon,
  MegaphoneIcon,
} from "@heroicons/react/24/outline";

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
    <div className="mx-auto max-w-4xl flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-[#141923]">
            關於本站與資料說明
          </h1>
          <p className="mt-1 text-sm text-[#475162]">
            台灣房價儀表板 — 專注於提供乾淨、直觀的實價登錄與住宅供給資料參考
          </p>
        </div>
        <Link
          to="/dashboard/home"
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#DEDBD2] bg-white px-3.5 py-2 text-xs font-semibold text-[#141923] hover:border-[#0F4C5C] hover:text-[#0F4C5C] transition-colors"
        >
          <ArrowLeftIcon className="h-4 w-4" /> 返回台灣房價儀表板
        </Link>
      </div>

      <article className="rounded-xl border border-[#DEDBD2] bg-white divide-y divide-[#ECEAE2] text-[15px] leading-8 text-[#3F4959]">
        {/* 建站初衷 */}
        <section className="p-6 sm:p-8">
          <h2 className="mb-3 text-lg font-bold text-[#141923]">平台理念與建站初衷</h2>
          <p className="max-w-[68ch]">
            <strong className="text-[#141923]">台灣房價儀表板</strong>是基於個人興趣獨立打造的公開資料平台（made with personal interests by Doban），初衷是為了讓一般民眾、首購族與關心房市趨勢的朋友，能夠用更直觀、清楚的視覺化圖表來參考台灣歷年不動產成交行情與區域供給庫存，而不再需要自行整理繁瑣龐大的原始檔案。
          </p>
        </section>

        {/* 資料來源與更新頻率 */}
        <section className="bg-[#FEF7E6]/80 p-6 sm:p-8">
          <div className="mb-2.5 flex items-center gap-2 text-[#78350F]">
            <CalendarDaysIcon className="h-5 w-5 shrink-0" />
            <h2 className="text-base font-bold">資料來源與同步更新頻率</h2>
          </div>
          <ul className="list-disc pl-5 space-y-2 max-w-[68ch] text-[#3F4959]">
            <li>
              <strong className="text-[#141923]">實價登錄成交與預售屋解約：</strong>
              均源自中華民國內政部不動產交易實價登錄公開資料（涵蓋民國 101 年迄今逾 410 萬筆清洗後交易紀錄）。由於官方季度整批資料<strong className="text-[#141923]">每三個月釋出一次</strong>，因此<strong className="text-[#141923]">本網站亦每三個月更新一次新一季資料</strong>。
            </li>
            <li>
              <strong className="text-[#141923]">待售新成屋與低度使用（空屋）統計：</strong>
              均取自內政部不動產資訊平台第二版現行方法公開統計（涵蓋全台 22 縣市與 368 鄉鎮市區），待售新成屋按季統計、低度使用空屋按半年統計，隨官方每半年發布週期同步更新。
            </li>
          </ul>
        </section>

        {/* 三大核心設計原則（扁平網格，無巢狀卡片） */}
        <section className="grid grid-cols-1 divide-y md:grid-cols-3 md:divide-y-0 md:divide-x divide-[#ECEAE2]">
          <div className="p-6">
            <div className="mb-2 flex items-center gap-2 text-[#0F4C5C]">
              <CircleStackIcon className="h-5 w-5 shrink-0" />
              <h3 className="text-[15px] font-bold text-[#141923]">官方公開資料來源</h3>
            </div>
            <p className="text-sm leading-7 text-[#475162]">
              完整涵蓋台灣 22 縣市與各鄉鎮市區，整合價量走勢、區域價格熱力圖、待售新成屋、空屋率與可搜尋排序之交易明細。
            </p>
          </div>

          <div className="p-6">
            <div className="mb-2 flex items-center gap-2 text-[#0F4C5C]">
              <ShieldCheckIcon className="h-5 w-5 shrink-0" />
              <h3 className="text-[15px] font-bold text-[#141923]">嚴謹資料清洗規則</h3>
            </div>
            <p className="text-sm leading-7 text-[#475162]">
              自動排除親友交易、員工優惠等特殊備註案件，以及畸零面積與極端異常單價，讓統計均價更貼近真實市場行情。
            </p>
          </div>

          <div className="p-6">
            <div className="mb-2 flex items-center gap-2 text-[#0F4C5C]">
              <ChartBarIcon className="h-5 w-5 shrink-0" />
              <h3 className="text-[15px] font-bold text-[#141923]">透明統計與趨勢模型</h3>
            </div>
            <p className="text-sm leading-7 text-[#475162]">
              透過季節性時間序列迴歸模型提供未來 4 季單坪趨勢與 80% 預測區間，並誠實標註回測誤差與官方期別。
            </p>
          </div>
        </section>

        {/* 模型方法 */}
        <section className="p-6 sm:p-8">
          <h2 className="mb-3 text-lg font-bold text-[#141923]">統計模型與指標說明</h2>
          <ul className="list-disc pl-5 space-y-3 max-w-[68ch]">
            <li>
              <strong className="text-[#141923]">未來 4 季房價走勢推估：</strong>
              依據選定縣市、行政區、屋齡與建物型態，擷取近 7 年歷史季度均價與成交量，以指數時間遞減加權搭配季度週期特徵與阻尼趨勢建立 Ridge 迴歸模型，並對交易量較少行政區導入縣市平滑縮減，輸出未來 4 季預估單價、80% 預測區間與回測誤差（MAPE），僅供趨勢方向參考。
            </li>
            <li>
              <strong className="text-[#141923]">熱力圖價格強度與成交熱度：</strong>
              以選定縣市在目前篩選條件下之平均單坪價（或各區平均成交件數）作為 100% 基準線，直覺對照各行政區相對價位與交易熱度。
            </li>
          </ul>
        </section>

        {/* 網站維運與廣告聲明 */}
        <section className="bg-[#F6F5F1]/70 p-6 sm:p-8">
          <div className="mb-2 flex items-center gap-2 text-[#141923]">
            <MegaphoneIcon className="h-5 w-5 text-[#0F4C5C] shrink-0" />
            <h2 className="text-base font-bold">關於網站維運與廣告</h2>
          </div>
          <p className="max-w-[68ch]">
            <strong className="text-[#141923]">本網站沒有任何商業贊助</strong>，亦不與任何建商或房仲業者合作推薦物件；若頁面放置 Google 廣告，僅是為了支付網域續約、硬體電力與架設網站的基本維運成本，感謝您的理解與支持。
          </p>
        </section>

        {/* 聯絡方式 */}
        <section id="contact" className="scroll-mt-24 bg-[#E6F1F3]/65 p-6 sm:p-8">
          <div className="mb-2 flex items-center gap-2 text-[#0B3B48]">
            <EnvelopeIcon className="h-5 w-5 shrink-0" />
            <h2 className="text-base font-bold">聯絡站長</h2>
          </div>
          <p className="max-w-[68ch] text-[#141923]">
            如果您對本站的資料呈現、功能改善建議或任何問題想交流，歡迎直接寄信至：{" "}
            <a
              href="mailto:a0977455870@gmail.com"
              className="font-bold text-[#0F4C5C] underline underline-offset-4 hover:text-[#0B3B48]"
            >
              a0977455870@gmail.com
            </a>
          </p>
        </section>
      </article>
    </div>
  );
}

export default AboutPage;
