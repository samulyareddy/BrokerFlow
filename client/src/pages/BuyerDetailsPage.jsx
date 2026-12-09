import { useEffect, useState } from "react";
import {
  ArrowLeft,
  BadgeIndianRupee,
  Building,
  Calendar,
  Loader2,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Trash2,
} from "lucide-react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import AlertBanner from "../components/AlertBanner";
import BuyerForm from "../components/BuyerForm";
import StageBadge from "../components/StageBadge";
import { getApiErrorMessage } from "../services/api";
import {
  BUYER_STAGES,
  deleteBuyer,
  getBuyerById,
  updateBuyer,
  updateBuyerStage,
} from "../services/buyerService";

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

  useEffect(() => {
    let active = true;
    setLoading(true);
    getBuyerById(buyerId)
      .then((data) => {
        if (!active) return;
        setBuyer(data);
        setError("");
      })
      .catch((err) => {
        if (!active) return;
        setError(getApiErrorMessage(err, "Failed to load buyer details."));
      })
      .finally(() => {
        if (active) setLoading(false);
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
    } catch (err) {
      setError(getApiErrorMessage(err, "Failed to update pipeline stage."));
    } finally {
      setIsUpdatingStage(false);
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
    </div>
  );
}

