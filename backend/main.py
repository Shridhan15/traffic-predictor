import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from controllers import traffic_controller
from routes.traffic_routes import router as traffic_router
from services.inference import get_service


@asynccontextmanager
async def lifespan(app: FastAPI):
    svc = get_service()
    print(
        f"Loaded TrafficLSTM ({svc.meta['model_arch']['input_size']} features, "
        f"{len(svc.df)} test rows, lookback={svc.lookback})"
    )
    yield


app = FastAPI(
    title="Next-Hour Traffic Volume Forecaster API",
    version="1.0.0",
    lifespan=lifespan,
)

default_origins = "http://localhost:5173,http://127.0.0.1:5173"
allowed_origins = [
    o.strip()
    for o in os.getenv("CORS_ORIGINS", default_origins).split(",")
    if o.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(traffic_router)


@app.get("/health", tags=["Health"])
def health():
    return traffic_controller.health_check()
