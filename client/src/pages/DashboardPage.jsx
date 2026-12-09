import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  BadgeIndianRupee,
  CheckCircle2,
  Loader2,
  TrendingUp,
  UserPlus,
  Users,
} from "lucide-react";
import { Link } from "react-router-dom";
import AlertBanner from "../components/AlertBanner";
import StageBadge from "../components/StageBadge";
import { getApiErrorMessage } from "../services/api";
import { BUYER_STAGES, getBuyers } from "../services/buyerService";

function formatCurrency(amount) {
  return new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: 0,
  }).format(Number(amount || 0));
}

export default function DashboardPage() {
  const [buyers, setBuyers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    getBuyers()
      .then((data) => {
        if (!active) return;
        setBuyers(Array.isArray(data) ? data : []);
        setError("");
      })
      .catch((err) => {
        if (!active) return;
        setError(getApiErrorMessage(err, "Failed to load dashboard metrics."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const stats = useMemo(() => {
    const total = buyers.length;
    const activeCount = buyers.filter(
      (b) => b.status === "active" || b.status === "negotiating"
    ).length;
    const closedCount = buyers.filter((b) => b.status === "closed").length;
    const totalBudget = buyers.reduce(
      (sum, b) => sum + Number(b.budget || 0),
      0
    );

    const byStage = BUYER_STAGES.map((stage) => ({
      ...stage,
      count: buyers.filter((b) => b.status === stage.value).length,
    }));

    return { total, activeCount, closedCount, totalBudget, byStage };
  }, [buyers]);

  const recentBuyers = buyers.slice(0, 5);

  if (loading) {
    return (
      <div className="flex min-h-[320px] items-center justify-center">
        <div className="flex items-center gap-2.5 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
          <span>Loading pipeline overview...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            Pipeline Overview
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Real-time buyer metrics synced with your MongoDB database.
          </p>
        </div>

        <Link
          to="/buyers/new"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700"
        >
          <UserPlus className="h-4 w-4" />
          <span>Add New Buyer</span>
        </Link>
      </div>

      <AlertBanner type="error" message={error} onDismiss={() => setError("")} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">
              Total Buyers
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <Users className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {stats.total}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">
              Active & Negotiating
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <TrendingUp className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {stats.activeCount}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">
              Closed Deals
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-50 text-sky-600">
              <CheckCircle2 className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {stats.closedCount}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">
              Total Pipeline Budget
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
              <BadgeIndianRupee className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 truncate text-2xl font-bold text-slate-900 sm:text-3xl">
            {formatCurrency(stats.totalBudget)}
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-2">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-900">
              Recent Buyers
            </h3>
            <Link
              to="/buyers"
              className="inline-flex items-center gap-1 text-sm font-medium text-indigo-600 hover:text-indigo-700"
            >
              <span>View all</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {recentBuyers.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-8 text-center">
              <Users className="mx-auto h-8 w-8 text-slate-400" />
              <p className="mt-2 text-sm font-medium text-slate-700">
                No buyers in your pipeline yet
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Add your first buyer lead to start tracking budgets and stages.
              </p>
              <Link
                to="/buyers/new"
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>Add Buyer</span>
              </Link>
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100">
              {recentBuyers.map((buyer) => (
                <li key={buyer.id}>
                  <Link
                    to={`/buyers/${buyer.id}`}
                    className="flex items-center justify-between gap-4 rounded-lg px-2 py-3 transition-colors hover:bg-slate-50"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">
                        {buyer.name}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {buyer.email} &bull;{" "}
                        {buyer.preferred_locations?.length
                          ? buyer.preferred_locations.join(", ")
                          : "Any location"}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      <span className="hidden text-sm font-medium text-slate-700 sm:inline">
                        {formatCurrency(buyer.budget)}
                      </span>
                      <StageBadge status={buyer.status} />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <h3 className="text-base font-semibold text-slate-900">
            By Pipeline Stage
          </h3>
          <div className="mt-4 space-y-3">
            {stats.byStage.map((stage) => {
              const pct =
                stats.total > 0
                  ? Math.round((stage.count / stats.total) * 100)
                  : 0;
              return (
                <div key={stage.value} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-slate-700">
                      {stage.label}
                    </span>
                    <span className="text-xs font-semibold text-slate-500">
                      {stage.count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-indigo-600 transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

