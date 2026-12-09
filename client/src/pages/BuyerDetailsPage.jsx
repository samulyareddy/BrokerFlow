import { useEffect, useState } from "react";
import {
  ArrowLeft,
  BadgeIndianRupee,
  Bell,
  BellPlus,
  Building,
  Calendar,
  CalendarPlus,
  CheckCircle2,
  Clock,
  Loader2,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Trash2,
  XCircle,
} from "lucide-react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import AlertBanner from "../components/AlertBanner";
import BuyerForm from "../components/BuyerForm";
import BuyerTimeline from "../components/BuyerTimeline";
import FeedbackDisplay from "../components/FeedbackDisplay";
import FollowUpForm from "../components/FollowUpForm";
import FollowUpStatusBadge from "../components/FollowUpStatusBadge";
import StageBadge from "../components/StageBadge";
import VisitForm from "../components/VisitForm";
import VisitStatusBadge from "../components/VisitStatusBadge";
import { getApiErrorMessage } from "../services/api";
import {
  BUYER_STAGES,
  deleteBuyer,
  getBuyerById,
  getBuyerTimeline,
  updateBuyer,
  updateBuyerStage,
} from "../services/buyerService";
import {
  createFollowUp,
  getBuyerFollowUps,
  updateFollowUp,
} from "../services/followUpService";
import {
  VISIT_STATUSES,
  createVisit,
  getBuyerVisits,
  updateVisit,
} from "../services/visitService";

function formatCurrency(amount) {
  return new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: 0,
  }).format(Number(amount || 0));
}

function formatDate(isoString) {
  if (!isoString) return "—";
  return new Date(isoString).toLocaleString();
}

