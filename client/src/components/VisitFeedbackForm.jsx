import { useEffect, useState } from "react";
import { Loader2, MessageSquarePlus } from "lucide-react";

function validateFeedback(values, requireVisitSelection) {
  const errors = {};

  if (requireVisitSelection && !values.visit_id) {
    errors.visit_id = "Please select a property visit.";
  }
  if (!values.property_feedback.trim()) {
    errors.property_feedback = "Property feedback is required.";
  }
  if (!values.location_feedback.trim()) {
    errors.location_feedback = "Location feedback is required.";
  }
  if (!values.budget_feedback.trim()) {
    errors.budget_feedback = "Budget feedback is required.";
  }

  return errors;
}

export default function VisitFeedbackForm({
  visits = [],
  lockedVisitId = null,
  initialFeedback = null,
  onSelectVisit,
  onSubmit,
  isSubmitting = false,
}) {
  const [values, setValues] = useState({
    visit_id: lockedVisitId || "",
    property_feedback: initialFeedback?.property_feedback || "",
    location_feedback: initialFeedback?.location_feedback || "",
    budget_feedback: initialFeedback?.budget_feedback || "",
  });
  const [errors, setErrors] = useState({});

  useEffect(() => {
    setValues((prev) => ({
      ...prev,
      visit_id: lockedVisitId || prev.visit_id,
      property_feedback: initialFeedback?.property_feedback || "",
      location_feedback: initialFeedback?.location_feedback || "",
      budget_feedback: initialFeedback?.budget_feedback || "",
    }));
  }, [lockedVisitId, initialFeedback]);

  function handleChange(event) {
    const { name, value } = event.target;
    setValues((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: undefined }));
    }
    if (name === "visit_id" && onSelectVisit) {
      onSelectVisit(value);
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const validationErrors = validateFeedback(values, !lockedVisitId);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    const targetVisitId = lockedVisitId || values.visit_id;
    const payload = {
      property_feedback: values.property_feedback.trim(),
      location_feedback: values.location_feedback.trim(),
      budget_feedback: values.budget_feedback.trim(),
    };

    await onSubmit(targetVisitId, payload);
  }

  const inputClass = (hasError) =>
    `mt-1.5 block w-full rounded-lg border px-3 py-2 text-sm text-slate-900 shadow-xs transition-colors focus:outline-none focus:ring-2 ${
      hasError
        ? "border-rose-300 focus:border-rose-500 focus:ring-rose-500/20"
        : "border-slate-300 focus:border-indigo-500 focus:ring-indigo-500/20"
    }`;

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {!lockedVisitId && (
        <div>
          <label
            htmlFor="feedback-visit"
            className="block text-sm font-medium text-slate-700"
          >
            Property Visit <span className="text-rose-500">*</span>
          </label>
          <select
            id="feedback-visit"
            name="visit_id"
            value={values.visit_id}
            onChange={handleChange}
            className={inputClass(errors.visit_id)}
          >
            <option value="">Select a property visit...</option>
            {visits.map((visit) => (
              <option key={visit.id} value={visit.id}>
                {visit.property_title} —{" "}
                {new Date(visit.visit_date).toLocaleDateString()}
              </option>
            ))}
          </select>
          {errors.visit_id && (
            <p className="mt-1 text-xs text-rose-600">{errors.visit_id}</p>
          )}
        </div>
      )}

      <div>
        <label
          htmlFor="property-feedback"
          className="block text-sm font-medium text-slate-700"
        >
          Property Feedback <span className="text-rose-500">*</span>
        </label>
        <textarea
          id="property-feedback"
          name="property_feedback"
          rows={2}
          value={values.property_feedback}
          onChange={handleChange}
          placeholder="What the buyer liked or disliked about the property..."
          className={inputClass(errors.property_feedback)}
        />
        {errors.property_feedback && (
          <p className="mt-1 text-xs text-rose-600">
            {errors.property_feedback}
          </p>
        )}
      </div>

      <div>
        <label
          htmlFor="location-feedback"
          className="block text-sm font-medium text-slate-700"
        >
          Location Feedback <span className="text-rose-500">*</span>
        </label>
        <textarea
          id="location-feedback"
          name="location_feedback"
          rows={2}
          value={values.location_feedback}
          onChange={handleChange}
          placeholder="The buyer's opinion about the neighborhood, commute, and amenities..."
          className={inputClass(errors.location_feedback)}
        />
        {errors.location_feedback && (
          <p className="mt-1 text-xs text-rose-600">
            {errors.location_feedback}
          </p>
        )}
      </div>

      <div>
        <label
          htmlFor="budget-feedback"
          className="block text-sm font-medium text-slate-700"
        >
          Budget Feedback <span className="text-rose-500">*</span>
        </label>
        <textarea
          id="budget-feedback"
          name="budget_feedback"
          rows={2}
          value={values.budget_feedback}
          onChange={handleChange}
          placeholder="Whether the property matches the buyer's budget and negotiation expectations..."
          className={inputClass(errors.budget_feedback)}
        />
        {errors.budget_feedback && (
          <p className="mt-1 text-xs text-rose-600">{errors.budget_feedback}</p>
        )}
      </div>

      <div className="flex justify-end pt-1">
        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-indigo-700 disabled:opacity-60"
        >
          {isSubmitting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <MessageSquarePlus className="h-4 w-4" />
          )}
          <span>
            {isSubmitting
              ? "Saving Feedback..."
              : initialFeedback
              ? "Update Feedback"
              : "Submit Feedback"}
          </span>
        </button>
      </div>
    </form>
  );
}

