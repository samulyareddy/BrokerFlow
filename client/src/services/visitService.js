import { apiClient } from "./api";

export const VISIT_STATUSES = [
  { value: "scheduled", label: "Scheduled" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
  { value: "no_show", label: "No Show" },
];

export const VISIT_STATUS_BADGE_STYLES = {
  scheduled: "bg-indigo-50 text-indigo-700 ring-indigo-600/20",
  completed: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  cancelled: "bg-slate-100 text-slate-600 ring-slate-500/20",
  no_show: "bg-rose-50 text-rose-700 ring-rose-600/20",
};

export async function getVisits({ buyer_id, status } = {}) {
  const params = {};
  if (buyer_id?.trim()) params.buyer_id = buyer_id.trim();
  if (status?.trim()) params.status = status.trim();

  const { data } = await apiClient.get("/api/visits", { params });
  return data;
}

export async function getVisitById(visitId) {
  const { data } = await apiClient.get(`/api/visits/${visitId}`);
  return data;
}

export async function getBuyerVisits(buyerId) {
  const { data } = await apiClient.get(`/api/buyers/${buyerId}/visits`);
  return data;
}

export async function createVisit(payload) {
  const { data } = await apiClient.post("/api/visits", payload);
  return data;
}

export async function updateVisit(visitId, payload) {
  const { data } = await apiClient.patch(`/api/visits/${visitId}`, payload);
  return data;
}

export async function getVisitFeedback(visitId) {
  const { data } = await apiClient.get(`/api/visits/${visitId}/feedback`);
  return data;
}

export async function submitVisitFeedback(visitId, payload) {
  const { data } = await apiClient.post(
    `/api/visits/${visitId}/feedback`,
    payload
  );
  return data;
}

