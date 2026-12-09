import { useEffect, useState } from "react";
import {
  CheckCircle2,
  AlertCircle,
  Loader2,
  Server,
  Layers,
  ShieldCheck,
} from "lucide-react";
import { fetchHealth } from "../services/api";

const HIGHLIGHTS = [
  {
    icon: Layers,
    title: "Modular Frontend",
    description:
      "React 19, Vite, Tailwind CSS, and React Router organized into clean layouts, pages, components, and services.",
  },
  {
    icon: Server,
    title: "Async FastAPI Backend",
    description:
      "Python 3.12+ with FastAPI, Pydantic v2, Uvicorn, and native asynchronous PyMongo (AsyncMongoClient).",
  },
  {
    icon: ShieldCheck,
    title: "Ready for Growth",
    description:
      "Structured separation of routes, schemas, models, and services ready for upcoming brokerage workflows.",
  },
];

export default function WelcomePage() {
  const [health, setHealth] = useState(null);
  const [status, setStatus] = useState("loading");

  useEffect(() => {
    let active = true;
    fetchHealth()
      .then((data) => {
        if (!active) return;
        setHealth(data);
        setStatus("connected");
      })
      .catch(() => {
        if (!active) return;
        setStatus("offline");
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
      <div className="mx-auto max-w-3xl text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3.5 py-1 text-xs font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-600/20">
          Workspace Initialized
        </span>

        <h1 className="mt-6 text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
          Welcome to <span className="text-indigo-600">BrokerFlow</span>
        </h1>

        <p className="mt-4 text-base leading-relaxed text-slate-600 sm:text-lg">
          A modern, full-stack foundation for brokerage operations. Built with a
          responsive React interface and an asynchronous FastAPI + MongoDB
          backend.
        </p>

        <div className="mt-8 inline-flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3 shadow-sm">
          {status === "loading" && (
            <>
              <Loader2 className="h-4 w-4 animate-spin text-slate-400" />
              <span className="text-sm text-slate-600">
                Checking backend API status...
              </span>
            </>
          )}
          {status === "connected" && (
            <>
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              <span className="text-sm font-medium text-slate-800">
                API Online &mdash; {health?.service} v{health?.version}
              </span>
            </>
          )}
          {status === "offline" && (
            <>
              <AlertCircle className="h-4 w-4 text-amber-500" />
              <span className="text-sm text-slate-600">
                Backend API unreachable (start Uvicorn on port 8000 to connect)
              </span>
            </>
          )}
        </div>
      </div>

      <div className="mt-16 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {HIGHLIGHTS.map(({ icon: Icon, title, description }) => (
          <div
            key={title}
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-shadow hover:shadow-md"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <Icon className="h-5 w-5" />
            </div>
            <h2 className="mt-4 text-base font-semibold text-slate-900">
              {title}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              {description}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

