import { useState } from "react";
import { Loader2, Save } from "lucide-react";
import { BUYER_STAGES } from "../services/buyerService";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^\+?[1-9]\d{6,14}$/;

function validateForm(values) {
  const errors = {};

  if (!values.name.trim()) {
    errors.name = "Full name is required.";
  }

  if (!values.email.trim()) {
    errors.email = "Email address is required.";
  } else if (!EMAIL_REGEX.test(values.email.trim())) {
    errors.email = "Enter a valid email address.";
  }

  const normalizedPhone = values.phone.trim().replace(/[\s\-().]+/g, "");
  if (!normalizedPhone) {
    errors.phone = "Phone number is required.";
  } else if (!PHONE_REGEX.test(normalizedPhone)) {
    errors.phone =
      "Phone must contain 7 to 15 digits (optional leading +).";
  }

  if (values.budget === "" || values.budget === null || values.budget === undefined) {
    errors.budget = "Budget is required.";
  } else {
    const parsedBudget = Number(values.budget);
    if (Number.isNaN(parsedBudget) || parsedBudget < 0) {
      errors.budget = "Budget must be a non-negative number.";
    }
  }

  return errors;
}

export default function BuyerForm({
  initialData = null,
  onSubmit,
  onCancel,
  submitLabel = "Save Buyer",
  isSubmitting = false,
}) {
  const [values, setValues] = useState({
    name: initialData?.name || "",
    email: initialData?.email || "",
    phone: initialData?.phone || "",
    budget:
      initialData?.budget !== undefined && initialData?.budget !== null
        ? String(initialData.budget)
        : "",
    preferred_locations: Array.isArray(initialData?.preferred_locations)
      ? initialData.preferred_locations.join(", ")
      : "",
    property_type: initialData?.property_type || "",
    status: initialData?.status || "New Lead",
    next_action: initialData?.next_action || "",
    notes: initialData?.notes || "",
  });

  const [errors, setErrors] = useState({});

  function handleChange(event) {
    const { name, value } = event.target;
    setValues((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: undefined }));
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const validationErrors = validateForm(values);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    const locations = values.preferred_locations
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);

    const payload = {
      name: values.name.trim(),
      email: values.email.trim(),
      phone: values.phone.trim(),
      budget: Number(values.budget),
      preferred_locations: locations,
      property_type: values.property_type.trim() || null,
      status: values.status,
      next_action: values.next_action.trim() || null,
      notes: values.notes.trim() || null,
    };

    await onSubmit(payload);
  }

  const inputClass = (hasError) =>
    `mt-1.5 block w-full rounded-lg border px-3.5 py-2.5 text-sm text-slate-900 shadow-sm transition-colors focus:outline-none focus:ring-2 ${
      hasError
        ? "border-rose-300 focus:border-rose-500 focus:ring-rose-500/20"
        : "border-slate-300 focus:border-indigo-500 focus:ring-indigo-500/20"
    }`;

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label
            htmlFor="buyer-name"
            className="block text-sm font-medium text-slate-700"
          >
            Full Name <span className="text-rose-500">*</span>
          </label>
          <input
            id="buyer-name"
            name="name"
            type="text"
            value={values.name}
            onChange={handleChange}
            placeholder="e.g. Aarav Sharma"
            className={inputClass(errors.name)}
          />
          {errors.name && (
            <p className="mt-1 text-xs text-rose-600">{errors.name}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="buyer-email"
            className="block text-sm font-medium text-slate-700"
          >
            Email Address <span className="text-rose-500">*</span>
          </label>
          <input
            id="buyer-email"
            name="email"
            type="email"
            value={values.email}
            onChange={handleChange}
            placeholder="e.g. aarav@example.com"
            className={inputClass(errors.email)}
          />
          {errors.email && (
            <p className="mt-1 text-xs text-rose-600">{errors.email}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="buyer-phone"
            className="block text-sm font-medium text-slate-700"
          >
            Phone Number <span className="text-rose-500">*</span>
          </label>
          <input
            id="buyer-phone"
            name="phone"
            type="tel"
            value={values.phone}
            onChange={handleChange}
            placeholder="e.g. +91 98765 43210"
            className={inputClass(errors.phone)}
          />
          {errors.phone && (
            <p className="mt-1 text-xs text-rose-600">{errors.phone}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="buyer-budget"
            className="block text-sm font-medium text-slate-700"
          >
            Budget <span className="text-rose-500">*</span>
          </label>
          <input
            id="buyer-budget"
            name="budget"
            type="number"
            min="0"
            step="any"
            value={values.budget}
            onChange={handleChange}
            placeholder="e.g. 8500000"
            className={inputClass(errors.budget)}
          />
          {errors.budget && (
            <p className="mt-1 text-xs text-rose-600">{errors.budget}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="buyer-locations"
            className="block text-sm font-medium text-slate-700"
          >
            Preferred Locations
          </label>
          <input
            id="buyer-locations"
            name="preferred_locations"
            type="text"
            value={values.preferred_locations}
            onChange={handleChange}
            placeholder="Comma-separated, e.g. Indiranagar, Whitefield"
            className={inputClass(false)}
          />
        </div>

        <div>
          <label
            htmlFor="buyer-property-type"
            className="block text-sm font-medium text-slate-700"
          >
            Property Type
          </label>
          <input
            id="buyer-property-type"
            name="property_type"
            type="text"
            value={values.property_type}
            onChange={handleChange}
            placeholder="e.g. 3BHK Apartment, Villa"
            className={inputClass(false)}
          />
        </div>

        <div>
          <label
            htmlFor="buyer-status"
            className="block text-sm font-medium text-slate-700"
          >
            Pipeline Stage
          </label>
          <select
            id="buyer-status"
            name="status"
            value={values.status}
            onChange={handleChange}
            className={inputClass(false)}
          >
            {BUYER_STAGES.map((stage) => (
              <option key={stage.value} value={stage.value}>
                {stage.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="buyer-next-action"
            className="block text-sm font-medium text-slate-700"
          >
            Next Action
          </label>
          <input
            id="buyer-next-action"
            name="next_action"
            type="text"
            value={values.next_action}
            onChange={handleChange}
            placeholder="e.g. Schedule site visit on Saturday"
            className={inputClass(false)}
          />
        </div>
      </div>

      <div>
        <label
          htmlFor="buyer-notes"
          className="block text-sm font-medium text-slate-700"
        >
          Notes
        </label>
        <textarea
          id="buyer-notes"
          name="notes"
          rows={3}
          value={values.notes}
          onChange={handleChange}
          placeholder="Key requirements, timeline, financing notes..."
          className={inputClass(false)}
        />
      </div>

      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-200 pt-5">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 shadow-sm transition-colors hover:bg-slate-50 disabled:opacity-50"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700 disabled:opacity-60"
        >
          {isSubmitting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          <span>{isSubmitting ? "Saving..." : submitLabel}</span>
        </button>
      </div>
    </form>
  );
}

