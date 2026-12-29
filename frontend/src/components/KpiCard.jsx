const ACCENTS = {
  cyan: "text-cyan-400 bg-cyan-500/10 border-cyan-500/20",
  indigo: "text-indigo-400 bg-indigo-500/10 border-indigo-500/20",
  emerald: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
  amber: "text-amber-400 bg-amber-500/10 border-amber-500/20",
  rose: "text-rose-400 bg-rose-500/10 border-rose-500/20",
};

export default function KpiCard({
  label,
  value,
  subtext,
  badge,
  icon: Icon,
  accent = "cyan",
}) {
  const iconStyle = ACCENTS[accent] || ACCENTS.cyan;

  return (
    <div className="glass-card p-5 flex flex-col justify-between gap-3">
      <div className="flex items-start justify-between gap-3">
        <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
          {label}
        </span>
        {Icon && (
          <div className={`rounded-lg border p-2 ${iconStyle}`}>
            <Icon className="h-4 w-4" />
          </div>
        )}
      </div>

      <div className="flex items-baseline justify-between gap-2 flex-wrap">
        <span className="text-2xl font-semibold tracking-tight text-slate-100">
          {value}
        </span>
        {badge}
      </div>

      {subtext && <p className="text-xs text-slate-400">{subtext}</p>}
    </div>
  );
}
