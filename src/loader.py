import argparse
import os
import socket
import subprocess
import pandas as pd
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

engine = create_engine(DB_URL)


def run_loader(file_path):
    """
    讀取轉換後的 CSV 檔案並增量匯入 PostgreSQL。
    使用 ON CONFLICT (serial_number) DO UPDATE，確保早期已匯入的預售屋日後若發生解約（cancel_status 更新）能即時同步。
    """
    print(f"[Start] 讀取增量檔案: {file_path}")

    if not os.path.exists(file_path):
        print(f"[Error] 找不到檔案: {file_path}")
        return

    try:
        df = pd.read_csv(file_path, dtype=str, low_memory=False)
    except Exception as e:
        print(f"[Error] 無法讀取 CSV 檔案: {e}")
        return

    df.columns = df.columns.str.replace(r"[()（）/]", "", regex=True)

    if df.columns.has_duplicates:
        unique_cols = {}
        for col in df.columns.unique():
            col_data = df[col]
            unique_cols[col] = col_data.bfill(axis=1).iloc[:, 0] if isinstance(col_data, pd.DataFrame) else col_data
        df = pd.DataFrame(unique_cols)

    # 同批去重時優先保留「有解約狀態」的紀錄
    if "編號" in df.columns:
        if "解約情形" in df.columns:
            df["_has_cancel"] = df["解約情形"].fillna("").str.strip().ne("")
            df = df.sort_values("_has_cancel", ascending=False).drop_duplicates(subset=["編號"], keep="first").drop(columns=["_has_cancel"])
        else:
            df = df.drop_duplicates(subset=["編號"], keep="first")

    rename_mapping = {
        "鄉鎮市區": "township", "交易標的": "transaction_sign", "土地位置建物門牌": "address",
        "土地移轉總面積平方公尺": "land_area", "都市土地使用分區": "zoning", "交易年月日": "transaction_date",
        "交易筆棟數": "transaction_pen_number", "移轉層次": "shifting_level", "總樓層數": "total_floor_number",
        "建物型態": "building_state", "主要用途": "main_use", "主要建材": "main_building_materials",
        "建築完成年月": "construction_date", "建物移轉總面積平方公尺": "building_area", "建物現況格局-房": "room_count",
        "建物現況格局-廳": "hall_count", "建物現況格局-衛": "bath_count", "建物現況格局-隔間": "compartment_count",
        "有無管理組織": "has_management", "總價元": "total_price", "單價元平方公尺": "unit_price",
        "車位類別": "berth_category", "車位移轉總面積平方公尺": "berth_area", "車位總價元": "berth_price",
        "備註": "note", "編號": "serial_number", "主建物面積": "main_building_area",
        "附屬建物面積": "aux_building_area", "陽台面積": "balcony_area", "電梯": "has_elevator",
        "移轉編號": "transaction_id", "建案名稱": "project_name", "棟及號": "unit_number", "解約情形": "cancel_status",
    }

    df = df.rename(columns=rename_mapping)
    db_cols = list(rename_mapping.values()) + ["city", "year", "season"]
    final_cols = [col for col in db_cols if col in df.columns]
    df = df[final_cols]

    print(f"[Load] 準備寫入 {len(df):,} 筆紀錄...")

    try:
        df.to_sql("staging_raw_housing", engine, if_exists="replace", index=False)

        numeric_fields = {
            "land_area", "building_area", "total_price", "unit_price",
            "berth_area", "berth_price", "main_building_area",
            "aux_building_area", "balcony_area",
        }
        int_fields = {"year", "season", "room_count", "hall_count", "bath_count"}
        bool_to_int_fields = {"has_management", "has_elevator", "compartment_count"}

        select_clause_parts = []
        for col in df.columns:
            if col in numeric_fields:
                select_clause_parts.append(f"CAST(NULLIF({col}, '') AS NUMERIC)")
            elif col in int_fields:
                select_clause_parts.append(f"CAST(NULLIF({col}, '') AS INTEGER)")
            elif col in bool_to_int_fields:
                select_clause_parts.append(
                    f"CAST(CASE WHEN {col} = '有' THEN 1 WHEN {col} = '無' THEN 0 ELSE NULL END AS INTEGER)"
                )
            else:
                select_clause_parts.append(col)

        columns_str = ", ".join(df.columns)
        select_str = ", ".join(select_clause_parts)

        update_assignments = []
        if "cancel_status" in df.columns:
            update_assignments.append(
                "cancel_status = COALESCE(NULLIF(TRIM(EXCLUDED.cancel_status), ''), raw_housing_data.cancel_status)"
            )
        if "note" in df.columns:
            update_assignments.append(
                "note = COALESCE(NULLIF(TRIM(EXCLUDED.note), ''), raw_housing_data.note)"
            )

        if update_assignments:
            conflict_sql = "ON CONFLICT (serial_number) DO UPDATE SET " + ", ".join(update_assignments)
        else:
            conflict_sql = "ON CONFLICT (serial_number) DO NOTHING"

        upsert_query = f"""
            INSERT INTO raw_housing_data ({columns_str})
            SELECT {select_str} FROM staging_raw_housing
            {conflict_sql};
        """

        with engine.begin() as conn:
            result = conn.execute(text(upsert_query))
            affected_rows = result.rowcount
            conn.execute(text("DROP TABLE staging_raw_housing;"))

        print(f"[Success] 寫入／更新完成，影響筆數：{affected_rows:,}")
        subprocess.run(["python", "src/db_cleaner.py"], check=False)

    except Exception as e:
        print(f"[Error] 匯入失敗: {e}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="將實價登錄 CSV 轉換型別後增量匯入 PostgreSQL")
    parser.add_argument("--file", type=str, default="data/incremental_real_estate.csv", help="CSV 檔案路徑")
    args = parser.parse_args()
    run_loader(args.file)
