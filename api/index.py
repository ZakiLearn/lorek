from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware

from api.core.config import settings
from api.routers import analysis, evacuation, events, health

app = FastAPI(
    title="LOREK API",
    description="Backend API untuk LOREK (Lokasi & Rekomendasi Evakuasi Kebencanaan)",
    version="0.4.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)


@app.middleware("http")
async def add_security_headers(request: Request, call_next) -> Response:
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    return response


app.include_router(health.router)
app.include_router(events.router)
app.include_router(evacuation.router)
app.include_router(analysis.router)