export default function BuyerDetailsPage() {
  const { buyerId } = useParams();
  const navigate = useNavigate();
  const locationState = useLocation().state;

  const [buyer, setBuyer] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState(
    locationState?.successMessage || ""
  );

  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isUpdatingStage, setIsUpdatingStage] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const [visits, setVisits] = useState([]);
  const [visitsLoading, setVisitsLoading] = useState(true);
  const [showVisitForm, setShowVisitForm] = useState(false);
  const [isSchedulingVisit, setIsSchedulingVisit] = useState(false);
  const [updatingVisitId, setUpdatingVisitId] = useState(null);

  const [followUps, setFollowUps] = useState([]);
  const [followUpsLoading, setFollowUpsLoading] = useState(true);
  const [showFollowUpForm, setShowFollowUpForm] = useState(false);
  const [isCreatingFollowUp, setIsCreatingFollowUp] = useState(false);
  const [updatingFollowUpId, setUpdatingFollowUpId] = useState(null);

  const [timeline, setTimeline] = useState([]);
  const [timelineLoading, setTimelineLoading] = useState(true);

  async function refreshTimeline() {
    try {
      const data = await getBuyerTimeline(buyerId);
      setTimeline(Array.isArray(data) ? data : []);
    } catch {
      // Keep existing timeline if refresh fails silently
    }
  }

  useEffect(() => {
    let active = true;
    setLoading(true);
    setVisitsLoading(true);
    setFollowUpsLoading(true);
    setTimelineLoading(true);

    Promise.all([
      getBuyerById(buyerId),
      getBuyerVisits(buyerId),
      getBuyerFollowUps(buyerId),
      getBuyerTimeline(buyerId),
    ])
      .then(([buyerData, visitsData, followUpsData, timelineData]) => {
        if (!active) return;
        setBuyer(buyerData);
        setVisits(Array.isArray(visitsData) ? visitsData : []);
        const sortedFollowUps = (
          Array.isArray(followUpsData) ? followUpsData : []
        ).sort((a, b) => new Date(a.due_date) - new Date(b.due_date));
        setFollowUps(sortedFollowUps);
        setTimeline(Array.isArray(timelineData) ? timelineData : []);
        setError("");
      })
      .catch((err) => {
        if (!active) return;
        setError(getApiErrorMessage(err, "Failed to load buyer details."));
      })
      .finally(() => {
        if (active) {
          setLoading(false);
          setVisitsLoading(false);
          setFollowUpsLoading(false);
          setTimelineLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [buyerId]);

  async function handleUpdate(payload) {
    setIsSaving(true);
    setError("");
    setSuccessMessage("");
    try {
      const updated = await updateBuyer(buyerId, payload);
      setBuyer(updated);
      setIsEditing(false);
      setSuccessMessage("Buyer details updated successfully.");
    } catch (err) {
      setError(getApiErrorMessage(err, "Failed to update buyer."));
    } finally {
      setIsSaving(false);
    }
  }

  async function handleStageChange(event) {
    const nextStage = event.target.value;
    if (!buyer || nextStage === buyer.status) return;
    setIsUpdatingStage(true);
    setError("");
    setSuccessMessage("");
    try {
      const updated = await updateBuyerStage(buyerId, nextStage);
      setBuyer(updated);
      setSuccessMessage(`Moved buyer to "${updated.status}".`);
      refreshTimeline();
    } catch (err) {
      setError(getApiErrorMessage(err, "Failed to update pipeline stage."));
    } finally {
      setIsUpdatingStage(false);
    }
  }

  async function handleScheduleVisit(payload) {
    setIsSchedulingVisit(true);
    setError("");
    setSuccessMessage("");
    try {
      const created = await createVisit(payload);
      setVisits((prev) =>
        [...prev, created].sort(
          (a, b) => new Date(a.visit_date) - new Date(b.visit_date)
        )
      );
      setShowVisitForm(false);
      setSuccessMessage(`Scheduled visit for "${created.property_title}".`);
      refreshTimeline();
      return true;
    } catch (err) {
      setError(getApiErrorMessage(err, "Failed to schedule property visit."));
      return false;
    } finally {
      setIsSchedulingVisit(false);
    }
  }

  async function handleVisitStatusChange(visit, nextStatus) {
    if (visit.status === nextStatus) return;
    setUpdatingVisitId(visit.id);
    setError("");
    setSuccessMessage("");
    try {
      const updated = await updateVisit(visit.id, { status: nextStatus });
      setVisits((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
      setSuccessMessage(
        `Updated visit "${updated.property_title}" to ${updated.status}.`
      );
      refreshTimeline();
    } catch (err) {
      setError(getApiErrorMessage(err, "Failed to update visit status."));
    } finally {
      setUpdatingVisitId(null);
    }
  }

  async function handleCreateFollowUp(payload) {
    setIsCreatingFollowUp(true);
    setError("");
    setSuccessMessage("");
    try {
      const created = await createFollowUp(payload);
      setFollowUps((prev) =>
        [...prev, created].sort(
          (a, b) => new Date(a.due_date) - new Date(b.due_date)
        )
      );
      setShowFollowUpForm(false);
      setSuccessMessage("Follow-up reminder created.");
      refreshTimeline();
      return true;
    } catch (err) {
      setError(getApiErrorMessage(err, "Failed to create follow-up reminder."));
      return false;
    } finally {
      setIsCreatingFollowUp(false);
    }
  }

  async function handleFollowUpStatusChange(followUp, nextStatus) {
    setUpdatingFollowUpId(followUp.id);
    setError("");
    setSuccessMessage("");
    try {
      const updated = await updateFollowUp(followUp.id, { status: nextStatus });
      setFollowUps((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
      setSuccessMessage(`Follow-up marked as ${updated.status}.`);
      refreshTimeline();
    } catch (err) {
      setError(getApiErrorMessage(err, "Failed to update follow-up status."));
    } finally {
      setUpdatingFollowUpId(null);
    }
  }

  async function handleDelete() {
    setIsDeleting(true);
    setError("");
    try {
      await deleteBuyer(buyerId);
      navigate("/buyers", {
        state: {
          successMessage: `Buyer "${buyer?.name || buyerId}" deleted.`,
        },
      });
    } catch (err) {
      setError(getApiErrorMessage(err, "Failed to delete buyer."));
      setIsDeleting(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[300px] items-center justify-center">
        <div className="flex items-center gap-2.5 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
          <span>Loading buyer profile...</span>
        </div>
      </div>
    );
  }

  if (!buyer) {
    return (
      <div className="space-y-4">
        <Link
          to="/buyers"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Buyers</span>
        </Link>
        <AlertBanner
          type="error"
          message={error || "Buyer could not be found."}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div>
          <Link
            to="/buyers"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Buyers</span>
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">
              {buyer.name}
            </h2>
            <StageBadge status={buyer.status} />
          </div>
          <p className="mt-1 text-xs text-slate-500">ID: {buyer.id}</p>
        </div>

        {!isEditing && (
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={buyer.status}
              onChange={handleStageChange}
              disabled={isUpdatingStage}
              aria-label="Change pipeline stage"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-xs focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:opacity-60"
            >
              {BUYER_STAGES.map((stage) => (
                <option key={stage.value} value={stage.value}>
                  {stage.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => {
                setIsEditing(true);
                setConfirmDelete(false);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-xs transition-colors hover:bg-slate-50"
            >
              <Pencil className="h-4 w-4" />
              <span>Edit</span>
            </button>

            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-sm font-medium text-rose-700 transition-colors hover:bg-rose-100"
              >
                <Trash2 className="h-4 w-4" />
                <span>Delete</span>
              </button>
            ) : (
              <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5">
                <span className="text-xs font-medium text-rose-800">
                  Confirm delete?
                </span>
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={isDeleting}
                  className="rounded bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
                >
                  {isDeleting ? "Deleting..." : "Yes, Delete"}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  disabled={isDeleting}
                  className="rounded px-2 py-1 text-xs font-medium text-slate-600 hover:bg-white"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      <AlertBanner
        type="success"
        message={successMessage}
        onDismiss={() => setSuccessMessage("")}
      />
      <AlertBanner type="error" message={error} onDismiss={() => setError("")} />

      {isEditing ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
          <h3 className="mb-5 text-base font-semibold text-slate-900">
            Edit Buyer Profile
          </h3>
          <BuyerForm
            initialData={buyer}
            onSubmit={handleUpdate}
            onCancel={() => setIsEditing(false)}
            submitLabel="Update Buyer"
            isSubmitting={isSaving}
          />
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-2">
            <h3 className="text-base font-semibold text-slate-900">
              Buyer Requirements & Contact
            </h3>

            <dl className="grid gap-5 sm:grid-cols-2">
              <div className="flex items-start gap-3">
                <Mail className="mt-0.5 h-4 w-4 text-slate-400" />
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wider text-slate-400">
                    Email
                  </dt>
                  <dd className="mt-0.5 text-sm font-medium text-slate-900">
                    {buyer.email}
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Phone className="mt-0.5 h-4 w-4 text-slate-400" />
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wider text-slate-400">
                    Phone
                  </dt>
                  <dd className="mt-0.5 text-sm font-medium text-slate-900">
                    {buyer.phone}
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <BadgeIndianRupee className="mt-0.5 h-4 w-4 text-slate-400" />
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wider text-slate-400">
                    Budget
                  </dt>
                  <dd className="mt-0.5 text-sm font-semibold text-slate-900">
                    {formatCurrency(buyer.budget)}
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Building className="mt-0.5 h-4 w-4 text-slate-400" />
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wider text-slate-400">
                    Property Type
                  </dt>
                  <dd className="mt-0.5 text-sm font-medium text-slate-900">
                    {buyer.property_type || "Not specified"}
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-3 sm:col-span-2">
                <MapPin className="mt-0.5 h-4 w-4 text-slate-400" />
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wider text-slate-400">
                    Preferred Locations
                  </dt>
                  <dd className="mt-1 flex flex-wrap gap-1.5">
                    {buyer.preferred_locations?.length ? (
                      buyer.preferred_locations.map((loc) => (
                        <span
                          key={loc}
                          className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700"
                        >
                          {loc}
                        </span>
                      ))
                    ) : (
                      <span className="text-sm text-slate-500">
                        No locations specified
                      </span>
                    )}
                  </dd>
                </div>
              </div>
            </dl>

            <div className="border-t border-slate-100 pt-5">
              <h4 className="text-xs font-medium uppercase tracking-wider text-slate-400">
                Next Action
              </h4>
              <p className="mt-2 text-sm font-medium text-slate-800">
                {buyer.next_action || "No next action scheduled."}
              </p>
            </div>

            <div className="border-t border-slate-100 pt-5">
              <h4 className="text-xs font-medium uppercase tracking-wider text-slate-400">
                Notes
              </h4>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
                {buyer.notes || "No additional notes recorded."}
              </p>
            </div>
          </div>

          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <h3 className="text-base font-semibold text-slate-900">
              Record Metadata
            </h3>
            <div className="space-y-3 text-sm">
              <div className="flex items-start gap-2.5">
                <Calendar className="mt-0.5 h-4 w-4 text-slate-400" />
                <div>
                  <p className="text-xs text-slate-400">Created At</p>
                  <p className="font-medium text-slate-700">
                    {formatDate(buyer.created_at)}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Calendar className="mt-0.5 h-4 w-4 text-slate-400" />
                <div>
                  <p className="text-xs text-slate-400">Last Updated</p>
                  <p className="font-medium text-slate-700">
                    {formatDate(buyer.updated_at)}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {!isEditing && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Property Visits
              </h3>
              <p className="text-xs text-slate-500">
                Upcoming and past property viewings for {buyer.name}.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowVisitForm((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-indigo-700"
            >
              <CalendarPlus className="h-4 w-4" />
              <span>{showVisitForm ? "Close Form" : "Schedule Visit"}</span>
            </button>
          </div>

          {showVisitForm && (
            <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50/70 p-5">
              <VisitForm
                lockedBuyerId={buyer.id}
                onSubmit={handleScheduleVisit}
                onCancel={() => setShowVisitForm(false)}
                isSubmitting={isSchedulingVisit}
              />
            </div>
          )}

          <div className="mt-5">
            {visitsLoading ? (
              <div className="flex items-center gap-2 py-6 text-sm text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
                <span>Loading visits...</span>
              </div>
            ) : visits.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 p-6 text-center text-sm text-slate-500">
                No property visits scheduled for this buyer yet.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {visits.map((visit) => {
                  const isUpdating = updatingVisitId === visit.id;
                  return (
                    <div key={visit.id} className="space-y-3 py-4">
                      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <Link
                              to={`/visits/${visit.id}`}
                              className="text-sm font-semibold text-slate-900 hover:text-indigo-600"
                            >
                              {visit.property_title}
                            </Link>
                            <VisitStatusBadge status={visit.status} />
                          </div>
                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3.5 w-3.5" />
                              {visit.property_address}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3.5 w-3.5" />
                              {formatDate(visit.visit_date)}
                            </span>
                          </div>
                          {visit.notes && (
                            <p className="text-xs text-slate-500">{visit.notes}</p>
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
                              handleVisitStatusChange(visit, e.target.value)
                            }
                            aria-label={`Update visit status for ${visit.property_title}`}
                            className="rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:bg-white focus:outline-none disabled:opacity-60"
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
                            Feedback
                          </Link>
                        </div>
                      </div>

                      {visit.feedback && (
                        <FeedbackDisplay feedback={visit.feedback} />
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {!isEditing && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Follow-up Reminders
              </h3>
              <p className="text-xs text-slate-500">
                Next pending follow-up and reminder history for {buyer.name}.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowFollowUpForm((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-indigo-700"
            >
              <BellPlus className="h-4 w-4" />
              <span>{showFollowUpForm ? "Close Form" : "Add Follow-up"}</span>
            </button>
          </div>

          {(() => {
            const nextPending = followUps.find((f) => f.status === "Pending");
            if (!nextPending) return null;
            const isUpdating = updatingFollowUpId === nextPending.id;
            return (
              <div className="mt-4 flex flex-col justify-between gap-3 rounded-xl border border-indigo-200 bg-indigo-50/70 p-4 sm:flex-row sm:items-center">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-indigo-700">
                      <Bell className="h-3.5 w-3.5" />
                      Next Pending Follow-up
                    </span>
                    <FollowUpStatusBadge followUp={nextPending} />
                  </div>
                  <p className="text-sm font-semibold text-slate-900">
                    {nextPending.purpose}
                  </p>
                  <p className="text-xs text-slate-600">
                    Due: {formatDate(nextPending.due_date)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    disabled={isUpdating}
                    onClick={() =>
                      handleFollowUpStatusChange(nextPending, "Completed")
                    }
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Complete</span>
                  </button>
                  <button
                    type="button"
                    disabled={isUpdating}
                    onClick={() =>
                      handleFollowUpStatusChange(nextPending, "Cancelled")
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    <span>Cancel</span>
                  </button>
                </div>
              </div>
            );
          })()}

          {showFollowUpForm && (
            <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50/70 p-5">
              <FollowUpForm
                lockedBuyerId={buyer.id}
                visits={visits}
                onSubmit={handleCreateFollowUp}
                onCancel={() => setShowFollowUpForm(false)}
                isSubmitting={isCreatingFollowUp}
              />
            </div>
          )}

          <div className="mt-5">
            {followUpsLoading ? (
              <div className="flex items-center gap-2 py-6 text-sm text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
                <span>Loading follow-ups...</span>
              </div>
            ) : followUps.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 p-6 text-center text-sm text-slate-500">
                No follow-up reminders recorded for this buyer yet.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {followUps.map((item) => {
                  const isUpdating = updatingFollowUpId === item.id;
                  return (
                    <div
                      key={item.id}
                      className="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-slate-900">
                            {item.purpose}
                          </span>
                          <FollowUpStatusBadge followUp={item} />
                        </div>
                        <p className="text-xs text-slate-500">
                          Due: {formatDate(item.due_date)}
                        </p>
                      </div>
                      {item.status === "Pending" && (
                        <div className="flex shrink-0 items-center gap-2">
                          <button
                            type="button"
                            disabled={isUpdating}
                            onClick={() =>
                              handleFollowUpStatusChange(item, "Completed")
                            }
                            className="rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-600/20 hover:bg-emerald-100 disabled:opacity-60"
                          >
                            Complete
                          </button>
                          <button
                            type="button"
                            disabled={isUpdating}
                            onClick={() =>
                              handleFollowUpStatusChange(item, "Cancelled")
                            }
                            className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 ring-1 ring-inset ring-slate-500/20 hover:bg-slate-200 disabled:opacity-60"
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {!isEditing && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="mb-5">
            <h3 className="text-base font-semibold text-slate-900">
              Activity Timeline
            </h3>
            <p className="text-xs text-slate-500">
              Chronological history of verified CRM events for {buyer.name}.
            </p>
          </div>
          <BuyerTimeline events={timeline} loading={timelineLoading} />
        </div>
      )}
    </div>
  );
}

