import { useEffect, useMemo, useState } from "react";
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  SkipBack,
  SkipForward,
} from "lucide-react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceArea,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import CongestionBadge from "../components/CongestionBadge";
import ErrorBanner from "../components/ErrorBanner";
import KpiCard from "../components/KpiCard";
import { getReplay } from "../services/api";
import {
  formatAxisDayTime,
  formatFullDateTime,
  formatNumber,
} from "../services/formatters";

const WEEK_HOURS = 168;
const LOOKBACK = 24;

function ReplayTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const pt = payload[0].payload;
  return (
    <div className="rounded-xl border border-slate-700 bg-slate-950/95 p-3 text-xs shadow-xl space-y-1">
      <p className="font-semibold text-slate-100">
        {formatFullDateTime(pt.timestamp)}
      </p>
      <p className="text-slate-300">
        Actual:{" "}
        <strong className="text-white">{formatNumber(pt.actual_volume)}</strong>
      </p>
      <p className="text-cyan-300">
        LSTM: <strong>{formatNumber(pt.predicted_volume)}</strong>
      </p>
      <p className="text-amber-300">
        Naive: <strong>{formatNumber(pt.naive_baseline)}</strong>
      </p>
      <p className="text-slate-400">
        Abs Error: {formatNumber(pt.abs_error)} cars/hr
      </p>
    </div>
  );
}

