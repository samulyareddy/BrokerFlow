import { apiClient } from "./api";

export const FOLLOW_UP_STATUSES = ["Pending", "Completed", "Cancelled"];

export const FOLLOW_UP_CHANNELS = [
  { value: "call", label: "Phone Call" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "email", label: "Email" },
  { value: "meeting", label: "In-Person Meeting" },
];

export function isFollowUpOverdue(followUp) {
  if (!followUp || followUp.status !== "Pending") return false;
  return new Date(followUp.due_date) < new Date();
}

export async function getFollowUps({ buyer_id, visit_id, status } = {}) {
  const params = {};
  if (buyer_id?.trim()) params.buyer_id = buyer_id.trim();
  if (visit_id?.trim()) params.visit_id = visit_id.trim();
  if (status?.trim()) params.status = status.trim();

  const { data } = await apiClient.get("/api/follow-ups", { params });
  return data;
}

export async function getFollowUpById(followUpId) {
  const { data } = await apiClient.get(`/api/follow-ups/${followUpId}`);
  return data;
}

export async function getBuyerFollowUps(buyerId) {
  const { data } = await apiClient.get(`/api/buyers/${buyerId}/follow-ups`);
  return data;
}

export async function createFollowUp(payload) {
  const { data } = await apiClient.post("/api/follow-ups", payload);
  return data;
}

export async function updateFollowUp(followUpId, payload) {
  const { data } = await apiClient.patch(
    `/api/follow-ups/${followUpId}`,
    payload
  );
  return data;
}

