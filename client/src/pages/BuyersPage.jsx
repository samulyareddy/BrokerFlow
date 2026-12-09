import { useCallback, useEffect, useState } from "react";
import {
  Loader2,
  MapPin,
  Search,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import AlertBanner from "../components/AlertBanner";
import StageBadge from "../components/StageBadge";
import { getApiErrorMessage } from "../services/api";
import { BUYER_STAGES, getBuyers } from "../services/buyerService";

function formatBudget(amount) {
  return new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: 0,
  }).format(Number(amount || 0));
}

export default function BuyersPage() {
  const locationState = useLocation().state;
  const [buyers, setBuyers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState(
    locationState?.successMessage || ""
  );

  const [search, setSearch] = useState("");
  const [locationFilter, setLocationFilter] = useState("");
  const [stageFilter, setStageFilter] = useState("");

  const loadBuyers = useCallback(async (filters) => {
    setLoading(true);
    try {
      const data = await getBuyers(filters);
      setBuyers(Array.isArray(data) ? data : []);
      setError("");
    } catch (err) {
      setError(getApiErrorMessage(err, "Failed to load buyers."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadBuyers({
        search,
        location: locationFilter,
        stage: stageFilter,
      });
    }, 200);
    return () => clearTimeout(timer);
  }, [search, locationFilter, stageFilter, loadBuyers]);

  const hasActiveFilters = Boolean(
    search.trim() || locationFilter.trim() || stageFilter
  );

  function clearFilters() {
    setSearch("");
    setLocationFilter("");
    setStageFilter("");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            Buyers Directory
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Search, filter, and manage all buyer profiles stored in MongoDB.
          </p>
        </div>

        <Link
          to="/buyers/new"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700"
        >
          <UserPlus className="h-4 w-4" />
          <span>Add Buyer</span>
        </Link>
      </div>

      <AlertBanner
        type="success"
        message={successMessage}
        onDismiss={() => setSuccessMessage("")}
      />
      <AlertBanner type="error" message={error} onDismiss={() => setError("")} />

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by buyer name..."
              aria-label="Search by buyer name"
              className="block w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div className="relative">
            <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value)}
              placeholder="Filter by location..."
              aria-label="Filter by preferred location"
              className="block w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div>
            <select
              value={stageFilter}
              onChange={(e) => setStageFilter(e.target.value)}
              aria-label="Filter by pipeline stage"
              className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="">All Pipeline Stages</option>
              {BUYER_STAGES.map((stage) => (
                <option key={stage.value} value={stage.value}>
                  {stage.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-between gap-2 lg:justify-end">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <X className="h-3.5 w-3.5" />
                <span>Clear Filters</span>
              </button>
            )}
            <span className="text-xs font-medium text-slate-500">
              {loading
                ? "Refreshing..."
                : `${buyers.length} ${buyers.length === 1 ? "buyer" : "buyers"}`}
            </span>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex min-h-[240px] items-center justify-center rounded-2xl border border-slate-200 bg-white">
          <div className="flex items-center gap-2.5 text-sm text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
            <span>Loading buyers...</span>
          </div>
        </div>
      ) : buyers.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <Users className="mx-auto h-10 w-10 text-slate-400" />
          <h3 className="mt-3 text-base font-semibold text-slate-900">
            {hasActiveFilters ? "No matching buyers found" : "No buyers yet"}
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            {hasActiveFilters
              ? "Try adjusting your name, location, or stage filters."
              : "Create your first buyer profile to start tracking your pipeline."}
          </p>
          <div className="mt-5 flex justify-center gap-3">
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={clearFilters}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Reset Filters
              </button>
            ) : (
              <Link
                to="/buyers/new"
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                <UserPlus className="h-4 w-4" />
                <span>Add First Buyer</span>
              </Link>
            )}
          </div>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="hidden overflow-x-auto md:block">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-6 py-3.5">Buyer</th>
                  <th className="px-6 py-3.5">Contact</th>
                  <th className="px-6 py-3.5">Budget</th>
                  <th className="px-6 py-3.5">Preferred Locations</th>
                  <th className="px-6 py-3.5">Stage</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {buyers.map((buyer) => (
                  <tr
                    key={buyer.id}
                    className="transition-colors hover:bg-slate-50/80"
                  >
                    <td className="px-6 py-4">
                      <Link
                        to={`/buyers/${buyer.id}`}
                        className="font-semibold text-slate-900 hover:text-indigo-600"
                      >
                        {buyer.name}
                      </Link>
                      {buyer.property_type && (
                        <p className="text-xs text-slate-500">
                          {buyer.property_type}
                        </p>
                      )}
                    </td>
                    <td className="px-6 py-4 text-slate-600">
                      <p>{buyer.email}</p>
                      <p className="text-xs text-slate-500">{buyer.phone}</p>
                    </td>
                    <td className="px-6 py-4 font-medium text-slate-900">
                      {formatBudget(buyer.budget)}
                    </td>
                    <td className="px-6 py-4 text-slate-600">
                      {buyer.preferred_locations?.length
                        ? buyer.preferred_locations.join(", ")
                        : "—"}
                    </td>
                    <td className="px-6 py-4">
                      <StageBadge status={buyer.status} />
                    </td>
                    <td className="px-6 py-4 text-right">
                      <Link
                        to={`/buyers/${buyer.id}`}
                        className="text-sm font-medium text-indigo-600 hover:text-indigo-700"
                      >
                        View
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="divide-y divide-slate-100 md:hidden">
            {buyers.map((buyer) => (
              <Link
                key={buyer.id}
                to={`/buyers/${buyer.id}`}
                className="block p-4 transition-colors hover:bg-slate-50"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-slate-900">{buyer.name}</p>
                    <p className="text-xs text-slate-500">{buyer.email}</p>
                  </div>
                  <StageBadge status={buyer.status} />
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                  <span>Budget: {formatBudget(buyer.budget)}</span>
                  <span>
                    {buyer.preferred_locations?.length
                      ? buyer.preferred_locations.join(", ")
                      : "Any location"}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

