import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  formatFullDateTime,
  formatHourLabel,
  formatNumber,
} from "../services/formatters";

function CustomTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;

  return (
    <div className="rounded-xl border border-slate-700 bg-slate-950/95 p-3 text-xs shadow-xl">
      <p className="font-semibold text-slate-100 mb-1.5">
        {row.isTarget ? "Forecast Target · " : "Lookback · "}
        {formatFullDateTime(row.timestamp)}
      </p>
      <div className="space-y-1">
        <p className="text-slate-300">
          Actual Volume:{" "}
          <span className="font-semibold text-white">
            {formatNumber(row.actual)} cars/hr
          </span>
        </p>
        {row.isTarget && row.predicted !== null && (
          <p className="text-cyan-300">
            LSTM Forecast:{" "}
            <span className="font-semibold">
              {formatNumber(row.predicted)} cars/hr
            </span>
          </p>
        )}
        {row.isTarget && row.bandLow !== undefined && (
          <p className="text-cyan-400/80">
            ±MAE Band: {formatNumber(row.bandLow)} –{" "}
            {formatNumber(row.bandHigh)}
          </p>
        )}
        {row.isTarget && row.simulated !== null && (
          <p className="text-purple-300">
            Simulated Forecast:{" "}
            <span className="font-semibold">
              {formatNumber(row.simulated)} cars/hr
            </span>
          </p>
        )}
        {row.isTarget && row.naive !== null && (
          <p className="text-amber-300">
            Naive Baseline:{" "}
            <span className="font-semibold">
              {formatNumber(row.naive)} cars/hr
            </span>
          </p>
        )}
        {!row.isTarget && (
          <p className="text-slate-400">
            {row.weather} · {formatNumber(row.tempC, 1)}°C
            {row.rain > 0 ? ` · Rain ${row.rain}` : ""}
            {row.snow > 0 ? ` · Snow ${row.snow}` : ""}
          </p>
        )}
      </div>
    </div>
  );
}

export default function ForecastChart({ forecast, simulation }) {
  if (!forecast?.history?.length) return null;

  const history = simulation?.modified_history || forecast.history;
  const lastIdx = history.length - 1;
  const lastPoint = history[lastIdx];

  const data = history.map((pt, i) => {
    const isBridge = i === lastIdx;
    return {
      label: formatHourLabel(pt.timestamp),
      timestamp: pt.timestamp,
      actual: pt.traffic_volume,
      predicted: isBridge ? pt.traffic_volume : null,
      simulated: simulation && isBridge ? pt.traffic_volume : null,
      bandBase: isBridge ? pt.traffic_volume : null,
      bandHeight: isBridge ? 0 : null,
      naive: null,
      weather: pt.weather,
      tempC: pt.temp_celsius,
      rain: pt.rain_1h,
      snow: pt.snow_1h,
      isTarget: false,
    };
  });

  const pred = forecast.prediction;
  const targetLabel = `${formatHourLabel(forecast.target_timestamp)}*`;

  data.push({
    label: targetLabel,
    timestamp: forecast.target_timestamp,
    actual: forecast.actual_volume,
    predicted: pred.predicted_volume,
    simulated: simulation ? simulation.simulated.predicted_volume : null,
    bandBase: pred.error_band_low,
    bandHeight: Math.max(0, pred.error_band_high - pred.error_band_low),
    bandLow: pred.error_band_low,
    bandHigh: pred.error_band_high,
    naive: forecast.naive_baseline,
    isTarget: true,
  });

  return (
    <div className="glass-card p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-100">
            24-Hour Lookback & Next-Hour Forecast
          </h3>
          <p className="text-xs text-slate-400">
            Target hour: {formatFullDateTime(forecast.target_timestamp)} (marked
            *)
            {simulation
              ? " — displaying modified weather/calendar inputs."
              : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-slate-200" /> Actual
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-cyan-400" /> LSTM (±MAE
            band)
          </span>
          {simulation && (
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-purple-400" /> Simulated
            </span>
          )}
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-amber-400" /> Naive (t-1)
          </span>
        </div>
      </div>

      <div className="h-[340px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={data}
            margin={{ top: 12, right: 18, left: 4, bottom: 4 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
            <XAxis
              dataKey="label"
              stroke="#64748b"
              tick={{ fill: "#94a3b8", fontSize: 11 }}
              interval={2}
            />
            <YAxis
              stroke="#64748b"
              tick={{ fill: "#94a3b8", fontSize: 11 }}
              tickFormatter={(v) => formatNumber(v)}
              width={56}
            />
            <Tooltip content={<CustomTooltip />} />

            {/* Subtle divider between last observed hour and predicted target */}
            <ReferenceLine
              x={formatHourLabel(lastPoint.timestamp)}
              stroke="#475569"
              strokeDasharray="4 4"
            />

            {/* ±MAE shaded funnel expanding from last observed hour into target */}
            <Area
              type="linear"
              dataKey="bandBase"
              stackId="maeBand"
              stroke="none"
              fill="transparent"
              isAnimationActive={false}
              connectNulls={false}
            />
            <Area
              type="linear"
              dataKey="bandHeight"
              stackId="maeBand"
              stroke="none"
              fill="#22d3ee"
              fillOpacity={0.18}
              isAnimationActive={false}
              connectNulls={false}
            />

            {/* Actual traffic volume */}
            <Line
              type="monotone"
              dataKey="actual"
              stroke="#e2e8f0"
              strokeWidth={2.2}
              dot={false}
              isAnimationActive={false}
            />

            {/* LSTM prediction connector + target dot */}
            <Line
              type="linear"
              dataKey="predicted"
              stroke="#22d3ee"
              strokeWidth={2.5}
              strokeDasharray="6 4"
              dot={{ r: 0 }}
              isAnimationActive={false}
            />
            <ReferenceDot
              x={targetLabel}
              y={pred.predicted_volume}
              r={6}
              fill="#22d3ee"
              stroke="#020617"
              strokeWidth={2}
            />

            {/* Actual target marker */}
            <ReferenceDot
              x={targetLabel}
              y={forecast.actual_volume}
              r={5}
              fill="#f8fafc"
              stroke="#020617"
              strokeWidth={2}
            />

            {/* Naive baseline marker */}
            <ReferenceDot
              x={targetLabel}
              y={forecast.naive_baseline}
              r={5}
              fill="#fbbf24"
              stroke="#020617"
              strokeWidth={2}
            />

            {/* Optional What-If simulated line + marker */}
            {simulation && (
              <>
                <Line
                  type="linear"
                  dataKey="simulated"
                  stroke="#c084fc"
                  strokeWidth={2.5}
                  strokeDasharray="4 3"
                  dot={{ r: 0 }}
                  isAnimationActive={false}
                />
                <ReferenceDot
                  x={targetLabel}
                  y={simulation.simulated.predicted_volume}
                  r={6}
                  fill="#c084fc"
                  stroke="#020617"
                  strokeWidth={2}
                />
              </>
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
