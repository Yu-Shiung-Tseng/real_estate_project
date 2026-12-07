r"""
匯入內政部不動產資訊平台（pip.moi.gov.tw/Publicize/Info/E1040）官方公開資料：
1. 低度使用（用電）住宅（現行第二版方法，每半年：縣市＋鄉鎮市區宅數與空屋率 %）
2. 待售新成屋（現行第二版方法，每季：縣市＋鄉鎮市區宅數）

執行方式：
  .\.venv\Scripts\python.exe src\import_housing_supply.py
"""
import argparse
import csv
import http.cookiejar
import io
import os
import re
import socket
import ssl
import time
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed

import certifi
from dotenv import load_dotenv
from sqlalchemy import create_engine, text

load_dotenv()
DB_URL = os.getenv("DATABASE_URL")
if not DB_URL:
    raise ValueError("⚠️ 環境變數 DATABASE_URL 尚未設定！請檢查 .env 檔或環境設定。")
if "@db:5432" in DB_URL:
    try:
        socket.gethostbyname("db")
    except socket.gaierror:
        DB_URL = DB_URL.replace("@db:5432", "@127.0.0.1:5433")
E1040_URL = "https://pip.moi.gov.tw/Publicize/Info/E1040"


def make_ssl_context(insecure: bool = False):
    if insecure:
        ctx = ssl.create_default_context()
        ctx.check_hostname = False
        ctx.verify_mode = ssl.CERT_NONE
        return ctx
    return ssl.create_default_context(cafile=certifi.where())


def make_opener(insecure: bool = False):
    cj = http.cookiejar.CookieJar()
    opener = urllib.request.build_opener(
        urllib.request.HTTPCookieProcessor(cj),
        urllib.request.HTTPSHandler(context=make_ssl_context(insecure=insecure)),
    )
    opener.addheaders = [
        ("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"),
    ]
    return opener


def get_session_metadata(opener):
    page = opener.open(E1040_URL, timeout=25).read().decode("utf-8", errors="replace")
    tok_match = re.search(r'name="__RequestVerificationToken"[^>]*value="([^"]+)"', page)
    if not tok_match:
        raise RuntimeError("無法取得 E1040 頁面驗證權杖")
    token = tok_match.group(1)

    def extract_opts(select_id):
        m = re.search(rf'id="{select_id}"[^>]*>(.*?)</select>', page, re.S)
        if not m:
            return []
        return [
            (val.strip(), re.sub(r"\s+", " ", lbl).strip())
            for val, lbl in re.findall(r'<option[^>]*value="([^"]*)"[^>]*>(.*?)</option>', m.group(1), re.S)
            if val.strip()
        ]

    vacant_periods = [v for v, _ in extract_opts("q5_ddate_sel")]
    newbuild_periods = [v for v, _ in extract_opts("q6_ddate_sel")]
    cities = extract_opts("q5_city_sel")
    return token, vacant_periods, newbuild_periods, cities


def download_csv(opener, token, f01, f02, f03):
    payload = urllib.parse.urlencode({
        "F01": f01,
        "F02": f02,
        "F03": f03,
        "F04": "",
        "F05": "",
        "F06": "",
        "__RequestVerificationToken": token,
    }).encode("utf-8")
    req = urllib.request.Request(E1040_URL, data=payload, method="POST")
    req.add_header("Content-Type", "application/x-www-form-urlencoded")
    for attempt in range(3):
        try:
            with opener.open(req, timeout=25) as resp:
                raw = resp.read()
            try:
                return raw.decode("utf-8-sig")
            except UnicodeDecodeError:
                return raw.decode("cp950", errors="replace")
        except Exception:
            if attempt == 2:
                raise
            time.sleep(0.8 * (attempt + 1))
    return ""


def normalize_city(name: str) -> str:
    n = (name or "").strip().replace("台", "臺")
    return n


def normalize_town(name: str) -> str:
    n = (name or "").strip()
    if n in ("", "合計", "總計", "全區", "全國"):
        return "全區"
    return n


def parse_int(val):
    s = str(val or "").strip().replace(",", "")
    if not s or s in ("-", "—", "N/A", "null"):
        return None
    try:
        return int(round(float(s)))
    except ValueError:
        return None


def parse_float(val):
    s = str(val or "").strip().replace(",", "").replace("%", "")
    if not s or s in ("-", "—", "N/A", "null"):
        return None
    try:
        return round(float(s), 2)
    except ValueError:
        return None


def parse_vacant_period(p: str):
    m = re.match(r"^(\d{2,3})H([12])$", p)
    if m:
        return int(m.group(1)), int(m.group(2))
    m2 = re.match(r"^(\d{2,3})$", p)
    if m2:
        return int(m2.group(1)), 2
    return None, None


