import { useEffect, useState } from "react";
import {
  ArrowRight,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import CongestionBadge from "./CongestionBadge";
import { formatNumber, formatSigned } from "../services/formatters";

const INITIAL_FORM = {
  hours_to_override: 3,
  weather: "",
  temp_celsius: "",
  rain_1h: "",
  snow_1h: "",
  clouds_all: "",
  is_holiday: "keep",
  is_weekend: "keep",
};

export default function WhatIfPanel({
  targetIndex,
  weatherOptions = [],
  latestPoint,
  simulation,
  loading,
  onSimulate,
  onReset,
}) {
  const [form, setForm] = useState(INITIAL_FORM);

  useEffect(() => {
    setForm(INITIAL_FORM);
  }, [targetIndex]);

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const applyQuickPreset = (preset) => {
    setForm({ ...INITIAL_FORM, ...preset });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const payload = {
      target_index: targetIndex,
      hours_to_override: Number(form.hours_to_override) || 3,
    };

    if (form.weather) payload.weather = form.weather;
    if (form.temp_celsius !== "")
      payload.temp_celsius = Number(form.temp_celsius);
    if (form.rain_1h !== "") payload.rain_1h = Number(form.rain_1h);
    if (form.snow_1h !== "") payload.snow_1h = Number(form.snow_1h);
    if (form.clouds_all !== "") payload.clouds_all = Number(form.clouds_all);
    if (form.is_holiday !== "keep")
      payload.is_holiday = form.is_holiday === "true";
    if (form.is_weekend !== "keep")
      payload.is_weekend = form.is_weekend === "true";

    onSimulate(payload);
  };

  const handleReset = () => {
    setForm(INITIAL_FORM);
    onReset();
  };

  return (
    <div className="glass-card p-5 flex flex-col gap-4 h-full">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-purple-400" />
          <h3 className="text-sm font-semibold text-slate-100">
            What-If Simulator
          </h3>
        </div>
        <span className="text-[11px] text-slate-400">
          Blank = keep recorded
        </span>
      </div>

      {/* Quick Demo Presets */}
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() =>
            applyQuickPreset({
              weather: "Snow",
              temp_celsius: "-5",
              snow_1h: "3.0",
              clouds_all: "95",
              hours_to_override: 4,
            })
          }
          className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/70 px-2.5 py-1 text-[11px] text-slate-200 hover:border-purple-400/50 hover:text-purple-200"
        >
          <Sparkles className="h-3 w-3 text-indigo-300" /> Heavy Snow
        </button>
        <button
          type="button"
          onClick={() =>
            applyQuickPreset({
              weather: "Rain",
              rain_1h: "12.0",
              clouds_all: "100",
              hours_to_override: 3,
            })
          }
          className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/70 px-2.5 py-1 text-[11px] text-slate-200 hover:border-purple-400/50 hover:text-purple-200"
        >
          <Sparkles className="h-3 w-3 text-sky-300" /> Heavy Rain
        </button>
        <button
          type="button"
          onClick={() =>
            applyQuickPreset({
              is_holiday: "true",
              is_weekend: "true",
              hours_to_override: 12,
            })
          }
          className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/70 px-2.5 py-1 text-[11px] text-slate-200 hover:border-purple-400/50 hover:text-purple-200"
        >
          <Sparkles className="h-3 w-3 text-amber-300" /> Holiday Shift
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
        {/* Hours to override slider */}
        <div>
          <div className="flex justify-between mb-1">
            <label className="text-slate-300">Recent hours to override</label>
            <span className="font-semibold text-cyan-300">
              {form.hours_to_override}h
            </span>
          </div>
          <input
            type="range"
            min={1}
            max={24}
            value={form.hours_to_override}
            onChange={(e) =>
              updateField("hours_to_override", Number(e.target.value))
            }
            className="w-full"
          />
        </div>

        {/* Weather select */}
        <div>
          <label className="block text-slate-300 mb-1">
            Weather condition{" "}
            {latestPoint && (
              <span className="text-slate-500">
                (now: {latestPoint.weather})
              </span>
            )}
          </label>
          <select
            value={form.weather}
            onChange={(e) => updateField("weather", e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-slate-950/80 px-3 py-2 text-slate-100 focus:border-cyan-500 focus:outline-none"
          >
            <option value="">Keep recorded</option>
            {weatherOptions.map((w) => (
              <option key={w} value={w}>
                {w}
              </option>
            ))}
          </select>
        </div>

        {/* Numeric grid */}
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block text-slate-300 mb-1">
              Temp °C{" "}
              {latestPoint && (
                <span className="text-slate-500">
                  ({latestPoint.temp_celsius})
                </span>
              )}
            </label>
            <input
              type="number"
              step="0.5"
              min={-45}
              max={55}
              placeholder="Recorded"
              value={form.temp_celsius}
              onChange={(e) => updateField("temp_celsius", e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950/80 px-2.5 py-1.5 text-slate-100 focus:border-cyan-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-slate-300 mb-1">
              Clouds %{" "}
              {latestPoint && (
                <span className="text-slate-500">
                  ({latestPoint.clouds_all})
                </span>
              )}
            </label>
            <input
              type="number"
              step="1"
              min={0}
              max={100}
              placeholder="Recorded"
              value={form.clouds_all}
              onChange={(e) => updateField("clouds_all", e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950/80 px-2.5 py-1.5 text-slate-100 focus:border-cyan-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-slate-300 mb-1">
              Rain mm/h{" "}
              {latestPoint && (
                <span className="text-slate-500">({latestPoint.rain_1h})</span>
              )}
            </label>
            <input
              type="number"
              step="0.5"
              min={0}
              max={200}
              placeholder="Recorded"
              value={form.rain_1h}
              onChange={(e) => updateField("rain_1h", e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950/80 px-2.5 py-1.5 text-slate-100 focus:border-cyan-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-slate-300 mb-1">
              Snow mm/h{" "}
              {latestPoint && (
                <span className="text-slate-500">({latestPoint.snow_1h})</span>
              )}
            </label>
            <input
              type="number"
              step="0.5"
              min={0}
              max={100}
              placeholder="Recorded"
              value={form.snow_1h}
              onChange={(e) => updateField("snow_1h", e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950/80 px-2.5 py-1.5 text-slate-100 focus:border-cyan-500 focus:outline-none"
            />
          </div>
        </div>

        {/* Calendar flags */}
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block text-slate-300 mb-1">Holiday flag</label>
            <select
              value={form.is_holiday}
              onChange={(e) => updateField("is_holiday", e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950/80 px-2.5 py-1.5 text-slate-100 focus:border-cyan-500 focus:outline-none"
            >
              <option value="keep">Keep recorded</option>
              <option value="true">Yes (Holiday)</option>
              <option value="false">No (Regular day)</option>
            </select>
          </div>
          <div>
            <label className="block text-slate-300 mb-1">Weekend flag</label>
            <select
              value={form.is_weekend}
              onChange={(e) => updateField("is_weekend", e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950/80 px-2.5 py-1.5 text-slate-100 focus:border-cyan-500 focus:outline-none"
            >
              <option value="keep">Keep recorded</option>
              <option value="true">Yes (Weekend)</option>
              <option value="false">No (Weekday)</option>
            </select>
          </div>
        </div>

        <div className="flex gap-2 pt-1">
          <button
            type="submit"
            disabled={loading}
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:from-cyan-400 hover:to-indigo-500 disabled:opacity-50"
          >
            <Play className="h-3.5 w-3.5" />
            {loading ? "Simulating..." : "Run Simulation"}
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center justify-center rounded-xl border border-slate-700 bg-slate-800/70 px-3 py-2 text-slate-300 hover:bg-slate-700"
            title="Reset overrides"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </form>

      {/* Simulation Impact Summary */}
      {simulation && (
        <div className="mt-auto rounded-xl border border-purple-500/30 bg-purple-500/10 p-3.5 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-purple-200">
              Impact Summary
            </span>
            <span
              className={`font-semibold ${
                simulation.volume_change < 0
                  ? "text-emerald-300"
                  : simulation.volume_change > 0
                    ? "text-amber-300"
                    : "text-slate-300"
              }`}
            >
              {formatSigned(simulation.volume_change)} cars (
              {formatSigned(simulation.percent_change, 1)}%)
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 text-xs">
            <div>
              <p className="text-slate-400">Original</p>
              <p className="font-semibold text-slate-100">
                {formatNumber(simulation.original.predicted_volume)} / hr
              </p>
            </div>
            <ArrowRight className="h-4 w-4 text-purple-400" />
            <div className="text-right">
              <p className="text-slate-400">Simulated</p>
              <p className="font-semibold text-purple-200">
                {formatNumber(simulation.simulated.predicted_volume)} / hr
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <CongestionBadge level={simulation.simulated.congestion_level} />
            <span className="text-[11px] text-slate-400">
              Overrode last {simulation.applied_overrides.hours_to_override}h
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
