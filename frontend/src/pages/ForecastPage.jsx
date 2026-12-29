import { useEffect, useState } from "react";
import {
  Gauge,
  GitCompare,
  Target,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import CongestionBadge from "../components/CongestionBadge";
import ErrorBanner from "../components/ErrorBanner";
import ForecastChart from "../components/ForecastChart";
import KpiCard from "../components/KpiCard";
import ScenarioPicker from "../components/ScenarioPicker";
import WhatIfPanel from "../components/WhatIfPanel";
import { simulateTraffic } from "../services/api";
import {
  formatFullDateTime,
  formatNumber,
  formatSigned,
} from "../services/formatters";

export default function ForecastPage({
  metrics,
  scenarios,
  selectedIndex,
  onSelectIndex,
  forecast,
  loading,
  error,
}) {
  const [simulation, setSimulation] = useState(null);
  const [simLoading, setSimLoading] = useState(false);
  const [simError, setSimError] = useState("");

  useEffect(() => {
    setSimulation(null);
    setSimError("");
  }, [selectedIndex]);

  const handleSimulate = async (payload) => {
    setSimLoading(true);
    setSimError("");
    try {
      const res = await simulateTraffic(payload);
      setSimulation(res);
    } catch (err) {
      setSimError(err.message);
    } finally {
      setSimLoading(false);
    }
  };

  const pred = forecast?.prediction;
  const lstmErr = forecast
    ? Math.abs(forecast.actual_volume - pred.predicted_volume)
    : null;
  const naiveErr = forecast
    ? Math.abs(forecast.actual_volume - forecast.naive_baseline)
    : null;
  const latestPoint = forecast?.history?.[forecast.history.length - 1] || null;
  const isRising = (pred?.delta_vs_prev_hour ?? 0) >= 0;

  return (
    <div className="space-y-6">
      <ScenarioPicker
        scenarios={scenarios}
        selectedIndex={selectedIndex}
        minIndex={metrics?.index_range?.min_index ?? 24}
        maxIndex={metrics?.index_range?.max_index ?? 24}
        onSelectIndex={onSelectIndex}
        loading={loading}
      />

      <ErrorBanner message={error || simError} />

      {loading && !forecast ? (
        <div className="glass-card p-12 text-center text-sm text-slate-400">
          Running LSTM inference...
        </div>
      ) : forecast ? (
        <>
          {/* KPI Strip */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard
              label="LSTM Forecast"
              value={`${formatNumber(pred.predicted_volume)} / hr`}
              badge={<CongestionBadge level={pred.congestion_level} />}
              subtext={`±MAE band: ${formatNumber(pred.error_band_low)} – ${formatNumber(pred.error_band_high)}`}
              icon={Gauge}
              accent="cyan"
            />
            <KpiCard
              label="Change vs. Previous Hour"
              value={`${formatSigned(pred.delta_vs_prev_hour)} cars`}
              subtext={
                isRising
                  ? `Traffic building from ${formatNumber(forecast.previous_hour_volume)}`
                  : `Traffic easing from ${formatNumber(forecast.previous_hour_volume)}`
              }
              icon={isRising ? TrendingUp : TrendingDown}
              accent={isRising ? "amber" : "emerald"}
            />
            <KpiCard
              label="Actual Ground Truth"
              value={`${formatNumber(forecast.actual_volume)} / hr`}
              subtext={`LSTM error: ${formatNumber(lstmErr)} cars on this hour`}
              icon={Target}
              accent="indigo"
            />
            <KpiCard
              label="Naive Baseline (t-1)"
              value={`${formatNumber(forecast.naive_baseline)} / hr`}
              subtext={`Baseline error: ${formatNumber(naiveErr)} cars (${
                lstmErr < naiveErr ? "LSTM closer" : "baseline closer"
              })`}
              icon={GitCompare}
              accent={lstmErr < naiveErr ? "emerald" : "rose"}
            />
          </div>

          {/* Main Chart + What-If Sidebar */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="lg:col-span-8 space-y-4">
              <ForecastChart forecast={forecast} simulation={simulation} />

              {/* Compact target snapshot */}
              {latestPoint && (
                <div className="glass-card px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-300">
                  <span>
                    <strong className="text-slate-100">
                      Last Observed Hour:
                    </strong>{" "}
                    {formatFullDateTime(latestPoint.timestamp)}
                  </span>
                  <div className="flex flex-wrap gap-4 text-slate-400">
                    <span>
                      Weather:{" "}
                      <strong className="text-slate-200">
                        {latestPoint.weather}
                      </strong>
                    </span>
                    <span>
                      Temp:{" "}
                      <strong className="text-slate-200">
                        {latestPoint.temp_celsius}°C
                      </strong>
                    </span>
                    <span>
                      Rain:{" "}
                      <strong className="text-slate-200">
                        {latestPoint.rain_1h} mm
                      </strong>
                    </span>
                    <span>
                      Snow:{" "}
                      <strong className="text-slate-200">
                        {latestPoint.snow_1h} mm
                      </strong>
                    </span>
                    <span>
                      Day:{" "}
                      <strong className="text-slate-200">
                        {latestPoint.is_holiday
                          ? "Holiday"
                          : latestPoint.is_weekend
                            ? "Weekend"
                            : "Weekday"}
                      </strong>
                    </span>
                  </div>
                </div>
              )}
            </div>

            <div className="lg:col-span-4">
              <WhatIfPanel
                targetIndex={forecast.target_index}
                weatherOptions={metrics?.weather_options || []}
                latestPoint={latestPoint}
                simulation={simulation}
                loading={simLoading}
                onSimulate={handleSimulate}
                onReset={() => {
                  setSimulation(null);
                  setSimError("");
                }}
              />
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
