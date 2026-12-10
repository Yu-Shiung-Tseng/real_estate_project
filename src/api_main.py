import os
import sys
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

_SRC_DIR = str(Path(__file__).resolve().parent)
if _SRC_DIR not in sys.path:
    sys.path.insert(0, _SRC_DIR)

from routers import market, risk, supply  # noqa: E402

app = FastAPI(title="台灣房價儀表板 API")

DEFAULT_ALLOWED_ORIGINS = [
    "https://doban.uk",
    "https://www.doban.uk",
    "http://localhost",
    "http://localhost:80",
    "http://localhost:5173",
    "http://127.0.0.1",
]
allowed_origins_env = os.getenv("ALLOWED_ORIGINS", "")
ALLOWED_ORIGINS = [o.strip() for o in allowed_origins_env.split(",") if o.strip()] or DEFAULT_ALLOWED_ORIGINS

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=False,
    allow_methods=["GET", "OPTIONS"],
    allow_headers=["Content-Type"],
)


@app.get("/api/health", tags=["System"])
def health_check():
    """健康檢查端點（供 Docker healthcheck 與監控探測使用）。"""
    return {"status": "ok"}


app.include_router(market.router)
app.include_router(risk.router)
app.include_router(supply.router)
