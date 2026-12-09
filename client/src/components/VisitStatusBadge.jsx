import {
  VISIT_STATUSES,
  VISIT_STATUS_BADGE_STYLES,
} from "../services/visitService";

export default function VisitStatusBadge({ status }) {
  const key = status || "scheduled";
  const styles =
    VISIT_STATUS_BADGE_STYLES[key] ||
    "bg-slate-100 text-slate-600 ring-slate-500/20";
  const label =
    VISIT_STATUSES.find((item) => item.value === key)?.label || key;

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${styles}`}
    >
      {label}
    </span>
  );
}

