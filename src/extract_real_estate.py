import argparse
import datetime
import io
import os
import subprocess
import zipfile

import certifi
import requests

EXTRACT_DIR = "data/extracted"
os.makedirs(EXTRACT_DIR, exist_ok=True)


def get_latest_two_seasons():
    """Calculates the latest two historical quarters based on the current time."""
    now = datetime.datetime.now()
    roc_year = now.year - 1911
    current_q = (now.month - 1) // 3 + 1

    seasons = []
    for i in range(1, 3):
        q = current_q - i
        y = roc_year
        if q <= 0:
            q += 4
            y -= 1
        seasons.append(f"{y}S{q}")
    return seasons


def download_and_extract(season, insecure=False):
    """Downloads and extracts the real estate registration ZIP for a specific quarter."""
    url = f"https://plvr.land.moi.gov.tw/DownloadSeason?season={season}&type=zip&fileName=lvr_landcsv.zip"
    print(f"Downloading {season} data...")

    try:
        verify_arg = False if insecure else certifi.where()
        response = requests.get(url, verify=verify_arg, timeout=45)
        if response.status_code == 200:
            season_dir = os.path.join(EXTRACT_DIR, season)
            os.makedirs(season_dir, exist_ok=True)
            with zipfile.ZipFile(io.BytesIO(response.content)) as zip_ref:
                zip_ref.extractall(season_dir)
            print(f"Downloaded and extracted {season} successfully.")
            return True
        print(f"Failed to download {season}, HTTP {response.status_code}")
        return False
    except Exception as e:
        print(f"Error downloading {season}: {e}")
        return False


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="內政部實價登錄季度增量下載腳本")
    parser.add_argument(
        "--insecure",
        action="store_true",
        help="僅於政府網站憑證鏈異常時手動略過 TLS 憑證驗證（預設啟用 certifi 驗證）",
    )
    args = parser.parse_args()

    target_seasons = get_latest_two_seasons()
    print(f"Target capture quarters: {target_seasons}")

    success_seasons = []
    for season in target_seasons:
        if download_and_extract(season, insecure=args.insecure):
            success_seasons.append(season)

    if success_seasons:
        seasons_arg = ",".join(success_seasons)
        subprocess.run(["python", "src/translator.py", "--seasons", seasons_arg], check=False)
    else:
        print("No data successfully downloaded, stopping further processing.")