def parse_quarter_period(p: str):
    m = re.match(r"^(\d{2,3})Q([1-4])$", p)
    if m:
        return int(m.group(1)), int(m.group(2))
    return None, None


def parse_vacant_csv(csv_text: str, period: str):
    roc_year, half_year = parse_vacant_period(period)
    if roc_year is None:
        return []
    rows = []
    reader = csv.reader(io.StringIO(csv_text))
    header = next(reader, None)
    if not header:
        return []
    for rec in reader:
        if len(rec) < 4:
            continue
        city = normalize_city(rec[0])
        town = normalize_town(rec[1])
        cnt = parse_int(rec[2])
        rate = parse_float(rec[3])
        if not city or cnt is None:
            continue
        rows.append({
            "period": period,
            "roc_year": roc_year,
            "half_year": half_year,
            "city": city,
            "township": town,
            "vacant_count": cnt,
            "vacant_rate": rate,
        })
    return rows


def parse_newbuild_csv(csv_text: str, period: str):
    roc_year, quarter = parse_quarter_period(period)
    if roc_year is None:
        return []
    rows = []
    reader = csv.reader(io.StringIO(csv_text))
    header = next(reader, None)
    if not header:
        return []
    for rec in reader:
        if len(rec) < 3:
            continue
        city = normalize_city(rec[0])
        town = normalize_town(rec[1])
        cnt = parse_int(rec[2])
        if not city or cnt is None:
            continue
        rows.append({
            "period": period,
            "roc_year": roc_year,
            "quarter": quarter,
            "city": city,
            "township": town,
            "unsold_count": cnt,
        })
    return rows


def ensure_tables(engine):
    with engine.begin() as conn:
        conn.execute(text("""
            CREATE TABLE IF NOT EXISTS housing_vacancy_stats (
                period VARCHAR(16) NOT NULL,
                roc_year INTEGER NOT NULL,
                half_year INTEGER NOT NULL,
                city VARCHAR(20) NOT NULL,
                township VARCHAR(30) NOT NULL,
                vacant_count INTEGER NOT NULL,
                vacant_rate NUMERIC(6, 2),
                PRIMARY KEY (period, city, township)
            );
            CREATE INDEX IF NOT EXISTS idx_vacancy_city_town
                ON housing_vacancy_stats (city, township, roc_year DESC, half_year DESC);

            CREATE TABLE IF NOT EXISTS housing_newbuild_unsold_stats (
                period VARCHAR(16) NOT NULL,
                roc_year INTEGER NOT NULL,
                quarter INTEGER NOT NULL,
                city VARCHAR(20) NOT NULL,
                township VARCHAR(30) NOT NULL,
                unsold_count INTEGER NOT NULL,
                PRIMARY KEY (period, city, township)
            );
            CREATE INDEX IF NOT EXISTS idx_newbuild_city_town
                ON housing_newbuild_unsold_stats (city, township, roc_year DESC, quarter DESC);
        """))


