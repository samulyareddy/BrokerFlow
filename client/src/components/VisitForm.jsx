import { useEffect, useState } from "react";
import { CalendarPlus, Loader2 } from "lucide-react";
import { VISIT_STATUSES } from "../services/visitService";

function validateVisit(values) {
  const errors = {};

  if (!values.buyer_id) {
    errors.buyer_id = "Please select a buyer.";
  }

  if (!values.property_title.trim()) {
    errors.property_title = "Property title is required.";
  }

  if (!values.property_address.trim()) {
    errors.property_address = "Property address is required.";
  }

  if (!values.visit_date) {
    errors.visit_date = "Visit date and time are required.";
  } else {
    const parsedDate = new Date(values.visit_date);
    if (Number.isNaN(parsedDate.getTime())) {
      errors.visit_date = "Enter a valid date and time.";
    } else if (!values.is_historical && parsedDate < new Date()) {
      errors.visit_date =
        "Past dates are not allowed unless recording a historical visit.";
    }
  }

  return errors;
}

export default function VisitForm({
  buyers = [],
  lockedBuyerId = null,
  onSubmit,
  onCancel,
  isSubmitting = false,
}) {
  const [values, setValues] = useState({
    buyer_id: lockedBuyerId || "",
    property_title: "",
    property_address: "",
    visit_date: "",
    status: "scheduled",
    is_historical: false,
    notes: "",
  });
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (lockedBuyerId) {
      setValues((prev) => ({ ...prev, buyer_id: lockedBuyerId }));
    }
  }, [lockedBuyerId]);

  function handleChange(event) {
    const { name, value, type, checked } = event.target;
    const nextValue = type === "checkbox" ? checked : value;

    setValues((prev) => {
      const updated = { ...prev, [name]: nextValue };
      if (name === "is_historical" && checked && prev.status === "scheduled") {
        updated.status = "completed";
      }
      return updated;
    });

    if (errors[name] || (name === "is_historical" && errors.visit_date)) {
      setErrors((prev) => ({
        ...prev,
        [name]: undefined,
        ...(name === "is_historical" ? { visit_date: undefined } : {}),
      }));
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const validationErrors = validateVisit(values);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    const payload = {
      buyer_id: values.buyer_id,
      property_title: values.property_title.trim(),
      property_address: values.property_address.trim(),
      visit_date: new Date(values.visit_date).toISOString(),
      status: values.status,
      notes: values.notes.trim() || null,
    };

    const succeeded = await onSubmit(payload);
    if (succeeded) {
      setValues({
        buyer_id: lockedBuyerId || "",
        property_title: "",
        property_address: "",
        visit_date: "",
        status: "scheduled",
        is_historical: false,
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
            htmlFor="visit-buyer"
            className="block text-sm font-medium text-slate-700"
          >
            Buyer <span className="text-rose-500">*</span>
          </label>
          <select
            id="visit-buyer"
            name="buyer_id"
            value={values.buyer_id}
            onChange={handleChange}
            className={inputClass(errors.buyer_id)}
          >
            <option value="">Select an existing buyer...</option>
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
          htmlFor="visit-property-title"
          className="block text-sm font-medium text-slate-700"
        >
          Property Title <span className="text-rose-500">*</span>
        </label>
        <input
          id="visit-property-title"
          name="property_title"
          type="text"
          value={values.property_title}
          onChange={handleChange}
          placeholder="e.g. Skyline Residency 402"
          className={inputClass(errors.property_title)}
        />
        {errors.property_title && (
          <p className="mt-1 text-xs text-rose-600">{errors.property_title}</p>
        )}
      </div>

      <div>
        <label
          htmlFor="visit-property-address"
          className="block text-sm font-medium text-slate-700"
        >
          Property Address <span className="text-rose-500">*</span>
        </label>
        <input
          id="visit-property-address"
          name="property_address"
          type="text"
          value={values.property_address}
          onChange={handleChange}
          placeholder="e.g. 12 MG Road, Indiranagar, Bengaluru"
          className={inputClass(errors.property_address)}
        />
        {errors.property_address && (
          <p className="mt-1 text-xs text-rose-600">
            {errors.property_address}
          </p>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="visit-date"
            className="block text-sm font-medium text-slate-700"
          >
            Visit Date &amp; Time <span className="text-rose-500">*</span>
          </label>
          <input
            id="visit-date"
            name="visit_date"
            type="datetime-local"
            value={values.visit_date}
            onChange={handleChange}
            className={inputClass(errors.visit_date)}
          />
          {errors.visit_date && (
            <p className="mt-1 text-xs text-rose-600">{errors.visit_date}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="visit-status"
            className="block text-sm font-medium text-slate-700"
          >
            Visit Status
          </label>
          <select
            id="visit-status"
            name="status"
            value={values.status}
            onChange={handleChange}
            className={inputClass(false)}
          >
            {VISIT_STATUSES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
        <input
          type="checkbox"
          name="is_historical"
          checked={values.is_historical}
          onChange={handleChange}
          className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
        />
        <span>Record as historical visit (allows past dates)</span>
      </label>

      <div>
        <label
          htmlFor="visit-notes"
          className="block text-sm font-medium text-slate-700"
        >
          Notes
        </label>
        <textarea
          id="visit-notes"
          name="notes"
          rows={2}
          value={values.notes}
          onChange={handleChange}
          placeholder="Access instructions, gate code, key pickup..."
          className={inputClass(false)}
        />
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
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
            <CalendarPlus className="h-4 w-4" />
          )}
          <span>{isSubmitting ? "Scheduling..." : "Schedule Visit"}</span>
        </button>
      </div>
    </form>
  );
}

