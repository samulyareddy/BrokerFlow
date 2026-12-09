import { useEffect, useMemo, useState } from "react";
import { BellPlus, Loader2 } from "lucide-react";
import { FOLLOW_UP_CHANNELS } from "../services/followUpService";

function validateFollowUp(values) {
  const errors = {};

  if (!values.buyer_id) {
    errors.buyer_id = "Please select a buyer.";
  }
  if (!values.due_date) {
    errors.due_date = "Due date and time are required.";
  } else if (Number.isNaN(new Date(values.due_date).getTime())) {
    errors.due_date = "Enter a valid due date and time.";
  }
  if (!values.purpose.trim()) {
    errors.purpose = "Purpose is required.";
  }

  return errors;
}

export default function FollowUpForm({
  buyers = [],
  visits = [],
  lockedBuyerId = null,
  onSubmit,
  onCancel,
  isSubmitting = false,
}) {
  const [values, setValues] = useState({
    buyer_id: lockedBuyerId || "",
    visit_id: "",
    due_date: "",
    purpose: "",
    channel: "call",
    notes: "",
  });
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (lockedBuyerId) {
      setValues((prev) => ({ ...prev, buyer_id: lockedBuyerId }));
    }
  }, [lockedBuyerId]);

  const buyerVisits = useMemo(() => {
    const activeBuyerId = lockedBuyerId || values.buyer_id;
    if (!activeBuyerId) return [];
    return visits.filter((visit) => visit.buyer_id === activeBuyerId);
  }, [visits, lockedBuyerId, values.buyer_id]);

  function handleChange(event) {
    const { name, value } = event.target;
    setValues((prev) => ({
      ...prev,
      [name]: value,
      ...(name === "buyer_id" ? { visit_id: "" } : {}),
    }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: undefined }));
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const validationErrors = validateFollowUp(values);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    const payload = {
      buyer_id: lockedBuyerId || values.buyer_id,
      visit_id: values.visit_id || null,
      due_date: new Date(values.due_date).toISOString(),
      purpose: values.purpose.trim(),
      status: "Pending",
      channel: values.channel,
      notes: values.notes.trim() || null,
    };

    const succeeded = await onSubmit(payload);
    if (succeeded) {
      setValues({
        buyer_id: lockedBuyerId || "",
        visit_id: "",
        due_date: "",
        purpose: "",
        channel: "call",
        notes: "",
      });
      setErrors({});
    }
  }

  const inputClass = (hasError) =>
    `mt-1.5 block w-full rounded-lg border px-3 py-2 text-sm text-slate-900 shadow-xs transition-colors focus:outline-none focus:ring-2 ${
      hasError
        ? "border-rose-300 focus:border-rose-500 focus:ring-rose-500/20"
        : "border-slate-300 focus:border-indigo-500 focus:ring-indigo-500/20"
    }`;

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {!lockedBuyerId && (
        <div>
          <label
            htmlFor="followup-buyer"
            className="block text-sm font-medium text-slate-700"
          >
            Buyer <span className="text-rose-500">*</span>
          </label>
          <select
            id="followup-buyer"
            name="buyer_id"
            value={values.buyer_id}
            onChange={handleChange}
            className={inputClass(errors.buyer_id)}
          >
            <option value="">Select a buyer...</option>
            {buyers.map((buyer) => (
              <option key={buyer.id} value={buyer.id}>
                {buyer.name} ({buyer.status})
              </option>
            ))}
          </select>
          {errors.buyer_id && (
            <p className="mt-1 text-xs text-rose-600">{errors.buyer_id}</p>
          )}
        </div>
      )}

      <div>
        <label
          htmlFor="followup-visit"
          className="block text-sm font-medium text-slate-700"
        >
          Related Property Visit (Optional)
        </label>
        <select
          id="followup-visit"
          name="visit_id"
          value={values.visit_id}
          onChange={handleChange}
          disabled={!lockedBuyerId && !values.buyer_id}
          className={inputClass(false)}
        >
          <option value="">No specific visit</option>
          {buyerVisits.map((visit) => (
            <option key={visit.id} value={visit.id}>
              {visit.property_title} —{" "}
              {new Date(visit.visit_date).toLocaleDateString()}
            </option>
          ))}
        </select>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="followup-due-date"
            className="block text-sm font-medium text-slate-700"
          >
            Due Date &amp; Time <span className="text-rose-500">*</span>
          </label>
          <input
            id="followup-due-date"
            name="due_date"
            type="datetime-local"
            value={values.due_date}
            onChange={handleChange}
            className={inputClass(errors.due_date)}
          />
          {errors.due_date && (
            <p className="mt-1 text-xs text-rose-600">{errors.due_date}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="followup-channel"
            className="block text-sm font-medium text-slate-700"
          >
            Channel
          </label>
          <select
            id="followup-channel"
            name="channel"
            value={values.channel}
            onChange={handleChange}
            className={inputClass(false)}
          >
            {FOLLOW_UP_CHANNELS.map((ch) => (
              <option key={ch.value} value={ch.value}>
                {ch.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label
          htmlFor="followup-purpose"
          className="block text-sm font-medium text-slate-700"
        >
          Purpose <span className="text-rose-500">*</span>
        </label>
        <input
          id="followup-purpose"
          name="purpose"
          type="text"
          value={values.purpose}
          onChange={handleChange}
          placeholder="e.g. Confirm offer terms and share revised brochure"
          className={inputClass(errors.purpose)}
        />
        {errors.purpose && (
          <p className="mt-1 text-xs text-rose-600">{errors.purpose}</p>
        )}
      </div>

      <div>
        <label
          htmlFor="followup-notes"
          className="block text-sm font-medium text-slate-700"
        >
          Notes
        </label>
        <textarea
          id="followup-notes"
          name="notes"
          rows={2}
          value={values.notes}
          onChange={handleChange}
          placeholder="Optional context or talking points..."
          className={inputClass(false)}
        />
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-indigo-700 disabled:opacity-60"
        >
          {isSubmitting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <BellPlus className="h-4 w-4" />
          )}
          <span>{isSubmitting ? "Saving..." : "Create Reminder"}</span>
        </button>
      </div>
    </form>
  );
}

