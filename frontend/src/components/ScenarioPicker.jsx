import { useEffect, useState } from "react";
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  CloudRain,
  CloudSnow,
  Sun,
} from "lucide-react";
import { formatFullDateTime, formatNumber } from "../services/formatters";

function ScenarioIcon({ id }) {
  if (id.includes("rain"))
    return <CloudRain className="h-4 w-4 text-sky-400" />;
  if (id.includes("snow"))
    return <CloudSnow className="h-4 w-4 text-indigo-300" />;
  if (id.includes("holiday"))
    return <Calendar className="h-4 w-4 text-amber-400" />;
  if (id.includes("night"))
    return <Clock className="h-4 w-4 text-purple-400" />;
  return <Sun className="h-4 w-4 text-cyan-400" />;
}

export default function ScenarioPicker({
  scenarios = [],
  selectedIndex,
  minIndex = 24,
  maxIndex = 24,
  onSelectIndex,
  loading = false,
}) {
  const [draftIndex, setDraftIndex] = useState(selectedIndex ?? minIndex);

  useEffect(() => {
    if (selectedIndex !== null && selectedIndex !== undefined) {
      setDraftIndex(selectedIndex);
    }
  }, [selectedIndex]);

  const applyIndex = (next) => {
    const clamped = Math.max(
      minIndex,
      Math.min(maxIndex, Number(next) || minIndex),
    );
    setDraftIndex(clamped);
    onSelectIndex(clamped);
  };

  return (
    <div className="glass-card p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-100">
            Scenario Presets & Hour Explorer
          </h2>
          <p className="text-xs text-slate-400">
            Jump to a recorded test scenario or step hour-by-hour through the
            held-out timeline.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={loading || selectedIndex <= minIndex}
            onClick={() => applyIndex(selectedIndex - 1)}
            className="rounded-lg border border-slate-700 bg-slate-800/80 p-1.5 text-slate-300 hover:bg-slate-700 disabled:opacity-40"
            title="Previous hour"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              applyIndex(draftIndex);
            }}
            className="flex items-center gap-2"
          >
            <label className="text-xs text-slate-400">Index</label>
            <input
              type="number"
              min={minIndex}
              max={maxIndex}
              value={draftIndex}
              onChange={(e) => setDraftIndex(e.target.value)}
              className="w-24 rounded-lg border border-slate-700 bg-slate-950/70 px-2.5 py-1 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading}
              className="rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-1 text-xs font-medium text-cyan-300 hover:bg-cyan-500/25 disabled:opacity-50"
            >
              Load
            </button>
          </form>

          <button
            type="button"
            disabled={loading || selectedIndex >= maxIndex}
            onClick={() => applyIndex(selectedIndex + 1)}
            className="rounded-lg border border-slate-700 bg-slate-800/80 p-1.5 text-slate-300 hover:bg-slate-700 disabled:opacity-40"
            title="Next hour"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {scenarios.length > 0 && (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {scenarios.map((s) => {
            const active = selectedIndex === s.target_index;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => applyIndex(s.target_index)}
                className={`rounded-xl border p-3 text-left transition ${
                  active
                    ? "border-cyan-400/60 bg-cyan-500/10 shadow-md shadow-cyan-500/10"
                    : "border-slate-800 bg-slate-950/40 hover:border-slate-700 hover:bg-slate-900/80"
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <ScenarioIcon id={s.id} />
                  <span className="text-[11px] font-medium text-slate-400">
                    {s.weather}
                  </span>
                </div>
                <p className="text-xs font-semibold text-slate-100 leading-snug">
                  {s.label}
                </p>
                <p className="mt-1 text-[11px] text-slate-400 truncate">
                  {formatFullDateTime(s.timestamp)}
                </p>
                <p className="mt-1 text-[11px] text-cyan-300/90 font-medium">
                  Actual: {formatNumber(s.actual_volume)} / hr
                </p>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
