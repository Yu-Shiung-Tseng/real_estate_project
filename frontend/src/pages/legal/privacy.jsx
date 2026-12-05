import React from "react";
import { Link } from "react-router-dom";
import { ArrowLeftIcon } from "@heroicons/react/24/outline";

export function PrivacyPolicyPage() {
  return (
    <div className="mx-auto max-w-4xl flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-[#141923]">
            隱私權政策（Privacy Policy）
          </h1>
          <p className="mt-1 text-sm text-[#475162]">
            適用網站：台灣房價儀表板（https://doban.uk）
          </p>
        </div>
        <Link
          to="/dashboard/home"
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#DEDBD2] bg-white px-3.5 py-2 text-xs font-semibold text-[#141923] hover:border-[#0F4C5C] hover:text-[#0F4C5C] transition-colors"
        >
          <ArrowLeftIcon className="h-4 w-4" /> 返回台灣房價儀表板
        </Link>
      </div>

      <article className="rounded-xl border border-[#DEDBD2] bg-white p-6 sm:p-10 flex flex-col gap-6 text-[15px] leading-8 text-[#3F4959]">
        <p className="text-xs font-medium text-[#596374]">
          最後更新日期：2026 年 12 月 6 日｜適用網站：台灣房價儀表板（https://doban.uk）
        </p>

        <section className="max-w-[68ch]">
          <h2 className="mb-2 text-lg font-bold text-[#141923]">1. 隱私權保護範圍</h2>
          <p>
            歡迎您使用<strong className="text-[#141923]">台灣房價儀表板</strong>（以下簡稱「本站」）。本站非常重視您的個人隱私權，本政策說明您在使用本站服務時，我們如何蒐集、處理與保護相關資訊。本政策僅適用於本站網域，不適用於本站以外之外部連結網站。
          </p>
        </section>

        <section className="max-w-[68ch]">
          <h2 className="mb-2 text-lg font-bold text-[#141923]">2. 資料蒐集與伺服器日誌</h2>
          <p>
            本站不要求註冊帳號或填寫個人身分資料即可免費瀏覽與查詢房價資料。當您瀏覽本站時，伺服器與 CDN（Cloudflare）可能會自動記錄一般連線技術資訊，例如 IP 位址、瀏覽器類型、使用時間及查詢路徑，僅供系統維運、資安防護與流量效能最佳化使用，不會用於識別特定個人身分。
          </p>
        </section>

        <section className="max-w-[68ch]">
          <h2 className="mb-2 text-lg font-bold text-[#141923]">3. Google AdSense 廣告與 Cookie 使用聲明</h2>
          <p className="mb-3">
            <strong className="text-[#141923]">本網站沒有任何商業贊助，刊登 Google 廣告僅為了支付網域與架設網站之營運成本。</strong>關於第三方廣告服務之 Cookie 使用說明如下：
          </p>
          <ul className="list-disc pl-6 space-y-2.5">
            <li>
              本站使用 <strong className="text-[#141923]">Google AdSense</strong> 作為第三方廣告聯播網服務。包含 Google 在內的第三方供應商會使用 Cookie，根據使用者先前造訪本站或其他網站的紀錄來放送個人化廣告。
            </li>
            <li>
              Google 使用廣告 Cookie（包含 DoubleClick Cookie），讓 Google 及其合作夥伴能依據使用者造訪本站與網際網路上其他網站的紀錄，向使用者顯示更相關的廣告內容。
            </li>
            <li>
              使用者可隨時前往{" "}
              <a
                href="https://adssettings.google.com/"
                target="_blank"
                rel="noreferrer"
                className="font-bold text-[#0F4C5C] underline underline-offset-4 hover:text-[#0B3B48]"
              >
                Google 廣告設定（Ads Settings）
              </a>{" "}
              選擇停用個人化廣告，或參閱{" "}
              <a
                href="https://policies.google.com/technologies/ads"
                target="_blank"
                rel="noreferrer"
                className="font-bold text-[#0F4C5C] underline underline-offset-4 hover:text-[#0B3B48]"
              >
                Google 廣告隱私權與條款
              </a>{" "}
              了解更多詳細資訊。您亦可透過瀏覽器設定管理或停用 Cookie。
            </li>
          </ul>
        </section>

        <section className="max-w-[68ch]">
          <h2 className="mb-2 text-lg font-bold text-[#141923]">4. 第三方連結與資料安全</h2>
          <p>
            本站全站透過 HTTPS（TLS）加密傳輸以保障連線安全。若本站頁面包含指向外部網站（如政府資料開放平台或廣告連結）之超連結，其隱私權保護措施悉依該外部網站規定辦理，本站不負擔連帶責任。
          </p>
        </section>

        <section className="max-w-[68ch]">
          <h2 className="mb-2 text-lg font-bold text-[#141923]">5. 政策修訂與聯絡方式</h2>
          <p>
            本站得因應法規變更或服務調整隨時修訂本隱私權政策，修訂後內容將公告於本頁並即時生效。如對本政策有任何疑問，請來信至{" "}
            <a
              href="mailto:a0977455870@gmail.com"
              className="font-bold text-[#0F4C5C] underline underline-offset-4 hover:text-[#0B3B48]"
            >
              a0977455870@gmail.com
            </a>{" "}
            與站長（Doban）聯繫。
          </p>
        </section>
      </article>
    </div>
  );
}

export default PrivacyPolicyPage;
