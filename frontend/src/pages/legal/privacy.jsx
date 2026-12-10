import React from "react";
import { Link } from "react-router-dom";
import { ArrowLeftIcon } from "@heroicons/react/24/outline";

export function PrivacyPolicyPage() {
  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#111827]">隱私權政策（Privacy Policy）</h1>
          <p className="mt-0.5 text-xs text-[#475569]">
            適用網站：台灣房價儀表板（https://doban.uk） · 最後更新：2026 年 12 月
          </p>
        </div>
        <Link
          to="/dashboard/home"
          className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:underline"
        >
          <ArrowLeftIcon className="h-3.5 w-3.5" />
          返回實價行情
        </Link>
      </div>

      <article className="rounded border border-[#E2E8F0] bg-white divide-y divide-[#E2E8F0] text-sm leading-7 text-[#334155]">
        <section className="p-5 sm:p-6 max-w-[68ch]">
          <h2 className="mb-1.5 text-base font-bold text-[#111827]">1. 適用範圍</h2>
          <p>
            本隱私權政策適用於台灣房價儀表板（https://doban.uk）所提供之網頁查詢服務，不適用於本站以外之第三方外部網站。
          </p>
        </section>

        <section className="p-5 sm:p-6 max-w-[68ch]">
          <h2 className="mb-1.5 text-base font-bold text-[#111827]">2. 連線紀錄與資料蒐集</h2>
          <p>
            本站無須註冊或登入即可使用。瀏覽過程中，伺服器與 Cloudflare CDN 會記錄一般連線技術資訊（IP 位址、瀏覽器資訊、存取時間與查詢路徑），僅用於系統維運、防禦異常流量與效能最佳化。
          </p>
        </section>

        <section className="p-5 sm:p-6 max-w-[68ch]">
          <h2 className="mb-1.5 text-base font-bold text-[#111827]">3. Google AdSense 廣告與 Cookie</h2>
          <p className="mb-2">
            本網站沒有任何商業贊助，僅使用 Google AdSense 廣告以支應網域與主機維運成本。
          </p>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>Google 及第三方供應商會使用 Cookie（含 DoubleClick Cookie），依據您先前造訪本站或其他網站的紀錄顯示廣告。</li>
            <li>
              您可隨時於{" "}
              <a
                href="https://adssettings.google.com/"
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-[#1D4ED8] hover:underline"
              >
                Google 廣告設定
              </a>{" "}
              停用個人化廣告，或參閱{" "}
              <a
                href="https://policies.google.com/technologies/ads"
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-[#1D4ED8] hover:underline"
              >
                Google 廣告隱私權與條款
              </a>
              ，亦可透過瀏覽器設定管理 Cookie。
            </li>
          </ul>
        </section>

        <section className="p-5 sm:p-6 max-w-[68ch]">
          <h2 className="mb-1.5 text-base font-bold text-[#111827]">4. 資料安全與聯絡方式</h2>
          <p>
            本站全站啟用 HTTPS 加密傳輸。若對本政策有任何疑問，請寄信至{" "}
            <a
              href="mailto:a0977455870@gmail.com"
              className="font-semibold text-[#1D4ED8] hover:underline"
            >
              a0977455870@gmail.com
            </a>{" "}
            聯繫站長（Doban）。
          </p>
        </section>
      </article>
    </div>
  );
}

export default PrivacyPolicyPage;
