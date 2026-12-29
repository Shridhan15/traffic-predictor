import { useEffect, useState } from "react";
import { Cpu, Layers, Target, TrendingDown } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import ErrorBanner from "../components/ErrorBanner";
import KpiCard from "../components/KpiCard";
import { getDiagnostics } from "../services/api";
import { formatFullDateTime, formatNumber } from "../services/formatters";

function DiagnosticsTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const count = payload[0]?.payload?.count;
  return (
    <div className="rounded-xl border border-slate-700 bg-slate-950/95 p-3 text-xs shadow-xl space-y-1">
      <p className="font-semibold text-slate-100">{label}</p>
      {payload.map((entry) => (
        <p key={entry.dataKey} style={{ color: entry.color }}>
          {entry.name}: <strong>{formatNumber(entry.value, 1)} cars/hr</strong>
        </p>
      ))}
      {count !== undefined && (
        <p className="text-slate-400 pt-1">
          Samples: {formatNumber(count)} hours
        </p>
      )}
    </div>
  );
}

export default function DiagnosticsPage({ metrics }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    getDiagnostics()
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const m = metrics?.metrics;
  const arch = metrics?.model_arch;
  const th = metrics?.congestion_thresholds;
  const range = metrics?.index_range;

  const improvementPct =
    m && m.naive_mae > 0 ? ((m.naive_mae - m.lstm_mae) / m.naive_mae) * 100 : 0;

  return (
    <div className="space-y-6">
      <ErrorBanner message={error} />

      {m && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <KpiCard
            label="Test LSTM MAE"
            value={`${formatNumber(m.lstm_mae, 1)}`}
            subtext="Avg error (cars/hour)"
            icon={Target}
            accent="cyan"
          />
          <KpiCard
            label="Test LSTM RMSE"
            value={`${formatNumber(m.lstm_rmse, 1)}`}
            subtext={`Baseline RMSE: ${formatNumber(m.naive_rmse, 1)}`}
            icon={Layers}
            accent="indigo"
          />
          <KpiCard
            label="Naive Baseline MAE"
            value={`${formatNumber(m.naive_mae, 1)}`}
            subtext="Predicting t = t-1"
            icon={Cpu}
            accent="amber"
          />
          <KpiCard
            label="MAE Reduction"
            value={`${formatNumber(improvementPct, 1)}%`}
            subtext="Lower error than naive baseline"
            icon={TrendingDown}
            accent="emerald"
          />
        </div>
      )}

      {loading ? (
        <div className="glass-card p-12 text-center text-sm text-slate-400">
          Computing error breakdowns...
        </div>
      ) : data ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="glass-card p-5 space-y-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-100">
                MAE by Hour of Day (00:00 – 23:00)
              </h3>
              <p className="text-xs text-slate-400">
                Shows where LSTM beats persistence most sharply during commute
                ramps.
              </p>
            </div>
            <div className="h-[320px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.by_hour}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis
                    dataKey="label"
                    stroke="#64748b"
                    tick={{ fill: "#94a3b8", fontSize: 10 }}
                    interval={1}
                  />
                  <YAxis
                    stroke="#64748b"
                    tick={{ fill: "#94a3b8", fontSize: 11 }}
                  />
                  <Tooltip content={<DiagnosticsTooltip />} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar
                    dataKey="naive_mae"
                    name="Naive Baseline"
                    fill="#475569"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="lstm_mae"
                    name="PyTorch LSTM"
                    fill="#22d3ee"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="glass-card p-5 space-y-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-100">
                MAE by Weather Condition
              </h3>
              <p className="text-xs text-slate-400">
                Sorted by frequency in the held-out test set.
              </p>
            </div>
            <div className="h-[320px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.by_weather}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis
                    dataKey="weather"
                    stroke="#64748b"
                    tick={{ fill: "#94a3b8", fontSize: 10 }}
                    angle={-25}
                    textAnchor="end"
                    height={55}
                  />
                  <YAxis
                    stroke="#64748b"
                    tick={{ fill: "#94a3b8", fontSize: 11 }}
                  />
                  <Tooltip content={<DiagnosticsTooltip />} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar
                    dataKey="naive_mae"
                    name="Naive Baseline"
                    fill="#475569"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="lstm_mae"
                    name="PyTorch LSTM"
                    fill="#818cf8"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      ) : null}

      {/* Model Architecture & Threshold Specs */}
      {arch && th && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="glass-card p-5 space-y-3 text-xs">
            <h3 className="text-sm font-semibold text-slate-100">
              Model Architecture
            </h3>
            <div className="grid grid-cols-2 gap-3 text-slate-300">
              <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-3">
                <p className="text-slate-500">Lookback Window</p>
                <p className="mt-0.5 text-sm font-semibold text-white">
                  {arch.lookback} hours
                </p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-3">
                <p className="text-slate-500">Input Features</p>
                <p className="mt-0.5 text-sm font-semibold text-white">
                  {arch.input_size} engineered features
                </p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-3">
                <p className="text-slate-500">LSTM Stack</p>
                <p className="mt-0.5 text-sm font-semibold text-white">
                  {arch.num_layers} layers × {arch.hidden_size} units
                </p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-3">
                <p className="text-slate-500">Dropout</p>
                <p className="mt-0.5 text-sm font-semibold text-white">
                  {arch.dropout}
                </p>
              </div>
            </div>
            {range && (
              <p className="text-slate-400 pt-1">
                Held-out test slice: {formatNumber(range.total_rows)} hours (
                {formatFullDateTime(range.start_timestamp)} →{" "}
                {formatFullDateTime(range.end_timestamp)})
              </p>
            )}
          </div>

          <div className="glass-card p-5 space-y-3 text-xs">
            <h3 className="text-sm font-semibold text-slate-100">
              Congestion Badge Thresholds (Training Percentiles)
            </h3>
            <div className="space-y-2.5 text-slate-300">
              <div className="flex justify-between rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-3.5 py-2">
                <span className="text-emerald-300 font-medium">
                  Light (≤ 25th pct)
                </span>
                <span>≤ {formatNumber(th.light_max)} cars/hr</span>
              </div>
              <div className="flex justify-between rounded-xl border border-cyan-500/20 bg-cyan-500/5 px-3.5 py-2">
                <span className="text-cyan-300 font-medium">
                  Moderate (≤ 50th pct)
                </span>
                <span>≤ {formatNumber(th.moderate_max)} cars/hr</span>
              </div>
              <div className="flex justify-between rounded-xl border border-amber-500/20 bg-amber-500/5 px-3.5 py-2">
                <span className="text-amber-300 font-medium">
                  Heavy (≤ 75th pct)
                </span>
                <span>≤ {formatNumber(th.heavy_max)} cars/hr</span>
              </div>
              <div className="flex justify-between rounded-xl border border-rose-500/20 bg-rose-500/5 px-3.5 py-2">
                <span className="text-rose-300 font-medium">
                  Severe (&gt; 75th pct)
                </span>
                <span>&gt; {formatNumber(th.heavy_max)} cars/hr</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
