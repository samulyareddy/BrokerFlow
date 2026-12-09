import {
  ArrowRightLeft,
  BellPlus,
  CalendarCheck2,
  CalendarPlus,
  CalendarX,
  CheckCircle2,
  Clock,
  Loader2,
  MessageSquare,
  UserPlus,
  XCircle,
} from "lucide-react";

const EVENT_CONFIG = {
  buyer_created: {
    icon: UserPlus,
    badgeClass: "bg-indigo-50 text-indigo-600 ring-indigo-600/20",
  },
  stage_changed: {
    icon: ArrowRightLeft,
    badgeClass: "bg-amber-50 text-amber-600 ring-amber-600/20",
  },
  visit_scheduled: {
    icon: CalendarPlus,
    badgeClass: "bg-sky-50 text-sky-600 ring-sky-600/20",
  },
  visit_completed: {
    icon: CalendarCheck2,
    badgeClass: "bg-emerald-50 text-emerald-600 ring-emerald-600/20",
  },
  visit_cancelled: {
    icon: CalendarX,
    badgeClass: "bg-slate-100 text-slate-600 ring-slate-500/20",
  },
  visit_no_show: {
    icon: CalendarX,
    badgeClass: "bg-rose-50 text-rose-600 ring-rose-600/20",
  },
  feedback_submitted: {
    icon: MessageSquare,
    badgeClass: "bg-violet-50 text-violet-600 ring-violet-600/20",
  },
  follow_up_created: {
    icon: BellPlus,
    badgeClass: "bg-cyan-50 text-cyan-600 ring-cyan-600/20",
  },
  follow_up_completed: {
    icon: CheckCircle2,
    badgeClass: "bg-emerald-50 text-emerald-600 ring-emerald-600/20",
  },
  follow_up_cancelled: {
    icon: XCircle,
    badgeClass: "bg-slate-100 text-slate-600 ring-slate-500/20",
  },
};

function formatTimestamp(isoString) {
  if (!isoString) return "—";
  return new Date(isoString).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export default function BuyerTimeline({ events = [], loading = false }) {
  if (loading) {
    return (
      <div className="flex items-center gap-2 py-6 text-sm text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
        <span>Loading activity timeline...</span>
      </div>
    );
  }

  if (events.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-8 text-center">
        <Clock className="mx-auto h-8 w-8 text-slate-400" />
        <p className="mt-2 text-sm font-medium text-slate-700">
          No recorded activities yet
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Schedule a property visit or add a follow-up reminder to start
          building this buyer&apos;s activity history.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <ol className="relative ml-3 border-l border-slate-200 pl-6 space-y-6">
        {events.map((event) => {
          const cfg = EVENT_CONFIG[event.event_type] || {
            icon: Clock,
            badgeClass: "bg-slate-100 text-slate-600 ring-slate-500/20",
          };
          const Icon = cfg.icon;

          return (
            <li key={event.id} className="relative">
              <span
                className={`absolute -left-[37px] flex h-7 w-7 items-center justify-center rounded-full ring-4 ring-white ${cfg.badgeClass}`}
              >
                <Icon className="h-3.5 w-3.5" />
              </span>

              <div className="flex flex-col justify-between gap-1 sm:flex-row sm:items-center">
                <h4 className="text-sm font-semibold text-slate-900">
                  {event.title}
                </h4>
                <time className="text-xs text-slate-400">
                  {formatTimestamp(event.timestamp)}
                </time>
              </div>

              <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                {event.description}
              </p>

              {event.event_type === "feedback_submitted" &&
                event.metadata && (
                  <div className="mt-2.5 grid gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs sm:grid-cols-3">
                    <div>
                      <span className="font-semibold text-slate-500">
                        Property:
                      </span>{" "}
                      <span className="text-slate-800">
                        {event.metadata.property_feedback}
                      </span>
                    </div>
                    <div>
                      <span className="font-semibold text-slate-500">
                        Location:
                      </span>{" "}
                      <span className="text-slate-800">
                        {event.metadata.location_feedback}
                      </span>
                    </div>
                    <div>
                      <span className="font-semibold text-slate-500">
                        Budget:
                      </span>{" "}
                      <span className="text-slate-800">
                        {event.metadata.budget_feedback}
                      </span>
                    </div>
                  </div>
                )}
            </li>
          );
        })}
      </ol>

      {events.length === 1 && events[0].event_type === "buyer_created" && (
        <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-3 text-xs text-slate-500">
          This buyer was recently added. Schedule a property visit, submit
          feedback, or create a follow-up reminder to see more milestones here.
        </p>
      )}
    </div>
  );
}

