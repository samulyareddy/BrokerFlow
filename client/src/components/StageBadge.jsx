import { STAGE_BADGE_STYLES } from "../services/buyerService";

export default function StageBadge({ status }) {
  const label = status || "New Lead";
  const styles =
    STAGE_BADGE_STYLES[label] || "bg-slate-100 text-slate-600 ring-slate-500/20";

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${styles}`}
    >
      {label}
    </span>
  );
}
