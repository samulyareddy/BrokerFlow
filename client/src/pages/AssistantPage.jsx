import { useEffect, useRef, useState } from "react";
import {
  Bot,
  Clock3,
  Loader2,
  MessageSquarePlus,
  Send,
  Sparkles,
} from "lucide-react";
import AlertBanner from "../components/AlertBanner";
import {
  askBrokerAssistant,
  getApiErrorMessage,
  getAssistantConversations,
  saveAssistantConversation,
  updateAssistantConversation,
} from "../services/api";
import { getBuyers } from "../services/buyerService";
import { getBuyerVisits } from "../services/visitService";

const actions = [
  ["requirements", "Summarize requirements"],
  ["feedback", "Summarize visit feedback"],
  ["follow_up_draft", "Draft a follow-up"],
  ["next_action", "Suggest next action"],
];

function formatDate(value) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ""
    : new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

export default function AssistantPage() {
  const [buyers, setBuyers] = useState([]);
  const [visits, setVisits] = useState([]);
  const [buyerId, setBuyerId] = useState("");
  const [visitId, setVisitId] = useState("");
  const [action, setAction] = useState("requirements");
  const [messages, setMessages] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [activeConversationId, setActiveConversationId] = useState(null);
  const [loadingBuyers, setLoadingBuyers] = useState(true);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [sending, setSending] = useState(false);
  const [savingChat, setSavingChat] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const bottomRef = useRef(null);

  useEffect(() => {
    let active = true;
    getBuyers()
      .then((rows) => {
        if (active) {
          setBuyers(Array.isArray(rows) ? rows : []);
          setBuyerId(rows[0]?.id || "");
        }
      })
      .catch((err) => {
        if (active) setError(getApiErrorMessage(err, "Unable to load buyers."));
      })
      .finally(() => {
        if (active) setLoadingBuyers(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    setVisits([]);
    setVisitId("");
    if (!buyerId) return () => { active = false; };
    getBuyerVisits(buyerId)
      .then((rows) => {
        if (active) setVisits(Array.isArray(rows) ? rows : []);
      })
      .catch((err) => {
        if (active) setError(getApiErrorMessage(err, "Unable to load visits."));
      });
    return () => {
      active = false;
    };
  }, [buyerId]);

  useEffect(() => {
    let active = true;
    setConversations([]);
    setActiveConversationId(null);
    if (!buyerId) {
      setLoadingHistory(false);
      return () => { active = false; };
    }
    setLoadingHistory(true);
    getAssistantConversations(buyerId)
      .then((rows) => {
        if (active) setConversations(Array.isArray(rows) ? rows : []);
      })
      .catch((err) => {
        if (active) setError(getApiErrorMessage(err, "Unable to load saved conversations."));
      })
      .finally(() => {
        if (active) setLoadingHistory(false);
      });
    return () => { active = false; };
  }, [buyerId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  function selectBuyer(nextBuyerId) {
    if (messages.length > 0) return;
    setBuyerId(nextBuyerId);
    setVisitId("");
    setActiveConversationId(null);
    setError("");
    setNotice("");
  }

  async function startNewChat() {
    if (sending || savingChat) return;
    setError("");
    setNotice("");

    if (messages.length > 0 && buyerId) {
      setSavingChat(true);
      try {
        const payload = { buyer_id: buyerId, visit_id: visitId || null, messages };
        const saved = activeConversationId
          ? await updateAssistantConversation(activeConversationId, buyerId, payload)
          : await saveAssistantConversation(payload);
        setConversations((current) => [
          saved,
          ...current.filter((item) => item.id !== saved.id),
        ]);
        setNotice("Chat saved to this buyer’s history.");
      } catch (err) {
        setError(getApiErrorMessage(err, "Could not save this chat. Your messages are still here."));
        return;
      } finally {
        setSavingChat(false);
      }
    }

    setMessages([]);
    setActiveConversationId(null);
    setVisitId("");
    setAction("requirements");
  }

  function openConversation(conversation) {
    setMessages(conversation.messages || []);
    setActiveConversationId(conversation.id);
    setVisitId(conversation.visit_id || "");
    setError("");
    setNotice("Saved conversation opened. New messages will be saved when you start another chat.");
  }

  async function submit(event) {
    event.preventDefault();
    if (!buyerId || sending) return;
    const buyer = buyers.find((item) => item.id === buyerId);
    const visit = visits.find((item) => item.id === visitId);
    const taskTitle = actions.find(([key]) => key === action)?.[1] || "Assistant request";
    const userMessage = {
      role: "user",
      content: `${taskTitle} · ${buyer?.name || "Buyer"}${visit ? ` · ${visit.property_title}` : ""}`,
    };
    setMessages((current) => [...current, userMessage]);
    setSending(true);
    setError("");
    setNotice("");
    try {
      const response = await askBrokerAssistant({ buyer_id: buyerId, visit_id: visitId || null, action });
      setMessages((current) => [...current, {
        role: "assistant",
        content: response.content,
        label: response.label,
      }]);
    } catch (err) {
      setError(getApiErrorMessage(err, "The assistant could not complete that request."));
    } finally {
      setSending(false);
    }
  }

  const noMessages = messages.length === 0;

  return (
    <div className="mx-auto flex min-h-[calc(100vh-9rem)] max-w-7xl flex-col gap-5">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <span className="rounded-xl bg-indigo-100 p-2.5 text-indigo-700"><Sparkles className="h-5 w-5" /></span>
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">Broker Assistant</h2>
            <p className="mt-0.5 text-sm text-slate-500">Grounded help based on existing buyer and activity records.</p>
          </div>
        </div>
        <button
          type="button"
          onClick={startNewChat}
          disabled={sending || savingChat}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {savingChat ? <Loader2 className="h-4 w-4 animate-spin" /> : <MessageSquarePlus className="h-4 w-4" />}
          {savingChat ? "Saving chat…" : "New Chat"}
        </button>
      </header>

      <AlertBanner type="error" message={error} onDismiss={() => setError("")} />
      {notice && <p role="status" aria-live="polite" className="text-sm font-medium text-emerald-700">{notice}</p>}

      <div className="grid min-h-0 flex-1 gap-5 lg:grid-cols-[260px_minmax(0,1fr)]">
        <aside className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs lg:max-h-[calc(100vh-13rem)] lg:overflow-y-auto">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900">Saved chats</h3>
            {loadingHistory && <Loader2 aria-label="Loading saved chats" className="h-4 w-4 animate-spin text-indigo-600" />}
          </div>
          {!buyerId ? (
            <p className="mt-3 text-xs leading-5 text-slate-500">Select a buyer to view their saved chats.</p>
          ) : conversations.length === 0 && !loadingHistory ? (
            <p className="mt-3 text-xs leading-5 text-slate-500">Your chats for this buyer will appear here when you start a new chat.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {conversations.map((conversation) => (
                <li key={conversation.id}>
                  <button
                    type="button"
                    onClick={() => openConversation(conversation)}
                    disabled={!noMessages || sending || savingChat}
                    aria-current={activeConversationId === conversation.id ? "page" : undefined}
                    className={`w-full rounded-xl border p-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${activeConversationId === conversation.id ? "border-indigo-300 bg-indigo-50" : "border-slate-200 hover:bg-slate-50"}`}
                  >
                    <span className="block line-clamp-2 text-xs font-semibold leading-5 text-slate-800">{conversation.title}</span>
                    <span className="mt-1 flex items-center gap-1 text-[11px] text-slate-500"><Clock3 className="h-3 w-3" />{formatDate(conversation.updated_at)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </aside>

        <section className="flex min-h-[480px] min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6" aria-live="polite" aria-label="Assistant conversation">
            {noMessages ? (
              <div className="flex h-full min-h-[300px] flex-col items-center justify-center text-center">
                <span className="rounded-2xl bg-indigo-50 p-4 text-indigo-600"><Bot className="h-8 w-8" /></span>
                <h3 className="mt-4 text-lg font-semibold text-slate-900">How can I help?</h3>
                <p className="mt-1 max-w-md text-sm text-slate-500">Choose a buyer and a task. The assistant only uses details already recorded in BrokerFlow.</p>
                <div className="mt-5 grid gap-2 sm:grid-cols-2">
                  {actions.map(([key, label]) => (
                    <button key={key} type="button" onClick={() => setAction(key)} className={`rounded-lg border px-3 py-2 text-xs font-medium ${action === key ? "border-indigo-300 bg-indigo-50 text-indigo-700" : "border-slate-200 text-slate-600 hover:bg-slate-50"}`}>{label}</button>
                  ))}
                </div>
              </div>
            ) : messages.map((message, index) => (
              <div key={`${index}-${message.role}`} className={`flex gap-3 ${message.role === "user" ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[90%] rounded-2xl px-4 py-3 sm:max-w-[78%] ${message.role === "user" ? "bg-indigo-600 text-white" : "bg-slate-50 text-slate-800 ring-1 ring-slate-200"}`}>
                  {message.role === "assistant" && <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-indigo-600"><Bot className="h-3.5 w-3.5" />{message.label || "Assistant"}</div>}
                  <p className="whitespace-pre-wrap text-sm leading-relaxed">{message.content}</p>
                </div>
              </div>
            ))}
            {sending && <div className="flex items-center gap-2 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin text-indigo-600" />Preparing a grounded response…</div>}
            <div ref={bottomRef} />
          </div>

          <form onSubmit={submit} className="border-t border-slate-200 bg-slate-50/70 p-4 sm:p-5">
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="text-xs font-medium text-slate-600">Buyer
                <select value={buyerId} onChange={(event) => selectBuyer(event.target.value)} disabled={loadingBuyers || !noMessages || sending || savingChat} className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none">
                  <option value="">{loadingBuyers ? "Loading buyers…" : buyers.length ? "Select buyer" : "No buyers available"}</option>
                  {buyers.map((buyer) => <option key={buyer.id} value={buyer.id}>{buyer.name}</option>)}
                </select>
              </label>
              <label className="text-xs font-medium text-slate-600">Visit (optional)
                <select value={visitId} onChange={(event) => setVisitId(event.target.value)} disabled={!buyerId || sending || savingChat} className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none">
                  <option value="">Most recent / all visits</option>
                  {visits.map((visit) => <option key={visit.id} value={visit.id}>{visit.property_title}</option>)}
                </select>
              </label>
              <label className="text-xs font-medium text-slate-600">Task
                <select value={action} onChange={(event) => setAction(event.target.value)} disabled={sending || savingChat} className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none">
                  {actions.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                </select>
              </label>
            </div>
            <div className="mt-3 flex justify-end">
              <button type="submit" disabled={!buyerId || sending || savingChat || loadingBuyers} className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50">
                <span>{sending ? "Working…" : "Ask assistant"}</span>
                {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
