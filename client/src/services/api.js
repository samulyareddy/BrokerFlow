import axios from "axios";

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: {
    "Content-Type": "application/json",
  },
});

export function getApiErrorMessage(error, fallback = "Something went wrong.") {
  if (axios.isAxiosError(error)) {
    const detail = error.response?.data?.detail;
    if (typeof detail === "string" && detail.trim()) {
      return detail;
    }
    if (Array.isArray(detail) && detail.length > 0) {
      return detail
        .map((item) => {
          const field = Array.isArray(item.loc)
            ? item.loc[item.loc.length - 1]
            : null;
          return field ? `${field}: ${item.msg}` : item.msg;
        })
        .join(" • ");
    }
    if (!error.response) {
      return "Unable to reach the BrokerFlow API. Ensure the backend server is running.";
    }
  }
  return error?.message || fallback;
}

export async function fetchHealth() {
  const { data } = await apiClient.get("/health");
  return data;
}

export async function askBrokerAssistant(payload) {
  const { data } = await apiClient.post("/api/assistant/chat", payload);
  return data;
}

export async function getAssistantConversations(buyerId) {
  const { data } = await apiClient.get("/api/assistant/conversations", {
    params: { buyer_id: buyerId },
  });
  return data;
}

export async function saveAssistantConversation(payload) {
  const { data } = await apiClient.post("/api/assistant/conversations", payload);
  return data;
}

export async function updateAssistantConversation(conversationId, buyerId, payload) {
  const { data } = await apiClient.put(
    `/api/assistant/conversations/${conversationId}`,
    payload,
    { params: { buyer_id: buyerId } }
  );
  return data;
}
