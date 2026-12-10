import argparse
import os
import socket
import time

from dotenv import load_dotenv
from sqlalchemy import create_engine, text

load_dotenv()

DB_URL = os.getenv("DATABASE_URL")
if not DB_URL:
    raise ValueError("環境變數 DATABASE_URL 尚未設定，請檢查 .env 檔或環境設定。")
if "@db:5432" in DB_URL:
    try:
        socket.gethostbyname("db")
    except socket.gaierror:
        DB_URL = DB_URL.replace("@db:5432", "@127.0.0.1:5433")

engine = create_engine(DB_URL, pool_pre_ping=True)

SPECIAL_NOTE_REGEX = (
    "親友|員工|急買|急賣|親屬|借名|二親等|關係人|持分|共有人|法拍|標售|合建|毛胚|特殊交易|權利移轉|政府機關|標購|讓售"
)


def ensure_clean_schema(conn):
    """確保 housing_data_clean 具備新欄位（is_presale / has_unsplit_berth）與必要索引。"""
    conn.execute(text("ALTER TABLE housing_data_clean ADD COLUMN IF NOT EXISTS is_presale BOOLEAN NOT NULL DEFAULT FALSE;"))
    conn.execute(text("ALTER TABLE housing_data_clean ADD COLUMN IF NOT EXISTS has_unsplit_berth BOOLEAN NOT NULL DEFAULT FALSE;"))


def ensure_clean_indexes(conn):
    """建立查詢與聚合所需複合索引，並執行 ANALYZE。"""
    index_sqls = [
        "CREATE INDEX IF NOT EXISTS idx_clean_city_valid ON housing_data_clean (city, is_presale, transaction_western_date) WHERE is_special_transaction = FALSE;",
        "CREATE INDEX IF NOT EXISTS idx_clean_city_township_date ON housing_data_clean (city, township, transaction_western_date) WHERE is_special_transaction = FALSE;",
        "CREATE INDEX IF NOT EXISTS idx_clean_year_season ON housing_data_clean (city, year, season) WHERE is_special_transaction = FALSE;",
        "CREATE INDEX IF NOT EXISTS idx_clean_age_presale ON housing_data_clean (is_presale, building_age_at_transaction, year, season) WHERE is_special_transaction = FALSE;",
    ]
    for sql in index_sqls:
        conn.execute(text(sql))
    conn.execute(text("ANALYZE housing_data_clean;"))


