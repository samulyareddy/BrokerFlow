import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Bell,
  Calendar,
  CheckCircle2,
  Clock,
  Loader2,
  RefreshCw,
  User,
  XCircle,
} from "lucide-react";
import { Link } from "react-router-dom";
import AlertBanner from "../components/AlertBanner";
import FollowUpForm from "../components/FollowUpForm";
import FollowUpStatusBadge from "../components/FollowUpStatusBadge";
import { getApiErrorMessage } from "../services/api";
import { getBuyers } from "../services/buyerService";
import {
  createFollowUp,
  getFollowUps,
  isFollowUpOverdue,
  updateFollowUp,
} from "../services/followUpService";
import { getVisits } from "../services/visitService";

function formatDateTime(isoString) {
  if (!isoString) return "—";
  return new Date(isoString).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export default function FollowUpsPage() {
  const [followUps, setFollowUps] = useState([]);
  const [buyers, setBuyers] = useState([]);
  const [visits, setVisits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [updatingId, setUpdatingId] = useState(null);
  const [activeTab, setActiveTab] = useState("all");
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [followUpsData, buyersData, visitsData] = await Promise.all([
        getFollowUps(),
        getBuyers(),
        getVisits(),
      ]);
      const sorted = (Array.isArray(followUpsData) ? followUpsData : []).sort(
        (a, b) => new Date(a.due_date) - new Date(b.due_date)
      );
      setFollowUps(sorted);
      setBuyers(Array.isArray(buyersData) ? buyersData : []);
      setVisits(Array.isArray(visitsData) ? visitsData : []);
      setError("");
    } catch (err) {
      setError(getApiErrorMessage(err, "Failed to load follow-up reminders."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const buyerMap = useMemo(() => {
    const map = {};
    for (const b of buyers) map[b.id] = b;
    return map;
  }, [buyers]);

  const visitMap = useMemo(() => {
    const map = {};
    for (const v of visits) map[v.id] = v;
    return map;
  }, [visits]);

  const counts = useMemo(() => {
    const overdue = followUps.filter((f) => isFollowUpOverdue(f)).length;
    const pending = followUps.filter(
      (f) => f.status === "Pending" && !isFollowUpOverdue(f)
    ).length;
    const completed = followUps.filter((f) => f.status === "Completed").length;
    const cancelled = followUps.filter((f) => f.status === "Cancelled").length;
    return {
      all: followUps.length,
      pending,
      overdue,
      completed,
      cancelled,
    };
  }, [followUps]);

  const filteredFollowUps = useMemo(() => {
    if (activeTab === "pending") {
      return followUps.filter(
        (f) => f.status === "Pending" && !isFollowUpOverdue(f)
      );
    }
    if (activeTab === "overdue") {
      return followUps.filter((f) => isFollowUpOverdue(f));
    }
    if (activeTab === "completed") {
      return followUps.filter((f) => f.status === "Completed");
    }
    if (activeTab === "cancelled") {
      return followUps.filter((f) => f.status === "Cancelled");
    }
    return followUps;
  }, [followUps, activeTab]);

  async function handleCreate(payload) {
    setIsSubmitting(true);
    setError("");
    setSuccessMessage("");
    try {
      const created = await createFollowUp(payload);
      setFollowUps((prev) =>
        [...prev, created].sort(
          (a, b) => new Date(a.due_date) - new Date(b.due_date)
        )
      );
      setSuccessMessage("Follow-up reminder created.");
      return true;
    } catch (err) {
      setError(getApiErrorMessage(err, "Failed to create follow-up reminder."));
      return false;
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleStatusUpdate(followUp, nextStatus) {
    setUpdatingId(followUp.id);
    setError("");
    setSuccessMessage("");
    try {
      const updated = await updateFollowUp(followUp.id, { status: nextStatus });
      setFollowUps((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
      setSuccessMessage(`Reminder marked as ${updated.status}.`);
    } catch (err) {
      setError(getApiErrorMessage(err, "Failed to update reminder status."));
    } finally {
      setUpdatingId(null);
    }
  }

  const tabs = [
    { key: "all", label: `All (${counts.all})` },
    { key: "pending", label: `Pending (${counts.pending})` },
    { key: "overdue", label: `Overdue (${counts.overdue})` },
    { key: "completed", label: `Completed (${counts.completed})` },
    { key: "cancelled", label: `Cancelled (${counts.cancelled})` },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            Follow-up Reminders
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Stay on top of pending, overdue, and completed buyer follow-ups.
          </p>
        </div>

        <button
          type="button"
          onClick={loadData}
          disabled={loading}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-xs transition-colors hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          <span>Refresh</span>
        </button>
      </div>

      <AlertBanner
        type="success"
        message={successMessage}
        onDismiss={() => setSuccessMessage("")}
      />
      <AlertBanner type="error" message={error} onDismiss={() => setError("")} />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-1">
          <h3 className="text-base font-semibold text-slate-900">
            Create Reminder
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Schedule a follow-up for a buyer and optional property visit.
          </p>

          <div className="mt-5">
            {buyers.length === 0 && !loading ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-5 text-center">
                <p className="text-sm font-medium text-slate-700">
                  No buyers available
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Add a buyer first before creating a follow-up reminder.
                </p>
                <Link
                  to="/buyers/new"
                  className="mt-3 inline-flex rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  Add Buyer
                </Link>
              </div>
            ) : (
              <FollowUpForm
                buyers={buyers}
                visits={visits}
                onSubmit={handleCreate}
                isSubmitting={isSubmitting}
              />
            )}
          </div>
        </div>

        <div className="space-y-4 lg:col-span-2">
          <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-slate-200 bg-white p-3 shadow-xs">
            {tabs.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === tab.key
                    ? "bg-indigo-600 text-white"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="flex min-h-[260px] items-center justify-center rounded-2xl border border-slate-200 bg-white">
              <div className="flex items-center gap-2.5 text-sm text-slate-500">
                <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
                <span>Loading follow-up reminders...</span>
              </div>
            </div>
          ) : filteredFollowUps.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
              <Bell className="mx-auto h-10 w-10 text-slate-400" />
              <h3 className="mt-3 text-base font-semibold text-slate-900">
                No reminders in this view
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                Use the form to create a new follow-up reminder.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredFollowUps.map((item) => {
                const buyer = buyerMap[item.buyer_id];
                const visit = item.visit_id ? visitMap[item.visit_id] : null;
                const isUpdating = updatingId === item.id;
                const overdue = isFollowUpOverdue(item);

                return (
                  <div
                    key={item.id}
                    className={`rounded-2xl border bg-white p-5 shadow-xs transition-shadow hover:shadow-sm ${
                      overdue ? "border-rose-200" : "border-slate-200"
                    }`}
                  >
                    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <h4 className="text-base font-semibold text-slate-900">
                            {item.purpose}
                          </h4>
                          <FollowUpStatusBadge followUp={item} />
                        </div>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5 text-slate-400" />
                            Due: {formatDateTime(item.due_date)}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <User className="h-3.5 w-3.5 text-slate-400" />
                            <Link
                              to={`/buyers/${item.buyer_id}`}
                              className="font-semibold text-indigo-600 hover:text-indigo-700"
                            >
                              {buyer ? buyer.name : item.buyer_id}
                            </Link>
                          </span>
                          {visit && (
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="h-3.5 w-3.5 text-slate-400" />
                              <Link
                                to={`/visits/${visit.id}`}
                                className="font-medium text-slate-700 hover:text-indigo-600"
                              >
                                {visit.property_title}
                              </Link>
                            </span>
                          )}
                        </div>

                        {item.notes && (
                          <p className="pt-1 text-xs text-slate-500">
                            {item.notes}
                          </p>
                        )}
                      </div>

                      {item.status === "Pending" && (
                        <div className="flex shrink-0 flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={isUpdating}
                            onClick={() =>
                              handleStatusUpdate(item, "Completed")
                            }
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-600/20 transition-colors hover:bg-emerald-100 disabled:opacity-60"
                          >
                            {isUpdating ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            )}
                            <span>Complete</span>
                          </button>
                          <button
                            type="button"
                            disabled={isUpdating}
                            onClick={() =>
                              handleStatusUpdate(item, "Cancelled")
                            }
                            className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 ring-1 ring-inset ring-slate-500/20 transition-colors hover:bg-slate-200 disabled:opacity-60"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            <span>Cancel</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

