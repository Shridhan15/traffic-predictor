from pydantic import BaseModel, Field


class PredictRequest(BaseModel):
    target_index: int | None = Field(
        default=None,
        description="Row index in test_slice.csv (must be >= lookback). Defaults to the first valid hour.",
    )
    timestamp: str | None = Field(
        default=None,
        description="Optional ISO timestamp from test_slice.csv (used if target_index is omitted).",
    )


class SimulateRequest(BaseModel):
    target_index: int = Field(..., description="Row index in test_slice.csv to simulate.")
    hours_to_override: int = Field(
        default=3,
        ge=1,
        le=24,
        description="How many of the most recent lookback hours to modify.",
    )
    weather: str | None = Field(
        default=None,
        description="Weather category name (e.g., Clear, Rain, Snow, Clouds, Mist).",
    )
    temp_celsius: float | None = Field(default=None, ge=-45.0, le=55.0)
    rain_1h: float | None = Field(default=None, ge=0.0, le=200.0)
    snow_1h: float | None = Field(default=None, ge=0.0, le=100.0)
    clouds_all: float | None = Field(default=None, ge=0.0, le=100.0)
    is_holiday: bool | None = None
    is_weekend: bool | None = None


class HistoryPoint(BaseModel):
    index: int
    timestamp: str
    traffic_volume: float
    temp_celsius: float
    rain_1h: float
    snow_1h: float
    clouds_all: float
    weather: str
    is_holiday: bool
    is_weekend: bool


class PredictionDetail(BaseModel):
    predicted_volume: float
    congestion_level: str
    delta_vs_prev_hour: float
    error_band_low: float
    error_band_high: float


class PredictResponse(BaseModel):
    target_index: int
    target_timestamp: str
    actual_volume: float
    naive_baseline: float
    previous_hour_volume: float
    prediction: PredictionDetail
    history: list[HistoryPoint]


class SimulateResponse(BaseModel):
    target_index: int
    target_timestamp: str
    actual_volume: float
    original: PredictionDetail
    simulated: PredictionDetail
    volume_change: float
    percent_change: float
    applied_overrides: dict[str, object]
    modified_history: list[HistoryPoint]