def run_clean(full_reclean=False):
    """
    嚴謹清洗 raw_housing_data -> housing_data_clean：
    1. 僅保留純住宅型態（住宅大樓、華廈、公寓、透天厝、套房），排除商辦／廠房／工業／農業／店面／倉庫。
    2. 排除純土地、純車位、與所有已解約之預售屋（cancel_status 非空）。
    3. 嚴格校驗交易日期介於 2012-01-01 至今日 +30 天，並以「實際交易日期」計算民國年與季別（修正 ZIP 釋出季錯位）。
    4. 拆算車位面積與總價：
       - 若 berth_area > 0 且 berth_price > 0：扣除此車位面積與金額，計算純房屋坪數與拆車位單價。
       - 若 berth_area > 0 且 berth_price = 0/NULL：標註 has_unsplit_berth = TRUE，供均價／中位數聚合排除稀釋。
    5. 區分成屋與預售屋（is_presale）：預售屋保留屋齡為 NULL，不再與剛交屋 0 年成屋混淆。
    6. 單價限縮 2～400 萬/坪、面積限縮 3～300 坪，排除極端畸零與整棟廠房交易。
    7. 擴充特殊交易備註過濾（含親友、二親等、關係人、持分、共有人、法拍、標售、合建、毛胚等）。
    """
    t0 = time.time()

    with engine.begin() as conn:
        ensure_clean_schema(conn)

        if full_reclean:
            print("[Clean] 清空 housing_data_clean 並執行全量重洗...")
            conn.execute(text("TRUNCATE TABLE housing_data_clean;"))
        else:
            # 增量模式：同步移除後來被官方標記為「已解約」的預售屋
            removed = conn.execute(text("""
                DELETE FROM housing_data_clean c
                USING raw_housing_data r
                WHERE c.serial_number = r.serial_number
                  AND r.cancel_status IS NOT NULL
                  AND TRIM(r.cancel_status) <> '';
            """)).rowcount
            if removed:
                print(f"[Clean] 已自清洗表移除後續解約案件：{removed:,} 筆")

        insert_sql = f"""
            WITH parsed AS (
                SELECT
                    r.serial_number,
                    r.city,
                    r.township,
                    r.address,
                    r.building_state,
                    r.main_use,
                    r.note,
                    r.transaction_date,
                    r.construction_date,
                    (r.project_name IS NOT NULL AND TRIM(r.project_name) <> '') AS is_presale,
                    -- 1. 嚴格轉西元日期（民國 101 年起，驗證月日合法性；避免 2/30 等無效日期報錯）
                    CASE
                        WHEN r.transaction_date ~ '^[0-9]{{6,7}}$'
                         AND CAST(SUBSTRING(r.transaction_date FROM 1 FOR LENGTH(r.transaction_date) - 4) AS INTEGER) BETWEEN 101 AND 125
                         AND CAST(SUBSTRING(r.transaction_date FROM LENGTH(r.transaction_date) - 3 FOR 2) AS INTEGER) BETWEEN 1 AND 12
                         AND CAST(RIGHT(r.transaction_date, 2) AS INTEGER) BETWEEN 1 AND 31
                        THEN
                            MAKE_DATE(
                                CAST(SUBSTRING(r.transaction_date FROM 1 FOR LENGTH(r.transaction_date) - 4) AS INTEGER) + 1911,
                                CAST(SUBSTRING(r.transaction_date FROM LENGTH(r.transaction_date) - 3 FOR 2) AS INTEGER),
                                LEAST(
                                    CAST(RIGHT(r.transaction_date, 2) AS INTEGER),
                                    CASE
                                        WHEN CAST(SUBSTRING(r.transaction_date FROM LENGTH(r.transaction_date) - 3 FOR 2) AS INTEGER) IN (4, 6, 9, 11) THEN 30
                                        WHEN CAST(SUBSTRING(r.transaction_date FROM LENGTH(r.transaction_date) - 3 FOR 2) AS INTEGER) = 2 THEN
                                            CASE
                                                WHEN ((CAST(SUBSTRING(r.transaction_date FROM 1 FOR LENGTH(r.transaction_date) - 4) AS INTEGER) + 1911) % 4 = 0
                                                      AND ((CAST(SUBSTRING(r.transaction_date FROM 1 FOR LENGTH(r.transaction_date) - 4) AS INTEGER) + 1911) % 100 <> 0
                                                           OR (CAST(SUBSTRING(r.transaction_date FROM 1 FOR LENGTH(r.transaction_date) - 4) AS INTEGER) + 1911) % 400 = 0))
                                                THEN 29 ELSE 28
                                            END
                                        ELSE 31
                                    END
                                )
                            )
                        ELSE NULL
                    END AS tx_date,
                    r.total_price,
                    r.unit_price,
                    r.building_area,
                    COALESCE(r.berth_area, 0) AS berth_area,
                    COALESCE(r.berth_price, 0) AS berth_price
                FROM raw_housing_data r
                WHERE r.serial_number IS NOT NULL
                  AND r.total_price IS NOT NULL AND r.total_price > 0
                  AND r.building_area IS NOT NULL AND r.building_area > 0
                  AND r.transaction_sign NOT IN ('土地', '車位')
                  -- 排除所有已解約之預售屋（仍保留於 raw_housing_data 供解約潮專頁統計）
                  AND (r.cancel_status IS NULL OR TRIM(r.cancel_status) = '')
                  -- 嚴格限縮純住宅建物型態
                  AND (
                      r.building_state LIKE '住宅大樓%'
                      OR r.building_state LIKE '華廈%'
                      OR r.building_state LIKE '公寓%'
                      OR r.building_state LIKE '透天厝%'
                      OR r.building_state LIKE '套房%'
                  )
                  -- 排除明確之商辦／工廠／農業／商業用途（保留住家用、國民住宅、見其他登記事項、空值）
                  AND COALESCE(TRIM(r.main_use), '') NOT IN (
                      '商業用', '辦公用', '工業用', '農業用', '工商用', '停車空間', '農舍', '廠房', '倉庫', '工廠'
                  )
                  AND COALESCE(r.main_use, '') !~ '(工業|工廠|農業|辦公|商辦|廠辦)'
                  {"" if full_reclean else "AND NOT EXISTS (SELECT 1 FROM housing_data_clean c WHERE c.serial_number = r.serial_number)"}
            ),
            computed AS (
                SELECT
                    serial_number,
                    city,
                    township,
                    address,
                    building_state,
                    tx_date AS transaction_western_date,
                    total_price,
                    is_presale,
                    -- 判斷是否為「含車位面積但車位總價為 0」之未拆算案件
                    (berth_area > 0 AND berth_price <= 0) AS has_unsplit_berth,
                    -- 拆車位後淨住宅坪數（僅於車位面積與價格皆有申報且合理時扣除車位面積）
                    CASE
                        WHEN berth_area > 0 AND berth_price > 0 AND building_area > berth_area AND total_price > berth_price
                        THEN ROUND(((building_area - berth_area) * 0.3025)::numeric, 2)
                        ELSE ROUND((building_area * 0.3025)::numeric, 2)
                    END AS building_pings,
                    -- 拆車位後單價（萬/坪）
                    CASE
                        WHEN berth_area > 0 AND berth_price > 0 AND (building_area - berth_area) > 3 AND total_price > berth_price
                        THEN ROUND((((total_price - berth_price) / ((building_area - berth_area) * 0.3025)) / 10000.0)::numeric, 2)
                        WHEN unit_price IS NOT NULL AND unit_price > 0
                        THEN ROUND((unit_price * 3.30578 / 10000.0)::numeric, 2)
                        ELSE ROUND(((total_price / NULLIF(building_area * 0.3025, 0)) / 10000.0)::numeric, 2)
                    END AS unit_price_per_ping,
                    -- 完整特殊交易標註
                    (COALESCE(note, '') ~ '{SPECIAL_NOTE_REGEX}') AS is_special_transaction,
                    -- 以實際交易日期換算民國年與季別（取代 ZIP 釋出季）
                    (EXTRACT(YEAR FROM tx_date)::int - 1911) AS year,
                    EXTRACT(QUARTER FROM tx_date)::int AS season,
                    -- 交易時屋齡（預售屋明確維持 NULL，成屋計算至小數點後 1 位）
                    CASE
                        WHEN is_presale THEN NULL
                        WHEN LENGTH(REGEXP_REPLACE(COALESCE(transaction_date, ''), '[^0-9]', '', 'g')) >= 6
                         AND LENGTH(REGEXP_REPLACE(COALESCE(construction_date, ''), '[^0-9]', '', 'g')) >= 6
                        THEN
                            GREATEST(
                                0.0,
                                ROUND((
                                    (CAST(LEFT(REGEXP_REPLACE(transaction_date, '[^0-9]', '', 'g'), -4) AS NUMERIC)
                                     - CAST(LEFT(REGEXP_REPLACE(construction_date, '[^0-9]', '', 'g'), -4) AS NUMERIC))
                                    + (
                                        CAST(SUBSTRING(REGEXP_REPLACE(transaction_date, '[^0-9]', '', 'g'),
                                                       LENGTH(REGEXP_REPLACE(transaction_date, '[^0-9]', '', 'g')) - 3, 2) AS NUMERIC)
                                        - CAST(SUBSTRING(REGEXP_REPLACE(construction_date, '[^0-9]', '', 'g'),
                                                         LENGTH(REGEXP_REPLACE(construction_date, '[^0-9]', '', 'g')) - 3, 2) AS NUMERIC)
                                    ) / 12.0
                                ), 1)
                            )
                        ELSE NULL
                    END AS building_age_at_transaction
                FROM parsed
                WHERE tx_date IS NOT NULL
                  AND tx_date >= DATE '2012-01-01'
                  AND tx_date <= CURRENT_DATE + INTERVAL '30 days'
            )
            INSERT INTO housing_data_clean (
                serial_number, city, township, address, building_state,
                transaction_western_date, total_price, unit_price_per_ping,
                building_pings, is_special_transaction, year, season,
                building_age_at_transaction, is_presale, has_unsplit_berth
            )
            SELECT
                serial_number, city, township, address, building_state,
                transaction_western_date, total_price, unit_price_per_ping,
                building_pings, is_special_transaction, year, season,
                building_age_at_transaction, is_presale, has_unsplit_berth
            FROM computed
            WHERE unit_price_per_ping BETWEEN 2 AND 400
              AND building_pings BETWEEN 3 AND 300
            ON CONFLICT (serial_number) DO NOTHING;
        """

        res = conn.execute(text(insert_sql))
        print(f"[Clean] 寫入 {res.rowcount:,} 筆純住宅清洗資料，耗時 {time.time() - t0:.1f}s")
        print("[Clean] 建立索引與更新統計資訊 (ANALYZE)...")
        ensure_clean_indexes(conn)

    # 印出清洗後品質檢核摘要
    with engine.connect() as conn:
        summary = dict(conn.execute(text("""
            SELECT
                COUNT(*) AS total_rows,
                COUNT(*) FILTER (WHERE is_special_transaction = FALSE) AS normal_rows,
                COUNT(*) FILTER (WHERE is_presale = TRUE AND is_special_transaction = FALSE) AS presale_rows,
                COUNT(*) FILTER (WHERE is_presale = FALSE AND is_special_transaction = FALSE) AS existing_rows,
                COUNT(*) FILTER (WHERE has_unsplit_berth = TRUE AND is_special_transaction = FALSE) AS unsplit_berth_rows,
                MIN(transaction_western_date) AS min_date,
                MAX(transaction_western_date) AS max_date
            FROM housing_data_clean
        """)).mappings().first())
        xinshi = dict(conn.execute(text("""
            SELECT
                COUNT(*) AS cnt,
                ROUND(AVG(unit_price_per_ping) FILTER (WHERE has_unsplit_berth = FALSE), 2) AS avg_price_pure,
                ROUND(PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY unit_price_per_ping) FILTER (WHERE has_unsplit_berth = FALSE)::numeric, 2) AS median_price_pure,
                ROUND(AVG(building_pings), 2) AS avg_pings,
                MAX(building_pings) AS max_pings
            FROM housing_data_clean
            WHERE city = '臺南市' AND township = '新市區'
              AND is_special_transaction = FALSE
              AND transaction_western_date >= DATE '2022-01-01'
        """)).mappings().first())
        print("[Verify] Clean Summary:", summary)
        print("[Verify] 臺南市新市區 (2022+):", xinshi)
    print(f"[Done] 全流程耗時 {time.time() - t0:.1f}s")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="清洗 raw_housing_data 至 housing_data_clean")
    parser.add_argument("--full", action="store_true", help="清空舊表並執行全量重新清洗")
    args = parser.parse_args()
    run_clean(full_reclean=args.full)
