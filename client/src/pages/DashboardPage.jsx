import { useCallback, useEffect, useState } from "react";
import {
  ArrowRight, CalendarClock, CheckCircle2, Clock3, Loader2, RefreshCw,
  UserPlus, Users, UserRoundPlus, Home, CircleCheck,
} from "lucide-react";
import { Link } from "react-router-dom";
import AlertBanner from "../components/AlertBanner";
import { getApiErrorMessage } from "../services/api";
import { getDashboardAnalytics } from "../services/buyerService";

const stageColors = ["#0ea5e9", "#06b6d4", "#8b5cf6", "#14b8a6", "#f59e0b", "#10b981", "#f43f5e"];
const metricCards = [
  ["total_buyers", "Total Buyers", Users, "indigo"],
  ["new_leads", "New Leads", UserRoundPlus, "sky"],
  ["visits_scheduled", "Visits Scheduled", CalendarClock, "violet"],
  ["visits_completed", "Visits Completed", CircleCheck, "teal"],
  ["pending_follow_ups", "Pending Follow-ups", Clock3, "amber"],
  ["closed_deals", "Closed Deals", CheckCircle2, "emerald"],
];
const iconColors = {
  indigo: "bg-indigo-50 text-indigo-600", sky: "bg-sky-50 text-sky-600",
  violet: "bg-violet-50 text-violet-600", teal: "bg-teal-50 text-teal-600",
  amber: "bg-amber-50 text-amber-600", emerald: "bg-emerald-50 text-emerald-600",
};

function formatDate(value) {
  if (!value) return "Date not set";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Date not set" : new Intl.DateTimeFormat("en-IN", {
    day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit",
  }).format(date);
}

function PipelineChart({ pipeline = [] }) {
  const total = pipeline.reduce((sum, item) => sum + item.count, 0);
  const segments = pipeline.reduce((items, item, index) => {
    if (item.count > 0 && total > 0) items.push(`${stageColors[index]} ${item.count / total * 100}%`);
    return items;
  }, []);
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
      <div className="flex items-center justify-between">
        <div><h3 className="text-base font-semibold text-slate-900">Buyer Pipeline</h3>
          <p className="mt-1 text-sm text-slate-500">Distribution by current stage</p></div>
        <span className="rounded-lg bg-indigo-50 p-2 text-indigo-600"><Home className="h-4 w-4" /></span>
      </div>
      {total === 0 ? <div className="mt-6 rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">Pipeline data will appear when buyers are added.</div> : <>
        <div className="mt-6 h-3 overflow-hidden rounded-full bg-slate-100" style={{ background: `linear-gradient(to right, ${segments.join(", ")})` }} />
        <div className="mt-5 grid gap-x-3 gap-y-3 sm:grid-cols-2">
          {pipeline.map((item, index) => <div key={item.stage} className="flex items-center justify-between gap-2 text-sm">
            <span className="flex min-w-0 items-center gap-2 text-slate-600"><i className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: stageColors[index] }} /><span className="truncate">{item.stage}</span></span>
            <span className="font-semibold text-slate-900">{item.count}</span>
          </div>)}
        </div>
      </>}
    </section>
  );
}

export default function DashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const loadDashboard = useCallback(async (background = false) => {
    if (background) setRefreshing(true); else setLoading(true);
    try {
      const result = await getDashboardAnalytics();
      setData(result);
      setError("");
    } catch (err) {
      setError(getApiErrorMessage(err, "Failed to load dashboard analytics."));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
    const timer = window.setInterval(() => loadDashboard(true), 30000);
    const onFocus = () => loadDashboard(true);
    window.addEventListener("focus", onFocus);
    return () => { window.clearInterval(timer); window.removeEventListener("focus", onFocus); };
  }, [loadDashboard]);

  if (loading) return <div className="flex min-h-[320px] items-center justify-center gap-2.5 text-sm text-slate-500"><Loader2 className="h-5 w-5 animate-spin text-indigo-600" />Loading live dashboard analytics...</div>;

  const metrics = data?.metrics ?? {};
  return <div className="space-y-6">
    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
      <div><h2 className="text-2xl font-bold tracking-tight text-slate-900">Live Dashboard</h2>
        <p className="mt-1 text-sm text-slate-500">Buyer, visit, and follow-up activity from your CRM.</p></div>
      <div className="flex items-center gap-3">
        {refreshing && <span className="text-xs text-slate-500">Updating…</span>}
        <button onClick={() => loadDashboard(true)} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50" aria-label="Refresh dashboard"><RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />Refresh</button>
        <Link to="/buyers/new" className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"><UserPlus className="h-4 w-4" />Add New Buyer</Link>
      </div>
    </div>
    <AlertBanner type="error" message={error} onDismiss={() => setError("")} />
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {metricCards.map(([key, label, Icon, color]) => <div key={key} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-center justify-between"><span className="text-sm font-medium text-slate-500">{label}</span><span className={`flex h-9 w-9 items-center justify-center rounded-lg ${iconColors[color]}`}><Icon className="h-4 w-4" /></span></div>
        <p className="mt-3 text-3xl font-bold text-slate-900">{metrics[key] ?? "—"}</p>
      </div>)}
    </div>
    <div className="grid gap-6 lg:grid-cols-2">
      <PipelineChart pipeline={data?.pipeline ?? []} />
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex items-center justify-between"><div><h3 className="text-base font-semibold text-slate-900">Upcoming Follow-ups</h3><p className="mt-1 text-sm text-slate-500">Next pending reminders</p></div><Link to="/follow-ups" className="text-sm font-medium text-indigo-600 hover:text-indigo-700">View all <ArrowRight className="inline h-4 w-4" /></Link></div>
        {!data?.upcoming_follow_ups?.length ? <p className="mt-6 rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">No upcoming follow-ups scheduled.</p> : <ul className="mt-3 divide-y divide-slate-100">{data.upcoming_follow_ups.map(item => <li key={item.id} className="py-3"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="truncate text-sm font-semibold text-slate-800">{item.buyer_name}</p><p className="mt-0.5 truncate text-xs text-slate-500">{item.purpose}</p></div><time className="shrink-0 text-xs font-medium text-slate-500">{formatDate(item.due_date)}</time></div></li>)}</ul>}
      </section>
    </div>
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
      <div className="flex items-center justify-between"><div><h3 className="text-base font-semibold text-slate-900">Recent Buyer Activities</h3><p className="mt-1 text-sm text-slate-500">Latest property visit updates</p></div><Link to="/visits" className="text-sm font-medium text-indigo-600 hover:text-indigo-700">View visits <ArrowRight className="inline h-4 w-4" /></Link></div>
      {!data?.recent_activities?.length ? <p className="mt-6 rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">Buyer activity will appear here when visits are created.</p> : <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[520px] text-left text-sm"><thead className="text-xs uppercase tracking-wide text-slate-400"><tr><th className="pb-3 font-medium">Buyer</th><th className="pb-3 font-medium">Activity</th><th className="pb-3 font-medium">Status</th><th className="pb-3 text-right font-medium">Updated</th></tr></thead><tbody className="divide-y divide-slate-100">{data.recent_activities.map(item => <tr key={item.id}><td className="py-3 font-semibold text-slate-800">{item.buyer_name}</td><td className="py-3 text-slate-600">{item.property_title}</td><td className="py-3 capitalize text-slate-600">{String(item.status).replaceAll("_", " ")}</td><td className="py-3 text-right text-xs text-slate-500">{formatDate(item.updated_at || item.visit_date)}</td></tr>)}</tbody></table></div>}
    </section>
  </div>;
}
