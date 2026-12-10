import {
  Bell,
  Bot,
  Building2,
  CalendarCheck,
  Kanban,
  LayoutDashboard,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { NavLink } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const NAV_ITEMS = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/assistant", label: "Broker Assistant", icon: Bot, end: true },
  { to: "/pipeline", label: "Pipeline", icon: Kanban, end: true },
  { to: "/visits", label: "Property Visits", icon: CalendarCheck, end: true },
  { to: "/follow-ups", label: "Follow-ups", icon: Bell, end: true },
  { to: "/buyers", label: "Buyers", icon: Users, end: true },
  { to: "/buyers/new", label: "Add Buyer", icon: UserPlus, end: true },
];

export default function Sidebar({ isOpen, onClose }) {
  const { user } = useAuth();

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/50 backdrop-blur-xs lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        aria-label="Sidebar"
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-slate-900 text-slate-100 transition-transform duration-200 lg:static lg:translate-x-0 ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-800 px-5">
          <NavLink
            to="/"
            onClick={onClose}
            className="flex items-center gap-2.5 text-white"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-sm">
              <Building2 className="h-5 w-5" />
            </span>
            <div>
              <span className="block text-base font-semibold tracking-tight">
                BrokerFlow
              </span>
              <span className="block text-[11px] text-slate-400">
                Real Estate CRM
              </span>
            </div>
          </NavLink>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-5" aria-label="Main navigation">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={onClose}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "text-slate-200 hover:bg-slate-800 hover:text-white"
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-slate-800 p-4">
          <div className="rounded-xl bg-slate-800/70 p-3.5">
            <p className="truncate text-xs font-medium text-slate-200">
              {user?.full_name || "Signed in"}
            </p>
            <p className="mt-1 truncate text-[11px] leading-relaxed text-slate-300">
              {user?.email}
            </p>
          </div>
        </div>
      </aside>
    </>
  );
}

