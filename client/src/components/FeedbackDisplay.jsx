import { BadgeIndianRupee, Home, MapPin } from "lucide-react";

export default function FeedbackDisplay({ feedback }) {
  if (!feedback) return null;

  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
        <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
          <Home className="h-3.5 w-3.5 text-indigo-600" />
          <span>Property Feedback</span>
        </div>
        <p className="mt-1.5 whitespace-pre-wrap text-sm text-slate-800">
          {feedback.property_feedback}
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
        <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
          <MapPin className="h-3.5 w-3.5 text-indigo-600" />
          <span>Location Feedback</span>
        </div>
        <p className="mt-1.5 whitespace-pre-wrap text-sm text-slate-800">
          {feedback.location_feedback}
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
        <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
          <BadgeIndianRupee className="h-3.5 w-3.5 text-indigo-600" />
          <span>Budget Feedback</span>
        </div>
        <p className="mt-1.5 whitespace-pre-wrap text-sm text-slate-800">
          {feedback.budget_feedback}
        </p>
      </div>
    </div>
  );
}

