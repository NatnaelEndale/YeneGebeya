from pathlib import Path

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

from app.core.bootstrap_routes import router as bootstrap_router
from app.core.security import auth_settings
from app.modules.exchanges.router import router as exchanges_router
from app.modules.giveaways.router import router as giveaways_router
from app.modules.listings.router import router as listings_router
from app.modules.marketplace.router import router as marketplace_router
from app.modules.messaging.router import router as messaging_router
from app.modules.social.router import router as social_router

app = FastAPI(title="YeneGebeya API", version="0.1.0")

origins = [
    origin.strip()
    for origin in auth_settings.cors_origins.split(",")
    if origin.strip()
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins or ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(HTTPException)
async def http_exception_envelope(_request: Request, exc: HTTPException) -> JSONResponse:
    if isinstance(exc.detail, dict) and "code" in exc.detail and "message" in exc.detail:
        return JSONResponse(status_code=exc.status_code, content={"error": exc.detail})
    return JSONResponse(
        status_code=exc.status_code,
        content={"error": {"code": "HTTP_ERROR", "message": str(exc.detail)}},
    )


app.include_router(bootstrap_router, prefix="/api/v1")
app.include_router(listings_router, prefix="/api/v1")
app.include_router(marketplace_router, prefix="/api/v1")
app.include_router(exchanges_router, prefix="/api/v1")
app.include_router(messaging_router, prefix="/api/v1")
app.include_router(giveaways_router, prefix="/api/v1")
app.include_router(social_router, prefix="/api/v1")

try:
    media_dir = Path(auth_settings.local_storage_dir)
    media_dir.mkdir(parents=True, exist_ok=True)
except OSError:
    media_dir = Path("./uploads")
    media_dir.mkdir(parents=True, exist_ok=True)

app.mount("/media", StaticFiles(directory=str(media_dir)), name="media")


@app.get("/health", tags=["health"])
def health_check() -> dict[str, str]:
    return {"status": "ok"}
