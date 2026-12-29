const STYLES = {
  Light: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  Moderate: "bg-cyan-500/15 text-cyan-300 border-cyan-500/30",
  Heavy: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  Severe: "bg-rose-500/15 text-rose-300 border-rose-500/30",
};

export default function CongestionBadge({ level = "Light" }) {
  const style = STYLES[level] || STYLES.Moderate;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${style}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {level}
    </span>
  );
}
