import { useEffect, useState } from "react";
import { Activity, LogOut, Menu, UserPlus } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { fetchHealth } from "../services/api";

function getPageTitle(pathname) {
  if (pathname === "/") return "Dashboard";
  if (pathname === "/assistant") return "Broker Assistant";
  if (pathname === "/pipeline") return "Sales Pipeline";
  if (pathname === "/visits") return "Property Visits";
  if (pathname.startsWith("/visits/")) return "Visit Details";
  if (pathname === "/follow-ups") return "Follow-up Reminders";
  if (pathname === "/buyers") return "Buyers";
  if (pathname === "/buyers/new") return "Add Buyer";
  if (pathname.startsWith("/buyers/")) return "Buyer Details";
  return "BrokerFlow";
}

export default function Navbar({ onMenuClick }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [health, setHealth] = useState(null);

  useEffect(() => {
    let active = true;
    fetchHealth()
      .then((data) => {
        if (active) setHealth(data);
      })
      .catch(() => {
        if (active) setHealth({ status: "offline", database: "offline" });
      });
    return () => {
      active = false;
    };
  }, []);

  const isHealthy = health?.status === "ok";
  const isOffline = !health || health.status === "offline";

  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 backdrop-blur-sm">
      <div className="flex h-16 items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onMenuClick}
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-offset-2 lg:hidden"
            aria-label="Open navigation menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <h1 className="text-base font-semibold tracking-tight text-slate-900 sm:text-lg">
            {getPageTitle(pathname)}
          </h1>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-600 sm:flex">
            <Activity
              className={`h-3.5 w-3.5 ${
                isHealthy
                  ? "text-emerald-600"
                  : isOffline
                  ? "text-rose-500"
                  : "text-amber-500"
              }`}
            />
            <span>
              {isHealthy
                ? "API & DB Online"
                : isOffline
                ? "API Offline"
                : `DB: ${health.database}`}
            </span>
          </div>

          <Link
            to="/buyers/new"
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700 sm:text-sm"
          >
            <UserPlus className="h-4 w-4" />
            <span className="hidden sm:inline">Add Buyer</span>
          </Link>

          <div className="flex items-center gap-2">
            <span className="hidden max-w-40 truncate text-sm font-medium text-slate-700 md:inline">
              {user?.full_name}
            </span>
            <button
              type="button"
              onClick={() => {
                logout();
                navigate("/login");
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:text-sm"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Log out</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