export default function ReplayPage({ metrics, onInspectIndex }) {
  const minIndex = metrics?.index_range?.min_index ?? 24;
  const maxIndex = metrics?.index_range?.max_index ?? 7882;
  const maxStart = Math.max(minIndex, maxIndex - WEEK_HOURS + 1);

  const [startIndex, setStartIndex] = useState(minIndex);
  const [points, setPoints] = useState([]);
  const [cursor, setCursor] = useState(LOOKBACK);
  const [playing, setPlaying] = useState(false);
  const [speedMs, setSpeedMs] = useState(250);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setPlaying(false);
    setError("");

    getReplay(startIndex, WEEK_HOURS)
      .then((res) => {
        if (cancelled) return;
        const list = res.points || [];
        setPoints(list);
        setCursor(Math.min(LOOKBACK, Math.max(0, list.length - 1)));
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
  }, [startIndex]);

  useEffect(() => {
    if (!playing || points.length === 0) return undefined;
    const id = setInterval(() => {
      setCursor((prev) => {
        if (prev >= points.length - 1) {
          setPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, speedMs);
    return () => clearInterval(id);
  }, [playing, points.length, speedMs]);

  const chartData = useMemo(
    () =>
      points.map((pt) => ({
        ...pt,
        label: formatAxisDayTime(pt.timestamp),
      })),
    [points],
  );

  const activePoint = chartData[cursor] || null;
  const windowStartIdx = Math.max(0, cursor - LOOKBACK);
  const windowStartPoint = chartData[windowStartIdx] || null;
  const naiveErr = activePoint
    ? Math.abs(activePoint.actual_volume - activePoint.naive_baseline)
    : 0;

  return (
    <div className="space-y-6">
      <div className="glass-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-100">
              1-Week Sliding Window Replay
            </h2>
            <p className="text-xs text-slate-400">
              Watch the shaded 24-hour lookback window move across 168 unseen
              test hours.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={startIndex <= minIndex || loading}
              onClick={() =>
                setStartIndex((s) => Math.max(minIndex, s - WEEK_HOURS))
              }
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-slate-700 disabled:opacity-40"
            >
              <SkipBack className="h-3.5 w-3.5" /> Prev Week
            </button>
            <button
              type="button"
              disabled={startIndex >= maxStart || loading}
              onClick={() =>
                setStartIndex((s) => Math.min(maxStart, s + WEEK_HOURS))
              }
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-slate-700 disabled:opacity-40"
            >
              Next Week <SkipForward className="h-3.5 w-3.5" />
            </button>
            {activePoint && (
              <button
                type="button"
                onClick={() => onInspectIndex(activePoint.index)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-medium text-cyan-300 hover:bg-cyan-500/25"
              >
                Inspect Hour #{activePoint.index}
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Playback Controls */}
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-3">
          <button
            type="button"
            disabled={loading || chartData.length === 0}
            onClick={() => setPlaying((p) => !p)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-cyan-500 to-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:from-cyan-400 hover:to-indigo-500 disabled:opacity-40"
          >
            {playing ? (
              <Pause className="h-3.5 w-3.5" />
            ) : (
              <Play className="h-3.5 w-3.5" />
            )}
            {playing ? "Pause" : "Play"}
          </button>

          <button
            type="button"
            onClick={() => setCursor((c) => Math.max(0, c - 1))}
            className="rounded-lg border border-slate-700 bg-slate-800 p-1.5 text-slate-300 hover:bg-slate-700"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() =>
              setCursor((c) => Math.min(chartData.length - 1, c + 1))
            }
            className="rounded-lg border border-slate-700 bg-slate-800 p-1.5 text-slate-300 hover:bg-slate-700"
          >
            <ChevronRight className="h-4 w-4" />
          </button>

          <input
            type="range"
            min={0}
            max={Math.max(0, chartData.length - 1)}
            value={cursor}
            onChange={(e) => {
              setPlaying(false);
              setCursor(Number(e.target.value));
            }}
            className="flex-1 min-w-[160px]"
          />

          <select
            value={speedMs}
            onChange={(e) => setSpeedMs(Number(e.target.value))}
            className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-200 focus:outline-none"
          >
            <option value={500}>0.5x</option>
            <option value={250}>1x</option>
            <option value={120}>2x</option>
            <option value={60}>4x</option>
          </select>
        </div>

        <ErrorBanner message={error} />

        {/* Active Hour Readouts */}
        {activePoint && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <KpiCard
              label={`Target Hour (#${activePoint.index})`}
              value={formatAxisDayTime(activePoint.timestamp)}
              badge={<CongestionBadge level={activePoint.congestion_level} />}
              subtext={formatFullDateTime(activePoint.timestamp)}
              accent="indigo"
            />
            <KpiCard
              label="Actual vs. LSTM Forecast"
              value={`${formatNumber(activePoint.actual_volume)} / ${formatNumber(activePoint.predicted_volume)}`}
              subtext="Cars/hour (recorded vs. predicted)"
              accent="cyan"
            />
            <KpiCard
              label="Error This Hour"
              value={`${formatNumber(activePoint.abs_error)} cars`}
              subtext={`Naive baseline missed by ${formatNumber(naiveErr)} cars`}
              accent={activePoint.abs_error <= naiveErr ? "emerald" : "rose"}
            />
          </div>
        )}

        {/* Replay Chart */}
        <div className="h-[380px] w-full">
          {loading ? (
            <div className="flex h-full items-center justify-center text-sm text-slate-400">
              Loading week replay...
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={chartData}
                margin={{ top: 12, right: 20, left: 4, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis
                  dataKey="label"
                  stroke="#64748b"
                  tick={{ fill: "#94a3b8", fontSize: 10 }}
                  interval={23}
                />
                <YAxis
                  stroke="#64748b"
                  tick={{ fill: "#94a3b8", fontSize: 11 }}
                  tickFormatter={(v) => formatNumber(v)}
                  width={56}
                />
                <Tooltip content={<ReplayTooltip />} />

                {/* Moving 24-hour lookback highlight */}
                {windowStartPoint && activePoint && (
                  <ReferenceArea
                    x1={windowStartPoint.label}
                    x2={activePoint.label}
                    fill="#6366f1"
                    fillOpacity={0.14}
                  />
                )}

                {activePoint && (
                  <ReferenceLine
                    x={activePoint.label}
                    stroke="#22d3ee"
                    strokeWidth={1.5}
                  />
                )}

                <Line
                  type="monotone"
                  dataKey="actual_volume"
                  name="Actual"
                  stroke="#e2e8f0"
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="predicted_volume"
                  name="LSTM"
                  stroke="#22d3ee"
                  strokeWidth={2}
                  strokeDasharray="5 3"
                  dot={false}
                  isAnimationActive={false}
                />

                {activePoint && (
                  <ReferenceDot
                    x={activePoint.label}
                    y={activePoint.predicted_volume}
                    r={6}
                    fill="#22d3ee"
                    stroke="#020617"
                    strokeWidth={2}
                  />
                )}
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </div>
  );
}
