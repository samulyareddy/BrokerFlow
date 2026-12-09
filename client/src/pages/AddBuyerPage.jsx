import { useState } from "react";
import { ArrowLeft } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import AlertBanner from "../components/AlertBanner";
import BuyerForm from "../components/BuyerForm";
import { getApiErrorMessage } from "../services/api";
import { createBuyer } from "../services/buyerService";

export default function AddBuyerPage() {
  const navigate = useNavigate();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function handleCreate(payload) {
    setIsSubmitting(true);
    setError("");
    try {
      const created = await createBuyer(payload);
      navigate(`/buyers/${created.id}`, {
        state: { successMessage: `Buyer "${created.name}" created successfully.` },
      });
    } catch (err) {
      setError(getApiErrorMessage(err, "Failed to create buyer."));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/buyers"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Buyers</span>
        </Link>
        <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
          Add New Buyer
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Capture a new buyer profile and save it to your MongoDB pipeline.
        </p>
      </div>

      <AlertBanner type="error" message={error} onDismiss={() => setError("")} />

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <BuyerForm
          onSubmit={handleCreate}
          onCancel={() => navigate("/buyers")}
          submitLabel="Create Buyer"
          isSubmitting={isSubmitting}
        />
      </div>
    </div>
  );
}

