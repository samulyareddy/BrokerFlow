import { apiClient } from "./api";

export const BUYER_STAGES = [
  { value: "New Lead", label: "New Lead" },
  { value: "Contacted", label: "Contacted" },
  { value: "Visit Scheduled", label: "Visit Scheduled" },
  { value: "Visit Completed", label: "Visit Completed" },
  { value: "Negotiation", label: "Negotiation" },
  { value: "Closed", label: "Closed" },
  { value: "Lost", label: "Lost" },
];

export const STAGE_BADGE_STYLES = {
  "New Lead": "bg-sky-50 text-sky-700 ring-sky-600/20",
  Contacted: "bg-cyan-50 text-cyan-700 ring-cyan-600/20",
  "Visit Scheduled": "bg-violet-50 text-violet-700 ring-violet-600/20",
  "Visit Completed": "bg-teal-50 text-teal-700 ring-teal-600/20",
  Negotiation: "bg-amber-50 text-amber-700 ring-amber-600/20",
  Closed: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  Lost: "bg-rose-50 text-rose-700 ring-rose-600/20",
};

export const STAGE_COLUMN_ACCENTS = {
  "New Lead": "border-t-sky-500",
  Contacted: "border-t-cyan-500",
  "Visit Scheduled": "border-t-violet-500",
  "Visit Completed": "border-t-teal-500",
  Negotiation: "border-t-amber-500",
  Closed: "border-t-emerald-500",
  Lost: "border-t-rose-500",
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

export async function updateBuyerStage(buyerId, status) {
  const { data } = await apiClient.patch(`/api/buyers/${buyerId}/stage`, {
    status,
  });
  return data;
}

export async function deleteBuyer(buyerId) {
  const { data } = await apiClient.delete(`/api/buyers/${buyerId}`);
  return data;
}

export async function getBuyerTimeline(buyerId) {
  const { data } = await apiClient.get(`/api/buyers/${buyerId}/timeline`);
  return data;
}

export async function getDashboardAnalytics() {
  const { data } = await apiClient.get("/api/dashboard/analytics");
  return data;
}
