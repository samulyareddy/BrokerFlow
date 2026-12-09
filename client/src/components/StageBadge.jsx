import { STAGE_BADGE_STYLES } from "../services/buyerService";

export default function StageBadge({ status }) {
  const key = (status || "active").toLowerCase();
  const styles = STAGE_BADGE_STYLES[key] || STAGE_BADGE_STYLES.inactive;
  const label = key.charAt(0).toUpperCase() + key.slice(1);

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${styles}`}
    >
      {label}
    </span>
  );
}

