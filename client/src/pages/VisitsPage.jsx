import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Calendar,
  Clock,
  Loader2,
  MapPin,
  RefreshCw,
  User,
} from "lucide-react";
import { Link } from "react-router-dom";
import AlertBanner from "../components/AlertBanner";
import FeedbackDisplay from "../components/FeedbackDisplay";
import VisitFeedbackForm from "../components/VisitFeedbackForm";
import VisitForm from "../components/VisitForm";
import VisitStatusBadge from "../components/VisitStatusBadge";
import { getApiErrorMessage } from "../services/api";
import { getBuyers } from "../services/buyerService";
import {
  VISIT_STATUSES,
  createVisit,
  getVisitFeedback,
  getVisits,
  submitVisitFeedback,
  updateVisit,
} from "../services/visitService";

const FILTER_TABS = [
  { key: "all", label: "All Visits" },
  { key: "upcoming", label: "Upcoming" },
  { key: "completed", label: "Completed" },
  { key: "other", label: "Cancelled / No Show" },
];

function formatDateTime(isoString) {
  if (!isoString) return "—";
  return new Date(isoString).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export default function VisitsPage() {
  const [visits, setVisits] = useState([]);
  const [buyers, setBuyers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmittingFeedback, setIsSubmittingFeedback] = useState(false);
  const [selectedVisitFeedback, setSelectedVisitFeedback] = useState(null);
  const [updatingId, setUpdatingId] = useState(null);
  const [activeTab, setActiveTab] = useState("all");
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [visitsData, buyersData] = await Promise.all([
        getVisits(),
        getBuyers(),
      ]);
      setVisits(Array.isArray(visitsData) ? visitsData : []);
      setBuyers(Array.isArray(buyersData) ? buyersData : []);
      setError("");
    } catch (err) {
      setError(getApiErrorMessage(err, "Failed to load property visits."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const buyerMap = useMemo(() => {
    const map = {};
    for (const b of buyers) {
      map[b.id] = b;
    }
    return map;
  }, [buyers]);

  const filteredVisits = useMemo(() => {
    if (activeTab === "upcoming") {
      return visits.filter((v) => v.status === "scheduled");
    }
    if (activeTab === "completed") {
      return visits.filter((v) => v.status === "completed");
    }
    if (activeTab === "other") {
      return visits.filter(
        (v) => v.status === "cancelled" || v.status === "no_show"
      );
    }
    return visits;
  }, [visits, activeTab]);

  async function handleScheduleVisit(payload) {
    setIsSubmitting(true);
    setError("");
    setSuccessMessage("");
    try {
      const created = await createVisit(payload);
      setVisits((prev) =>
        [...prev, created].sort(
          (a, b) => new Date(a.visit_date) - new Date(b.visit_date)
        )
      );
      setSuccessMessage(
        `Visit scheduled for "${created.property_title}".`
      );
      return true;
    } catch (err) {
      setError(getApiErrorMessage(err, "Failed to schedule property visit."));
      return false;
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleSelectFeedbackVisit(visitId) {
    if (!visitId) {
      setSelectedVisitFeedback(null);
      return;
    }
    try {
      const existing = await getVisitFeedback(visitId);
      setSelectedVisitFeedback(existing);
    } catch (err) {
      if (err?.response?.status === 404) {
        setSelectedVisitFeedback(null);
      } else {
        setError(getApiErrorMessage(err, "Failed to load visit feedback."));
      }
    }
  }

  async function handleFeedbackSubmit(visitId, payload) {
    setIsSubmittingFeedback(true);
    setError("");
    setSuccessMessage("");
    try {
      const saved = await submitVisitFeedback(visitId, payload);
      setSelectedVisitFeedback(saved);
      setVisits((prev) =>
        prev.map((item) =>
          item.id === visitId
            ? {
                ...item,
                feedback: {
                  property_feedback: saved.property_feedback,
                  location_feedback: saved.location_feedback,
                  budget_feedback: saved.budget_feedback,
                },
              }
            : item
        )
      );
      setSuccessMessage("Visit feedback saved successfully.");
    } catch (err) {
      setError(getApiErrorMessage(err, "Failed to submit visit feedback."));
    } finally {
      setIsSubmittingFeedback(false);
    }
  }

  async function handleStatusChange(visit, nextStatus) {
    if (visit.status === nextStatus) return;
    setUpdatingId(visit.id);
    setError("");
    setSuccessMessage("");
    try {
      const updated = await updateVisit(visit.id, { status: nextStatus });
      setVisits((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
      setSuccessMessage(
        `Updated "${updated.property_title}" status to ${updated.status}.`
      );
    } catch (err) {
      setError(getApiErrorMessage(err, "Failed to update visit status."));
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            Property Visits
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Schedule site visits for buyers and track upcoming and completed
            appointments.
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
        <div className="space-y-6 lg:col-span-1">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <h3 className="text-base font-semibold text-slate-900">
              Schedule New Visit
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Select a buyer and property details to book a viewing.
            </p>

            <div className="mt-5">
              {buyers.length === 0 && !loading ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-5 text-center">
                  <p className="text-sm font-medium text-slate-700">
                    No buyers available
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Add a buyer first before scheduling a property visit.
                  </p>
                  <Link
                    to="/buyers/new"
                    className="mt-3 inline-flex rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    Add Buyer
                  </Link>
                </div>
              ) : (
                <VisitForm
                  buyers={buyers}
                  onSubmit={handleScheduleVisit}
                  isSubmitting={isSubmitting}
                />
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <h3 className="text-base font-semibold text-slate-900">
              Submit Visit Feedback
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Select a visit and record Property, Location, and Budget feedback.
            </p>
            <div className="mt-5">
              {visits.length === 0 && !loading ? (
                <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-center text-xs text-slate-500">
                  Schedule a property visit first to submit feedback.
                </p>
              ) : (
                <VisitFeedbackForm
                  visits={visits}
                  initialFeedback={selectedVisitFeedback}
                  onSelectVisit={handleSelectFeedbackVisit}
                  onSubmit={handleFeedbackSubmit}
                  isSubmitting={isSubmittingFeedback}
                />
              )}
            </div>
          </div>
        </div>

        <div className="space-y-4 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-xs">
            <div className="flex flex-wrap gap-1.5">
              {FILTER_TABS.map((tab) => (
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
            <span className="px-2 text-xs font-medium text-slate-500">
              {filteredVisits.length}{" "}
              {filteredVisits.length === 1 ? "visit" : "visits"}
            </span>
          </div>

          {loading ? (
            <div className="flex min-h-[260px] items-center justify-center rounded-2xl border border-slate-200 bg-white">
              <div className="flex items-center gap-2.5 text-sm text-slate-500">
                <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
                <span>Loading scheduled visits...</span>
              </div>
            </div>
          ) : filteredVisits.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
              <Calendar className="mx-auto h-10 w-10 text-slate-400" />
              <h3 className="mt-3 text-base font-semibold text-slate-900">
                No visits in this view
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                Use the scheduler form to book a new property visit.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredVisits.map((visit) => {
                const buyer = buyerMap[visit.buyer_id];
                const isUpdating = updatingId === visit.id;

                return (
                  <div
                    key={visit.id}
                    className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition-shadow hover:shadow-sm"
                  >
                    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <Link
                            to={`/visits/${visit.id}`}
                            className="text-base font-semibold text-slate-900 hover:text-indigo-600"
                          >
                            {visit.property_title}
                          </Link>
                          <VisitStatusBadge status={visit.status} />
                        </div>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5 text-slate-400" />
                            {visit.property_address}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5 text-slate-400" />
                            {formatDateTime(visit.visit_date)}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 pt-0.5 text-xs">
                          <User className="h-3.5 w-3.5 text-slate-400" />
                          <span className="text-slate-500">Buyer:</span>
                          <Link
                            to={`/buyers/${visit.buyer_id}`}
                            className="font-semibold text-indigo-600 hover:text-indigo-700"
                          >
                            {buyer ? buyer.name : visit.buyer_id}
                          </Link>
                        </div>

                        {visit.notes && (
                          <p className="pt-1 text-xs text-slate-500">
                            {visit.notes}
                          </p>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        {isUpdating && (
                          <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
                        )}
                        <select
                          value={visit.status}
                          disabled={isUpdating}
                          onChange={(e) =>
                            handleStatusChange(visit, e.target.value)
                          }
                          aria-label={`Update status for ${visit.property_title}`}
                          className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:bg-white focus:outline-none disabled:opacity-60"
                        >
                          {VISIT_STATUSES.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                        <Link
                          to={`/visits/${visit.id}`}
                          className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-indigo-600 hover:bg-indigo-50"
                        >
                          Details
                        </Link>
                      </div>
                    </div>

                    {visit.feedback && (
                      <div className="mt-4 border-t border-slate-100 pt-4">
                        <FeedbackDisplay feedback={visit.feedback} />
                      </div>
                    )}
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