def main():
    parser = argparse.ArgumentParser(description="從內政部不動產資訊平台匯入待售新成屋與空屋統計")
    parser.add_argument(
        "--insecure",
        action="store_true",
        help="僅於上游政府網站憑證鏈異常時手動略過 TLS 憑證驗證（預設啟用完整驗證）",
    )
    args = parser.parse_args()

    engine = create_engine(DB_URL, pool_pre_ping=True)
    ensure_tables(engine)

    opener = make_opener(insecure=args.insecure)
    token, vacant_periods_all, newbuild_periods_all, cities = get_session_metadata(opener)
    print(f"Found {len(vacant_periods_all)} vacant periods, {len(newbuild_periods_all)} newbuild quarters, {len(cities)} city codes")

    # 測試全國代碼 10000 是否已包含所有鄉鎮市區，或僅含縣市合計
    sample_v = parse_vacant_csv(download_csv(opener, token, "DataGroup3", vacant_periods_all[0], "10000"), vacant_periods_all[0])
    sample_n = parse_newbuild_csv(download_csv(opener, token, "DataGroup4", newbuild_periods_all[0], "10000"), newbuild_periods_all[0])
    print(f"Sample 10000 check: vacant_rows={len(sample_v)}, newbuild_rows={len(sample_n)}")

    # 挑選近 6 年（民國 109 年迄今，第二版現行一致口徑）
    vacant_periods = [p for p in vacant_periods_all if (parse_vacant_period(p)[0] or 0) >= 109]
    newbuild_periods = [p for p in newbuild_periods_all if (parse_quarter_period(p)[0] or 0) >= 109]
    print(f"Target vacant periods ({len(vacant_periods)}): {vacant_periods}")
    print(f"Target newbuild quarters ({len(newbuild_periods)}): {newbuild_periods[:6]} ... {newbuild_periods[-3:]}")

    # 判斷是否需要逐縣市抓取
    city_codes_v = ["10000"] if len(sample_v) > 100 else [code for code, _ in cities]
    city_codes_n = ["10000"] if len(sample_n) > 100 else [code for code, _ in cities]

    # 若需逐縣市抓取，為控制時間與禮貌請求，保留 111 年起（近 4 年 16 季／8 半年）＋最新完整涵蓋
    if len(city_codes_v) > 1:
        vacant_periods = [p for p in vacant_periods if (parse_vacant_period(p)[0] or 0) >= 111]
    if len(city_codes_n) > 1:
        newbuild_periods = [p for p in newbuild_periods if (parse_quarter_period(p)[0] or 0) >= 111]

    print(f"Fetch plan: vacant={len(vacant_periods)}x{len(city_codes_v)} reqs, newbuild={len(newbuild_periods)}x{len(city_codes_n)} reqs")

    def worker_fetch(tasks, f01, parser_fn):
        collected = {}
        # 每個執行緒建立獨立 cookie/token session 以避免 CSRF 衝突
        def run_batch(batch):
            loc_op = make_opener(insecure=args.insecure)
            loc_tok, _, _, _ = get_session_metadata(loc_op)
            out = []
            for period, code in batch:
                txt = download_csv(loc_op, loc_tok, f01, period, code)
                out.extend(parser_fn(txt, period))
                time.sleep(0.05)
            return out

        workers = 1 if len(tasks) <= 30 else 4
        if workers == 1:
            rows = run_batch(tasks)
        else:
            chunks = [tasks[i::workers] for i in range(workers)]
            rows = []
            with ThreadPoolExecutor(max_workers=workers) as ex:
                futs = [ex.submit(run_batch, c) for c in chunks if c]
                for fut in as_completed(futs):
                    rows.extend(fut.result())

        for r in rows:
            key = (r["period"], r["city"], r["township"])
            collected[key] = r
        return list(collected.values())

    t0 = time.time()
    v_tasks = [(p, c) for p in vacant_periods for c in city_codes_v]
    v_rows = worker_fetch(v_tasks, "DataGroup3", parse_vacant_csv)
    print(f"Downloaded {len(v_rows)} unique vacancy rows in {time.time() - t0:.1f}s")

    t1 = time.time()
    n_tasks = [(p, c) for p in newbuild_periods for c in city_codes_n]
    n_rows = worker_fetch(n_tasks, "DataGroup4", parse_newbuild_csv)
    print(f"Downloaded {len(n_rows)} unique newbuild rows in {time.time() - t1:.1f}s")

    with engine.begin() as conn:
        if v_rows:
            conn.execute(text("""
                INSERT INTO housing_vacancy_stats (period, roc_year, half_year, city, township, vacant_count, vacant_rate)
                VALUES (:period, :roc_year, :half_year, :city, :township, :vacant_count, :vacant_rate)
                ON CONFLICT (period, city, township) DO UPDATE SET
                    vacant_count = EXCLUDED.vacant_count,
                    vacant_rate = EXCLUDED.vacant_rate
            """), v_rows)
        if n_rows:
            conn.execute(text("""
                INSERT INTO housing_newbuild_unsold_stats (period, roc_year, quarter, city, township, unsold_count)
                VALUES (:period, :roc_year, :quarter, :city, :township, :unsold_count)
                ON CONFLICT (period, city, township) DO UPDATE SET
                    unsold_count = EXCLUDED.unsold_count
            """), n_rows)

        vc = conn.execute(text("SELECT COUNT(*), MIN(period), MAX(period) FROM housing_vacancy_stats")).fetchone()
        nc = conn.execute(text("SELECT COUNT(*), MIN(period), MAX(period) FROM housing_newbuild_unsold_stats")).fetchone()
        print(f"DB_VACANCY: rows={vc[0]}, range={vc[1]}..{vc[2]}")
        print(f"DB_NEWBUILD: rows={nc[0]}, range={nc[1]}..{nc[2]}")

        # 印出臺南市新市區驗證數據
        s_v = conn.execute(text("""
            SELECT period, vacant_count, vacant_rate FROM housing_vacancy_stats
            WHERE city='臺南市' AND township='新市區' ORDER BY roc_year DESC, half_year DESC LIMIT 3
        """)).fetchall()
        s_n = conn.execute(text("""
            SELECT period, unsold_count FROM housing_newbuild_unsold_stats
            WHERE city='臺南市' AND township='新市區' ORDER BY roc_year DESC, quarter DESC LIMIT 4
        """)).fetchall()
        print("Verify 臺南市新市區 vacancy:", s_v)
        print("Verify 臺南市新市區 newbuild:", s_n)


if __name__ == "__main__":
    main()
