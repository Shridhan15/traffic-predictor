from fastapi import HTTPException

from schemas.traffic_schemas import PredictRequest, SimulateRequest
from services.inference import get_service


def health_check():
    svc = get_service()
    return {
        "status": "ok",
        "model_loaded": True,
        "rows_loaded": len(svc.df),
        "valid_index_range": [svc.min_index, svc.max_index],
    }


def get_metrics():
    return get_service().get_metrics()


def get_scenarios():
    return {"scenarios": get_service().get_scenarios()}


def get_diagnostics():
    return get_service().get_diagnostics()


def get_replay(start_index: int, length: int):
    try:
        return get_service().get_replay(start_index=start_index, length=length)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


def run_prediction(payload: PredictRequest):
    try:
        return get_service().predict(
            target_index=payload.target_index,
            timestamp=payload.timestamp,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


def run_simulation(payload: SimulateRequest):
    try:
        return get_service().simulate(
            target_index=payload.target_index,
            hours_to_override=payload.hours_to_override,
            weather=payload.weather,
            temp_celsius=payload.temp_celsius,
            rain_1h=payload.rain_1h,
            snow_1h=payload.snow_1h,
            clouds_all=payload.clouds_all,
            is_holiday=payload.is_holiday,
            is_weekend=payload.is_weekend,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
