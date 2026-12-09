import { apiClient } from "./api";

export const BUYER_STAGES = [
  { value: "new", label: "New" },
  { value: "active", label: "Active" },
  { value: "negotiating", label: "Negotiating" },
  { value: "closed", label: "Closed" },
  { value: "inactive", label: "Inactive" },
];

export const STAGE_BADGE_STYLES = {
  new: "bg-sky-50 text-sky-700 ring-sky-600/20",
  active: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  negotiating: "bg-amber-50 text-amber-700 ring-amber-600/20",
  closed: "bg-indigo-50 text-indigo-700 ring-indigo-600/20",
  inactive: "bg-slate-100 text-slate-600 ring-slate-500/20",
};

export async function getBuyers({ search, location, stage } = {}) {
  const params = {};
  if (search?.trim()) params.search = search.trim();
  if (location?.trim()) params.location = location.trim();
  if (stage?.trim()) params.stage = stage.trim();

  const { data } = await apiClient.get("/api/buyers", { params });
  return data;
}

export async function getBuyerById(buyerId) {
  const { data } = await apiClient.get(`/api/buyers/${buyerId}`);
  return data;
}

export async function createBuyer(payload) {
  const { data } = await apiClient.post("/api/buyers", payload);
  return data;
}

export async function updateBuyer(buyerId, payload) {
  const { data } = await apiClient.put(`/api/buyers/${buyerId}`, payload);
  return data;
}

export async function deleteBuyer(buyerId) {
  const { data } = await apiClient.delete(`/api/buyers/${buyerId}`);
  return data;
}

