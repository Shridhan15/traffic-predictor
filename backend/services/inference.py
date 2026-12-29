from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
import torch

from services.model import TrafficLSTM

ARTIFACTS_DIR = Path(__file__).resolve().parent.parent / "artifacts"


class TrafficInferenceService:
    def __init__(self, artifacts_dir: Path = ARTIFACTS_DIR):
        meta_path = artifacts_dir / "meta.json"
        scaler_path = artifacts_dir / "scaler.joblib"
        model_path = artifacts_dir / "best_lstm.pt"
        data_path = artifacts_dir / "test_slice.csv"

        with open(meta_path, "r", encoding="utf-8") as f:
            self.meta: dict[str, Any] = json.load(f)

        self.feature_columns: list[str] = self.meta["feature_columns"]
        self.weather_columns: list[str] = self.meta["weather_columns"]
        self.weather_options: list[str] = [
            col.replace("weather_main_", "", 1) for col in self.weather_columns
        ]
        self._weather_lookup: dict[str, str] = {
            name.lower(): col
            for name, col in zip(self.weather_options, self.weather_columns)
        }

        arch = self.meta["model_arch"]
        self.lookback: int = int(arch["lookback"])
        self.target_mean: float = float(self.meta["target_mean"])
        self.target_std: float = float(self.meta["target_std"])
        self.thresholds: dict[str, float] = self.meta["congestion_thresholds"]
        self.mae: float = float(self.meta["metrics"]["lstm_mae"])

        # Load scaler & unscaled test slice
        self.scaler = joblib.load(scaler_path)
        self.df = pd.read_csv(data_path, parse_dates=["date_time"])
        self.df = self.df.sort_values("date_time").reset_index(drop=True)
        self._ts_to_idx: dict[str, int] = {
            ts.strftime("%Y-%m-%dT%H:%M:%S"): i
            for i, ts in enumerate(self.df["date_time"])
        }

        # Load PyTorch model on CPU for lightweight inference
        self.device = torch.device("cpu")
        self.model = TrafficLSTM(
            input_size=int(arch["input_size"]),
            hidden_size=int(arch["hidden_size"]),
            num_layers=int(arch["num_layers"]),
            dropout=float(arch["dropout"]),
        ).to(self.device)
        state_dict = torch.load(model_path, map_location=self.device, weights_only=True)
        self.model.load_state_dict(state_dict)
        self.model.eval()

        # Precompute predictions across test_slice for fast replay & error diagnostics
        self._cache_test_predictions()
        self._presets = self._build_scenarios()

    @property
    def min_index(self) -> int:
        return self.lookback

    @property
    def max_index(self) -> int:
        return len(self.df) - 1

    def _unscale_volume(self, scaled_value: float | np.ndarray) -> float | np.ndarray:
        return scaled_value * self.target_std + self.target_mean

    def _get_congestion_level(self, volume: float) -> str:
        if volume <= self.thresholds["light_max"]:
            return "Light"
        if volume <= self.thresholds["moderate_max"]:
            return "Moderate"
        if volume <= self.thresholds["heavy_max"]:
            return "Heavy"
        return "Severe"

    def _extract_weather_label(self, row: pd.Series) -> str:
        for col, label in zip(self.weather_columns, self.weather_options):
            if row.get(col, 0) == 1:
                return label
        return "Unknown"

    def _serialize_history(self, window_df: pd.DataFrame) -> list[dict[str, Any]]:
        points = []
        for idx, row in window_df.iterrows():
            points.append(
                {
                    "index": int(idx),
                    "timestamp": row["date_time"].isoformat(),
                    "traffic_volume": round(float(row["traffic_volume"]), 1),
                    "temp_celsius": round(float(row["temp"]) - 273.15, 1),
                    "rain_1h": round(float(row["rain_1h"]), 2),
                    "snow_1h": round(float(row["snow_1h"]), 2),
                    "clouds_all": round(float(row["clouds_all"]), 1),
                    "weather": self._extract_weather_label(row),
                    "is_holiday": bool(int(row["is_holiday"])),
                    "is_weekend": bool(int(row["is_weekend"])),
                }
            )
        return points

    def _format_prediction_detail(self, pred_vol: float, prev_vol: float) -> dict[str, Any]:
        clamped = max(0.0, float(pred_vol))
        return {
            "predicted_volume": round(clamped, 1),
            "congestion_level": self._get_congestion_level(clamped),
            "delta_vs_prev_hour": round(clamped - prev_vol, 1),
            "error_band_low": round(max(0.0, clamped - self.mae), 1),
            "error_band_high": round(clamped + self.mae, 1),
        }

    def _predict_window(self, window_df: pd.DataFrame) -> float:
        raw_values = window_df[self.feature_columns].to_numpy(dtype=np.float32)
        scaled = self.scaler.transform(raw_values).astype(np.float32)
        tensor = torch.from_numpy(scaled).unsqueeze(0).to(self.device)  # (1, lookback, F)
        with torch.no_grad():
            pred_scaled = float(self.model(tensor).item())
        return max(0.0, float(self._unscale_volume(pred_scaled)))

    def _cache_test_predictions(self, batch_size: int = 512) -> None:
        raw_all = self.df[self.feature_columns].to_numpy(dtype=np.float32)
        scaled_all = self.scaler.transform(raw_all).astype(np.float32)
        n_targets = len(self.df) - self.lookback

        windows = np.empty((n_targets, self.lookback, raw_all.shape[1]), dtype=np.float32)
        for i in range(n_targets):
            windows[i] = scaled_all[i : i + self.lookback]

        preds_scaled = []
        with torch.no_grad():
            for start in range(0, n_targets, batch_size):
                batch = torch.from_numpy(windows[start : start + batch_size]).to(self.device)
                preds_scaled.append(self.model(batch).numpy())

        self.all_preds = np.maximum(
            0.0, self._unscale_volume(np.concatenate(preds_scaled))
        )
        self.all_actuals = self.df["traffic_volume"].to_numpy(dtype=np.float64)[self.lookback :]
        self.all_naive = self.df["traffic_volume"].to_numpy(dtype=np.float64)[
            self.lookback - 1 : -1
        ]

    def _build_scenarios(self) -> list[dict[str, Any]]:
        valid = self.df.iloc[self.lookback :].copy()
        hours = valid["date_time"].dt.hour

        candidates = [
            (
                "weekday_morning_rush",
                "Weekday Morning Rush",
                "Typical 8 AM commute under dry conditions",
                (hours == 8) & (valid["is_weekend"] == 0) & (valid["is_holiday"] == 0) & (valid["rain_1h"] == 0),
            ),
            (
                "rainy_evening_commute",
                "Rainy Evening Commute",
                "Heavy evening window with active rainfall",
                (hours.isin([16, 17, 18])) & (valid["rain_1h"] > 0),
            ),
            (
                "snowy_commute",
                "Snowy Commute",
                "Winter driving hour with snow conditions",
                (valid["snow_1h"] > 0)
                | (
                    valid["weather_main_Snow"] == 1
                    if "weather_main_Snow" in valid.columns
                    else False
                ),
            ),
            (
                "weekend_afternoon",
                "Weekend Afternoon",
                "Relaxed Saturday/Sunday 2 PM traffic",
                (valid["is_weekend"] == 1) & (hours == 14),
            ),
            (
                "late_night_quiet",
                "Late-Night Low Traffic",
                "Overnight 3 AM baseline window",
                (hours == 3) & (valid["is_weekend"] == 0),
            ),
            (
                "holiday_hour",
                "Holiday Schedule",
                "Recorded holiday hour with muted rush peaks",
                (valid["is_holiday"] == 1) & (hours.between(7, 19)),
            ),
        ]

        scenarios = []
        for scenario_id, label, desc, mask in candidates:
            matches = valid[mask]
            if not matches.empty:
                row_idx = int(matches.index[0])
                row = self.df.iloc[row_idx]
                scenarios.append(
                    {
                        "id": scenario_id,
                        "label": label,
                        "description": desc,
                        "target_index": row_idx,
                        "timestamp": row["date_time"].isoformat(),
                        "weather": self._extract_weather_label(row),
                        "actual_volume": round(float(row["traffic_volume"]), 1),
                    }
                )
        return scenarios

    def resolve_index(
        self, target_index: int | None = None, timestamp: str | None = None
    ) -> int:
        if target_index is not None:
            idx = int(target_index)
        elif timestamp is not None:
            normalized = pd.to_datetime(timestamp).strftime("%Y-%m-%dT%H:%M:%S")
            if normalized not in self._ts_to_idx:
                raise ValueError(f"Timestamp '{timestamp}' not found in test slice.")
            idx = self._ts_to_idx[normalized]
        else:
            idx = self.min_index

        if idx < self.min_index or idx > self.max_index:
            raise ValueError(
                f"target_index must be between {self.min_index} and {self.max_index}."
            )
        return idx

    def predict(self, target_index: int | None = None, timestamp: str | None = None) -> dict[str, Any]:
        idx = self.resolve_index(target_index=target_index, timestamp=timestamp)
        window_df = self.df.iloc[idx - self.lookback : idx]
        target_row = self.df.iloc[idx]
        prev_vol = float(window_df.iloc[-1]["traffic_volume"])

        pred_vol = self._predict_window(window_df)
        return {
            "target_index": idx,
            "target_timestamp": target_row["date_time"].isoformat(),
            "actual_volume": round(float(target_row["traffic_volume"]), 1),
            "naive_baseline": round(prev_vol, 1),
            "previous_hour_volume": round(prev_vol, 1),
            "prediction": self._format_prediction_detail(pred_vol, prev_vol),
            "history": self._serialize_history(window_df),
        }

    def simulate(
        self,
        target_index: int,
        hours_to_override: int = 3,
        weather: str | None = None,
        temp_celsius: float | None = None,
        rain_1h: float | None = None,
        snow_1h: float | None = None,
        clouds_all: float | None = None,
        is_holiday: bool | None = None,
        is_weekend: bool | None = None,
    ) -> dict[str, Any]:
        idx = self.resolve_index(target_index=target_index)
        orig_window = self.df.iloc[idx - self.lookback : idx]
        sim_window = orig_window.copy()
        target_row = self.df.iloc[idx]
        prev_vol = float(orig_window.iloc[-1]["traffic_volume"])

        slice_start = max(0, self.lookback - hours_to_override)
        tail_idx = sim_window.index[slice_start:]
        applied: dict[str, Any] = {"hours_to_override": hours_to_override}

        if weather is not None:
            key = weather.strip().lower()
            if key not in self._weather_lookup:
                raise ValueError(
                    f"Invalid weather '{weather}'. Allowed: {', '.join(self.weather_options)}"
                )
            for col in self.weather_columns:
                sim_window.loc[tail_idx, col] = 0
            sim_window.loc[tail_idx, self._weather_lookup[key]] = 1
            applied["weather"] = self._weather_lookup[key].replace("weather_main_", "", 1)

        if temp_celsius is not None:
            sim_window.loc[tail_idx, "temp"] = float(temp_celsius) + 273.15
            applied["temp_celsius"] = round(float(temp_celsius), 1)

        if rain_1h is not None:
            sim_window.loc[tail_idx, "rain_1h"] = float(rain_1h)
            applied["rain_1h"] = round(float(rain_1h), 2)

        if snow_1h is not None:
            sim_window.loc[tail_idx, "snow_1h"] = float(snow_1h)
            applied["snow_1h"] = round(float(snow_1h), 2)

        if clouds_all is not None:
            sim_window.loc[tail_idx, "clouds_all"] = float(clouds_all)
            applied["clouds_all"] = round(float(clouds_all), 1)

        if is_holiday is not None:
            sim_window.loc[tail_idx, "is_holiday"] = int(is_holiday)
            applied["is_holiday"] = bool(is_holiday)

        if is_weekend is not None:
            sim_window.loc[tail_idx, "is_weekend"] = int(is_weekend)
            applied["is_weekend"] = bool(is_weekend)

        orig_pred = self._predict_window(orig_window)
        sim_pred = self._predict_window(sim_window)
        diff = sim_pred - orig_pred
        pct = (diff / orig_pred * 100.0) if orig_pred > 1e-6 else 0.0

        return {
            "target_index": idx,
            "target_timestamp": target_row["date_time"].isoformat(),
            "actual_volume": round(float(target_row["traffic_volume"]), 1),
            "original": self._format_prediction_detail(orig_pred, prev_vol),
            "simulated": self._format_prediction_detail(sim_pred, prev_vol),
            "volume_change": round(diff, 1),
            "percent_change": round(pct, 2),
            "applied_overrides": applied,
            "modified_history": self._serialize_history(sim_window),
        }

    def get_metrics(self) -> dict[str, Any]:
        return {
            "metrics": self.meta["metrics"],
            "congestion_thresholds": self.thresholds,
            "model_arch": self.meta["model_arch"],
            "weather_options": self.weather_options,
            "index_range": {
                "min_index": self.min_index,
                "max_index": self.max_index,
                "total_rows": len(self.df),
                "start_timestamp": self.df.iloc[self.min_index]["date_time"].isoformat(),
                "end_timestamp": self.df.iloc[self.max_index]["date_time"].isoformat(),
            },
        }

    def get_scenarios(self) -> list[dict[str, Any]]:
        return self._presets

    def get_replay(self, start_index: int = 24, length: int = 168) -> dict[str, Any]:
        start = self.resolve_index(target_index=start_index)
        end = min(self.max_index + 1, start + length)
        items = []
        for idx in range(start, end):
            pos = idx - self.lookback
            row = self.df.iloc[idx]
            pred = float(self.all_preds[pos])
            actual = float(self.all_actuals[pos])
            naive = float(self.all_naive[pos])
            items.append(
                {
                    "index": idx,
                    "timestamp": row["date_time"].isoformat(),
                    "actual_volume": round(actual, 1),
                    "predicted_volume": round(pred, 1),
                    "naive_baseline": round(naive, 1),
                    "congestion_level": self._get_congestion_level(pred),
                    "abs_error": round(abs(actual - pred), 1),
                }
            )
        return {
            "start_index": start,
            "count": len(items),
            "points": items,
        }

    def get_diagnostics(self) -> dict[str, Any]:
        target_slice = self.df.iloc[self.lookback :]
        lstm_err = np.abs(self.all_actuals - self.all_preds)
        naive_err = np.abs(self.all_actuals - self.all_naive)

        # Error grouped by hour of day (0..23)
        hours = target_slice["date_time"].dt.hour.to_numpy()
        by_hour = []
        for h in range(24):
            mask = hours == h
            if mask.any():
                by_hour.append(
                    {
                        "hour": h,
                        "label": f"{h:02d}:00",
                        "lstm_mae": round(float(lstm_err[mask].mean()), 1),
                        "naive_mae": round(float(naive_err[mask].mean()), 1),
                        "count": int(mask.sum()),
                    }
                )

        # Error grouped by dominant weather condition
        by_weather = []
        for col, label in zip(self.weather_columns, self.weather_options):
            mask = target_slice[col].to_numpy() == 1
            if mask.any():
                by_weather.append(
                    {
                        "weather": label,
                        "lstm_mae": round(float(lstm_err[mask].mean()), 1),
                        "naive_mae": round(float(naive_err[mask].mean()), 1),
                        "count": int(mask.sum()),
                    }
                )
        by_weather.sort(key=lambda x: x["count"], reverse=True)

        return {"by_hour": by_hour, "by_weather": by_weather}


@lru_cache(maxsize=1)
def get_service() -> TrafficInferenceService:
    return TrafficInferenceService()
