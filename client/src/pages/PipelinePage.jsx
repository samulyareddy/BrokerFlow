import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowRightCircle,
  BadgeIndianRupee,
  GripVertical,
  Loader2,
  MapPin,
  RefreshCw,
  UserPlus,
} from "lucide-react";
import { Link } from "react-router-dom";
import AlertBanner from "../components/AlertBanner";
import { getApiErrorMessage } from "../services/api";
import {
  BUYER_STAGES,
  STAGE_COLUMN_ACCENTS,
  getBuyers,
  updateBuyerStage,
} from "../services/buyerService";

function formatBudget(amount) {
  return new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: 0,
  }).format(Number(amount || 0));
}

export default function PipelinePage() {
  const [buyers, setBuyers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [updatingId, setUpdatingId] = useState(null);
  const [draggedBuyerId, setDraggedBuyerId] = useState(null);
  const [dragOverStage, setDragOverStage] = useState(null);

  const loadPipeline = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getBuyers();
      setBuyers(Array.isArray(data) ? data : []);
      setError("");
    } catch (err) {
      setError(getApiErrorMessage(err, "Failed to load sales pipeline."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPipeline();
  }, [loadPipeline]);

  const buyersByStage = useMemo(() => {
    const grouped = {};
    for (const stage of BUYER_STAGES) {
      grouped[stage.value] = [];
    }
    for (const buyer of buyers) {
      const targetStage = grouped[buyer.status] ? buyer.status : "New Lead";
      grouped[targetStage].push(buyer);
    }
    return grouped;
  }, [buyers]);

  async function handleMoveStage(buyer, nextStage) {
    if (!buyer || buyer.status === nextStage) return;

    const previousBuyers = buyers;
    setUpdatingId(buyer.id);
    setError("");
    setSuccessMessage("");

    setBuyers((prev) =>
      prev.map((item) =>
        item.id === buyer.id ? { ...item, status: nextStage } : item
      )
    );

    try {
      const updated = await updateBuyerStage(buyer.id, nextStage);
      setBuyers((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
      setSuccessMessage(`Moved "${updated.name}" to ${updated.status}.`);
    } catch (err) {
      setBuyers(previousBuyers);
      setError(getApiErrorMessage(err, "Failed to update buyer stage."));
    } finally {
      setUpdatingId(null);
    }
  }

  function handleDragStart(event, buyerId) {
    setDraggedBuyerId(buyerId);
    event.dataTransfer.setData("text/plain", buyerId);
    event.dataTransfer.effectAllowed = "move";
  }

  function handleDragOver(event, stageValue) {
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    if (dragOverStage !== stageValue) {
      setDragOverStage(stageValue);
    }
  }

  function handleDrop(event, stageValue) {
    event.preventDefault();
    const buyerId = event.dataTransfer.getData("text/plain") || draggedBuyerId;
    setDragOverStage(null);
    setDraggedBuyerId(null);

    if (!buyerId) return;
    const buyer = buyers.find((item) => item.id === buyerId);
    if (buyer && buyer.status !== stageValue) {
      handleMoveStage(buyer, stageValue);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            Sales Pipeline
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Drag and drop buyer cards or use the stage selector to progress
            deals across all seven stages.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={loadPipeline}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-xs transition-colors hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw
              className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
            />
            <span>Refresh</span>
          </button>

          <Link
            to="/buyers/new"
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700"
          >
            <UserPlus className="h-4 w-4" />
            <span>Add Buyer</span>
          </Link>
        </div>
      </div>

      <AlertBanner
        type="success"
        message={successMessage}
        onDismiss={() => setSuccessMessage("")}
      />
      <AlertBanner type="error" message={error} onDismiss={() => setError("")} />

      {loading ? (
        <div className="flex min-h-[340px] items-center justify-center rounded-2xl border border-slate-200 bg-white">
          <div className="flex items-center gap-2.5 text-sm text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
            <span>Loading pipeline board...</span>
          </div>
        </div>
      ) : (
        <div className="overflow-x-auto pb-4">
          <div className="grid min-w-[1400px] grid-cols-7 gap-4">
            {BUYER_STAGES.map((stage) => {
              const columnBuyers = buyersByStage[stage.value] || [];
              const accentClass =
                STAGE_COLUMN_ACCENTS[stage.value] || "border-t-slate-400";
              const isDropTarget = dragOverStage === stage.value;

              return (
                <div
                  key={stage.value}
                  onDragOver={(e) => handleDragOver(e, stage.value)}
                  onDragLeave={() => setDragOverStage(null)}
                  onDrop={(e) => handleDrop(e, stage.value)}
                  className={`flex min-h-[480px] flex-col rounded-2xl border border-t-4 bg-slate-100/70 transition-colors ${accentClass} ${
                    isDropTarget
                      ? "border-indigo-400 bg-indigo-50/60 ring-2 ring-indigo-500/20"
                      : "border-slate-200"
                  }`}
                >
                  <div className="flex items-center justify-between border-b border-slate-200/80 bg-white/80 px-3.5 py-3 rounded-t-xl">
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-800">
                      {stage.label}
                    </h3>
                    <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-slate-200/80 px-1.5 text-xs font-semibold text-slate-700">
                      {columnBuyers.length}
                    </span>
                  </div>

                  <div className="flex-1 space-y-3 p-2.5">
                    {columnBuyers.length === 0 ? (
                      <div className="flex h-28 items-center justify-center rounded-xl border border-dashed border-slate-300/80 p-3 text-center text-xs text-slate-600">
                        Drop buyer here
                      </div>
                    ) : (
                      columnBuyers.map((buyer) => {
                        const isUpdating = updatingId === buyer.id;
                        const isDragging = draggedBuyerId === buyer.id;

                        return (
                          <div
                            key={buyer.id}
                            draggable={!isUpdating}
                            onDragStart={(e) => handleDragStart(e, buyer.id)}
                            onDragEnd={() => {
                              setDraggedBuyerId(null);
                              setDragOverStage(null);
                            }}
                            className={`group rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs transition-all hover:border-indigo-200 hover:shadow-sm ${
                              isDragging ? "opacity-50" : "opacity-100"
                            } ${isUpdating ? "ring-2 ring-indigo-500/30" : ""}`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <Link
                                to={`/buyers/${buyer.id}`}
                                className="text-sm font-semibold text-slate-900 hover:text-indigo-600"
                              >
                                {buyer.name}
                              </Link>
                              <span
                                className="cursor-grab text-slate-300 group-hover:text-slate-500 active:cursor-grabbing"
                                title="Drag to move stage"
                              >
                                {isUpdating ? (
                                  <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
                                ) : (
                                  <GripVertical className="h-4 w-4" />
                                )}
                              </span>
                            </div>

                            <div className="mt-2.5 space-y-1.5 text-xs text-slate-600">
                              <div className="flex items-center gap-1.5 font-medium text-slate-800">
                                <BadgeIndianRupee className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                                <span>{formatBudget(buyer.budget)}</span>
                              </div>

                              <div className="flex items-start gap-1.5">
                                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                                <span className="line-clamp-2">
                                  {buyer.preferred_locations?.length
                                    ? buyer.preferred_locations.join(", ")
                                    : "Any location"}
                                </span>
                              </div>

                              {buyer.next_action && (
                                <div className="flex items-start gap-1.5 rounded-lg bg-indigo-50/70 px-2 py-1.5 text-[11px] font-medium text-indigo-800">
                                  <ArrowRightCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-600" />
                                  <span className="line-clamp-2">
                                    {buyer.next_action}
                                  </span>
                                </div>
                              )}
                            </div>

                            <div className="mt-3 border-t border-slate-100 pt-2.5">
                              <select
                                value={buyer.status}
                                disabled={isUpdating}
                                onChange={(e) =>
                                  handleMoveStage(buyer, e.target.value)
                                }
                                aria-label={`Move ${buyer.name} to stage`}
                                className="block w-full rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:bg-white focus:outline-none disabled:opacity-60"
                              >
                                {BUYER_STAGES.map((opt) => (
                                  <option key={opt.value} value={opt.value}>
                                    {opt.label}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

