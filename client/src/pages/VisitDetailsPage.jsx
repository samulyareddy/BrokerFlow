import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Clock,
  Loader2,
  MapPin,
  MessageSquare,
  User,
} from "lucide-react";
import { Link, useParams } from "react-router-dom";
import AlertBanner from "../components/AlertBanner";
import FeedbackDisplay from "../components/FeedbackDisplay";
import VisitFeedbackForm from "../components/VisitFeedbackForm";
import VisitStatusBadge from "../components/VisitStatusBadge";
import { getApiErrorMessage } from "../services/api";
import { getBuyerById } from "../services/buyerService";
import {
  VISIT_STATUSES,
  getVisitById,
  getVisitFeedback,
  submitVisitFeedback,
  updateVisit,
} from "../services/visitService";

function formatDateTime(isoString) {
  if (!isoString) return "—";
  return new Date(isoString).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export default function VisitDetailsPage() {
  const { visitId } = useParams();

  const [visit, setVisit] = useState(null);
  const [buyer, setBuyer] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [isSubmittingFeedback, setIsSubmittingFeedback] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);

    async function loadVisitDetails() {
      try {
        const visitData = await getVisitById(visitId);
        if (!active) return;
        setVisit(visitData);

        const [buyerData, feedbackData] = await Promise.all([
          getBuyerById(visitData.buyer_id).catch(() => null),
          getVisitFeedback(visitId).catch((err) => {
            if (err?.response?.status === 404) return null;
            throw err;
          }),
        ]);
        if (!active) return;
        setBuyer(buyerData);
        setFeedback(feedbackData);
        setError("");
      } catch (err) {
        if (!active) return;
        setError(getApiErrorMessage(err, "Failed to load visit details."));
      } finally {
        if (active) setLoading(false);
      }
    }

    loadVisitDetails();
    return () => {
      active = false;
    };
  }, [visitId]);

  async function handleStatusChange(event) {
    const nextStatus = event.target.value;
    if (!visit || nextStatus === visit.status) return;
    setIsUpdatingStatus(true);
    setError("");
    setSuccessMessage("");
    try {
      const updated = await updateVisit(visit.id, { status: nextStatus });
      setVisit(updated);
      setSuccessMessage(`Visit status updated to ${updated.status}.`);
    } catch (err) {
      setError(getApiErrorMessage(err, "Failed to update visit status."));
    } finally {
      setIsUpdatingStatus(false);
    }
  }

  async function handleFeedbackSubmit(targetVisitId, payload) {
    setIsSubmittingFeedback(true);
    setError("");
    setSuccessMessage("");
    try {
      const saved = await submitVisitFeedback(targetVisitId, payload);
      setFeedback(saved);
      setSuccessMessage("Visit feedback saved successfully.");
    } catch (err) {
      setError(getApiErrorMessage(err, "Failed to save visit feedback."));
    } finally {
      setIsSubmittingFeedback(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[300px] items-center justify-center">
        <div className="flex items-center gap-2.5 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
          <span>Loading visit details...</span>
        </div>
      </div>
    );
  }

  if (!visit) {
    return (
      <div className="space-y-4">
        <Link
          to="/visits"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Property Visits</span>
        </Link>
        <AlertBanner
          type="error"
          message={error || "Property visit could not be found."}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div>
          <Link
            to="/visits"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Property Visits</span>
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">
              {visit.property_title}
            </h2>
            <VisitStatusBadge status={visit.status} />
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isUpdatingStatus && (
            <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
          )}
          <select
            value={visit.status}
            disabled={isUpdatingStatus}
            onChange={handleStatusChange}
            aria-label="Update visit status"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-xs focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:opacity-60"
          >
            {VISIT_STATUSES.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <AlertBanner
        type="success"
        message={successMessage}
        onDismiss={() => setSuccessMessage("")}
      />
      <AlertBanner type="error" message={error} onDismiss={() => setError("")} />

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="flex items-start gap-2.5">
            <MapPin className="mt-0.5 h-4 w-4 text-slate-400" />
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                Property Address
              </p>
              <p className="mt-0.5 text-sm font-medium text-slate-900">
                {visit.property_address}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <Clock className="mt-0.5 h-4 w-4 text-slate-400" />
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                Scheduled Date &amp; Time
              </p>
              <p className="mt-0.5 text-sm font-medium text-slate-900">
                {formatDateTime(visit.visit_date)}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <User className="mt-0.5 h-4 w-4 text-slate-400" />
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                Buyer
              </p>
              <Link
                to={`/buyers/${visit.buyer_id}`}
                className="mt-0.5 block text-sm font-semibold text-indigo-600 hover:text-indigo-700"
              >
                {buyer ? buyer.name : visit.buyer_id}
              </Link>
            </div>
          </div>
        </div>

        {visit.notes && (
          <div className="mt-5 border-t border-slate-100 pt-4">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Visit Notes
            </p>
            <p className="mt-1 text-sm text-slate-700">{visit.notes}</p>
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="mb-4 flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-indigo-600" />
          <h3 className="text-base font-semibold text-slate-900">
            Saved Visit Feedback
          </h3>
        </div>

        {feedback ? (
          <FeedbackDisplay feedback={feedback} />
        ) : (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center text-sm text-slate-500">
            No feedback has been recorded for this visit yet. Use the form below
            to submit feedback.
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <h3 className="text-base font-semibold text-slate-900">
          {feedback ? "Update Visit Feedback" : "Submit Visit Feedback"}
        </h3>
        <p className="mt-1 text-xs text-slate-500">
          Record the buyer&apos;s feedback across Property, Location, and
          Budget.
        </p>
        <div className="mt-5">
          <VisitFeedbackForm
            lockedVisitId={visit.id}
            initialFeedback={feedback}
            onSubmit={handleFeedbackSubmit}
            isSubmitting={isSubmittingFeedback}
          />
        </div>
      </div>
    </div>
  );
}

