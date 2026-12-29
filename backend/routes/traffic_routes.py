from fastapi import APIRouter, Query

from controllers import traffic_controller
from schemas.traffic_schemas import (
    PredictRequest,
    PredictResponse,
    SimulateRequest,
    SimulateResponse,
)

router = APIRouter(prefix="/api", tags=["Traffic Forecast"])


@router.get("/metrics")
def metrics():
    return traffic_controller.get_metrics()


@router.get("/scenarios")
def scenarios():
    return traffic_controller.get_scenarios()


@router.get("/diagnostics")
def diagnostics():
    return traffic_controller.get_diagnostics()


@router.get("/replay")
def replay(
    start_index: int = Query(default=24, ge=24),
    length: int = Query(default=168, ge=1, le=720),
):
    return traffic_controller.get_replay(start_index=start_index, length=length)


@router.post("/predict", response_model=PredictResponse)
def predict(payload: PredictRequest):
    return traffic_controller.run_prediction(payload)


@router.post("/simulate", response_model=SimulateResponse)
def simulate(payload: SimulateRequest):
    return traffic_controller.run_simulation(payload)
