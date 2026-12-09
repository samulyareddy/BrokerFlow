import { isFollowUpOverdue } from "../services/followUpService";

const STATUS_STYLES = {
  Overdue: "bg-rose-50 text-rose-700 ring-rose-600/20",
  Pending: "bg-amber-50 text-amber-700 ring-amber-600/20",
  Completed: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  Cancelled: "bg-slate-100 text-slate-600 ring-slate-500/20",
};

export default function FollowUpStatusBadge({ followUp }) {
  const overdue = isFollowUpOverdue(followUp);
  const label = overdue ? "Overdue" : followUp?.status || "Pending";
  const style = STATUS_STYLES[label] || STATUS_STYLES.Pending;

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${style}`}
    >
      {label}
    </span>
  );
}

