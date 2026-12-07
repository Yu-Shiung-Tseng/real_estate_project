import React from "react";
import { Link } from "react-router-dom";
import { ArrowLeftIcon } from "@heroicons/react/24/outline";

const SECTIONS = [
  { id: "scope", label: "一、隱私權保護範圍" },
  { id: "logs", label: "二、資料蒐集與伺服器日誌" },
  { id: "adsense", label: "三、Google AdSense 與 Cookie" },
  { id: "security", label: "四、第三方連結與資料安全" },
  { id: "revision", label: "五、政策修訂與聯絡方式" },
];

export function PrivacyPolicyPage() {
  return (
    <div className="mx-auto max-w-5xl">
      <div className="flex flex-col justify-between gap-4 border-b-2 border-[#16181D] pb-6 sm:flex-row sm:items-end">
        <div className="min-w-0">
          <h1 className="font-serif text-3xl sm:text-[36px] font-bold tracking-tight text-[#16181D] leading-tight">
            隱私權政策
          </h1>
          <p className="mt-2 text-sm text-[#4A5260]">
            適用網站：台灣房價儀表板（https://doban.uk） · 最後更新：2026 年 12 月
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

      {/* 左側目錄欄 3 欄｜右側正文欄 9 欄 */}
      <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-12">
        <aside className="lg:col-span-3">
          <nav aria-label="條文目錄" className="lg:sticky lg:top-20 flex flex-col gap-2.5 border-b border-[#D8D4C9] pb-6 lg:border-b-0 lg:pb-0">
            <p className="text-xs font-bold text-[#16181D]">條文目錄</p>
            {SECTIONS.map((s) => (
              <a
                key={s.id}
                href={`#${s.id}`}
                className="text-xs text-[#4A5260] hover:text-[#0F4C5C] transition-colors"
              >
                {s.label}
              </a>
            ))}
          </nav>
        </aside>

        <article className="lg:col-span-9 divide-y divide-[#D8D4C9] text-[15px] leading-8 text-[#4A5260]">
          <section id="scope" className="scroll-mt-24 pb-7 max-w-[65ch]">
            <h2 className="mb-2.5 font-serif text-lg font-bold text-[#16181D]">一、隱私權保護範圍</h2>
            <p>
              歡迎您使用<strong className="text-[#16181D]">台灣房價儀表板</strong>（以下簡稱「本站」）。本站非常重視您的個人隱私權，本政策說明您在使用本站服務時，我們如何蒐集、處理與保護相關資訊。本政策僅適用於本站網域，不適用於本站以外之外部連結網站。
            </p>
          </section>

          <section id="logs" className="scroll-mt-24 py-7 max-w-[65ch]">
            <h2 className="mb-2.5 font-serif text-lg font-bold text-[#16181D]">二、資料蒐集與伺服器日誌</h2>
            <p>
              本站不要求註冊帳號或填寫個人身分資料即可免費瀏覽與查詢房價資料。當您瀏覽本站時，伺服器與 CDN（Cloudflare）可能會自動記錄一般連線技術資訊，例如 IP 位址、瀏覽器類型、使用時間及查詢路徑，僅供系統維運、資安防護與流量效能最佳化使用，不會用於識別特定個人身分。
            </p>
          </section>

          <section id="adsense" className="scroll-mt-24 py-7 max-w-[65ch]">
            <h2 className="mb-2.5 font-serif text-lg font-bold text-[#16181D]">三、Google AdSense 廣告與 Cookie 使用聲明</h2>
            <p className="mb-3">
              <strong className="text-[#16181D]">本網站沒有任何商業贊助，刊登 Google 廣告僅為了支付網域與架設網站之營運成本。</strong>關於第三方廣告服務之 Cookie 使用說明如下：
            </p>
            <ul className="list-disc pl-5 space-y-2.5">
              <li>
                本站使用 <strong className="text-[#16181D]">Google AdSense</strong> 作為第三方廣告聯播網服務。包含 Google 在內的第三方供應商會使用 Cookie，根據使用者先前造訪本站或其他網站的紀錄來放送個人化廣告。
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
                  className="font-bold text-[#0F4C5C] underline underline-offset-4 hover:text-[#0A3743]"
                >
                  Google 廣告設定（Ads Settings）
                </a>{" "}
                選擇停用個人化廣告，或參閱{" "}
                <a
                  href="https://policies.google.com/technologies/ads"
                  target="_blank"
                  rel="noreferrer"
                  className="font-bold text-[#0F4C5C] underline underline-offset-4 hover:text-[#0A3743]"
                >
                  Google 廣告隱私權與條款
                </a>{" "}
                了解更多詳細資訊。您亦可透過瀏覽器設定管理或停用 Cookie。
              </li>
            </ul>
          </section>

          <section id="security" className="scroll-mt-24 py-7 max-w-[65ch]">
            <h2 className="mb-2.5 font-serif text-lg font-bold text-[#16181D]">四、第三方連結與資料安全</h2>
            <p>
              本站全站透過 HTTPS（TLS）加密傳輸以保障連線安全。若本站頁面包含指向外部網站（如政府資料開放平台或廣告連結）之超連結，其隱私權保護措施悉依該外部網站規定辦理，本站不負擔連帶責任。
            </p>
          </section>

          <section id="revision" className="scroll-mt-24 pt-7 max-w-[65ch]">
            <h2 className="mb-2.5 font-serif text-lg font-bold text-[#16181D]">五、政策修訂與聯絡方式</h2>
            <p>
              本站得因應法規變更或服務調整隨時修訂本隱私權政策，修訂後內容將公告於本頁並即時生效。如對本政策有任何疑問，請來信至{" "}
              <a
                href="mailto:a0977455870@gmail.com"
                className="font-bold text-[#0F4C5C] underline underline-offset-4 hover:text-[#0A3743]"
              >
                a0977455870@gmail.com
              </a>{" "}
              與站長（Doban）聯繫。
            </p>
          </section>
        </article>
      </div>
    </div>
  );
}

export default PrivacyPolicyPage;
