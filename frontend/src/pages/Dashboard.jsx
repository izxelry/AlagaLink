import { useEffect, useState } from "react";
import { API_BASE_URL } from "../api/config";
import {
  HeartPulse,
  LayoutDashboard,
  CalendarDays,
  UsersRound,
  CarFront,
  ClipboardList,
  Building2,
  Settings,
  Pill,
  LogOut,
  Clock
} from "lucide-react";

import Dependents from "./Dependents";
import HealthCenters from "./HealthCenters";
import FacilityDirectory from "./FacilityDirectory";
import HealthServices from "./HealthServices";
import AppointmentSchedules from "./AppointmentSchedules";
import HealthVisitFinder from "./HealthVisitFinder";
import MyAppointments from "./MyAppointments";
import PatientTransport from "./PatientTransport";
import TransportCoordination from "./TransportCoordination";
import PatientQueue from "./PatientQueue";
import MedicineRefills from "./MedicineRefills";
import StaffAppointments from "./StaffAppointments";
import { UserManagement, SystemSettings } from "./AdminTools";
import SmartAssistant from "./SmartAssistant";
import MedicalChatWidget from "../components/MedicalChatWidget";

import "./Dashboard.css";

const dashboardConfig = {
  resident: {
    title: "Resident Portal",
    description: "Manage your healthcare visits and services.",
    menu: [
      { label: "Facility Directory", icon: Building2 },
      { label: "Health Services", icon: HeartPulse },
      { label: "Find a Health Visit", icon: CalendarDays },
      { label: "Ask AlagaLink", icon: ClipboardList },
      { label: "My Appointments", icon: CalendarDays },
      { label: "My Dependents", icon: UsersRound },
      { label: "Patient Transport", icon: CarFront },
      { label: "Medicine Refills", icon: Pill },
      { label: "System Settings", icon: Settings }
    ]
  },

  staff: {
    title: "Health Center Staff Portal",
    description: "Manage health services and patient visits.",
    menu: [
      { label: "Facility Directory", icon: Building2 },
      { label: "Health Services", icon: HeartPulse },
      { label: "Appointment Schedules", icon: CalendarDays },
      { label: "Patient Appointments", icon: ClipboardList },
      { label: "Dependent Verification", icon: UsersRound },
      { label: "Patient Queue", icon: Clock },
      { label: "Medicine Refills", icon: Pill }
    ]
  },

  transport_coordinator: {
    title: "Transport Coordinator Portal",
    description: "Coordinate scheduled patient transportation.",
    menu: [
      { label: "Facility Directory", icon: Building2 },
      { label: "Transport Requests", icon: CarFront },
      { label: "Pickup Schedules", icon: CalendarDays },
      { label: "Reconfirmation Requests", icon: ClipboardList }
    ]
  },

  admin: {
    title: "Administrator Portal",
    description: "Manage AlagaLink system operations.",
    menu: [
      { label: "Facility Directory", icon: Building2 },
      { label: "User Management", icon: UsersRound },
      { label: "Health Services", icon: HeartPulse },
      { label: "Dependent Verification", icon: UsersRound },
      { label: "Appointment Schedules", icon: CalendarDays },
      { label: "System Settings", icon: Settings }
    ]
  }
};

function Dashboard({ session, onLogout }) {
  const [activePage, setActivePage] = useState("Dashboard");
  const [profile, setProfile] = useState(null);
  const [portalSettings, setPortalSettings] = useState(null);
  const [settingsError, setSettingsError] = useState("");
  const [error, setError] = useState("");

  const { token, user } = session;
  const role = user.role;
  const config = dashboardConfig[role];

  useEffect(() => {
    const controller = new AbortController();
    async function refreshSettings() {
      try {
        const response = await fetch(`${API_BASE_URL}/portal-tools/settings`, {
          headers: { Authorization: `Bearer ${token}` }, cache: "no-store", signal: controller.signal
        });
        if (!response.ok) throw new Error("Could not load portal settings. Please try again.");
        const settings = await response.json();
        if (!controller.signal.aborted) {
          setPortalSettings(settings);
          setSettingsError("");
          document.title = `${settings.site_name} | Connected Healthcare`;
          if (!localStorage.getItem("alagalink-theme")) document.documentElement.dataset.theme = settings.default_theme;
        }
      } catch (error) { if (!controller.signal.aborted) setSettingsError(error.message); }
    }
    refreshSettings();
    const timer = window.setInterval(refreshSettings, 5000);
    window.addEventListener("focus", refreshSettings);
    return () => { controller.abort(); clearInterval(timer); window.removeEventListener("focus", refreshSettings); };
  }, [token]);

  useEffect(() => {
    const controller = new AbortController();

    async function loadDashboard() {
      try {
        const response = await fetch(`${API_BASE_URL}/dashboard/${role}`, {
          headers: {
            Authorization: `Bearer ${token}`
          },
          signal: controller.signal
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Could not load your dashboard.");
        }

        if (!controller.signal.aborted) {
          setProfile(data.user);
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(err.message);
        }
      }
    }

    loadDashboard();

    return () => controller.abort();
  }, [token, role]);

  function renderModule() {
    switch (activePage) {
      case "Facility Directory":
        return role === "resident"
          ? <FacilityDirectory />
          : <HealthCenters session={session} />;

      case "Health Services":
        return <HealthServices session={session} />;

      case "Find a Health Visit":
        return <HealthVisitFinder session={session} />;

      case "My Appointments":
        return <MyAppointments session={session} />;

      case "Appointment Schedules":
        return <AppointmentSchedules session={session} />;

      case "My Dependents":
      case "Dependent Verification":
        return <Dependents session={session} />;

      case "Patient Transport":
        if (portalSettings?.allow_transport_requests === false) return <p role="status">Patient transport requests are currently disabled.</p>;
        return <PatientTransport session={session} />;

      case "Transport Requests":
      case "Pickup Schedules":
      case "Reconfirmation Requests":
        return <TransportCoordination session={session} page={activePage} />;

      case "Medicine Refills":
        return <MedicineRefills session={session} />;

      case "Patient Appointments":
        return <StaffAppointments session={session} />;

      case "Patient Queue":
        return <PatientQueue session={session} />;

      case "User Management":
        return <UserManagement session={session} />;

      case "System Settings":
        return role === "resident" ? <ResidentSettings /> : <SystemSettings session={session} />;

      case "Ask AlagaLink":
        return (
          <SmartAssistant
            session={session}
            onOpenBooking={() => setActivePage("Find a Health Visit")}
          />
        );

      default:
        return (
          <section className="module-content">
            <p>This page is unavailable.</p>
          </section>
        );
    }
  }

  if (role === "resident" && (!portalSettings || portalSettings.maintenance_mode)) {
    return <main className="dashboard-loading">
      <h1>{portalSettings?.maintenance_mode ? "Server is down or under construction" : "Loading portal status?"}</h1>
      {settingsError && <p role="alert">{settingsError}</p>}
      {portalSettings?.support_email && <p>Support email: {portalSettings.support_email}</p>}
      {portalSettings?.support_phone && <p>Support hotline: {portalSettings.support_phone}</p>}
      <button type="button" onClick={onLogout}>Logout</button>
    </main>;
  }

  if (error || !config) {
    return (
      <main className="dashboard-loading">
        <h2>Unable to access dashboard</h2>
        <p>{error || "Unknown account role."}</p>
        <button type="button" onClick={onLogout}>
          Return to Home
        </button>
      </main>
    );
  }

  if (!profile) {
    return (
      <main className="dashboard-loading">
        <p role="status">Loading your dashboard…</p>
      </main>
    );
  }

  return (
    <div className="dashboard-layout">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <HeartPulse size={32} />
          <h2>{portalSettings?.site_name || "AlagaLink"}</h2>
        </div>

        <p className="sidebar-role">{config.title}</p>
        {portalSettings && <p className="sidebar-role">{portalSettings.support_email}<br />{portalSettings.support_phone}</p>}

        <nav className="sidebar-menu" aria-label="Dashboard navigation">
          <button
            type="button"
            className={activePage === "Dashboard" ? "active" : ""}
            aria-current={activePage === "Dashboard" ? "page" : undefined}
            onClick={() => setActivePage("Dashboard")}
          >
            <LayoutDashboard size={20} />
            Dashboard
          </button>

          {config.menu.filter((item) => item.label !== "Patient Transport" || portalSettings?.allow_transport_requests !== false).map(({ label, icon: Icon }) => (
            <button
              type="button"
              key={label}
              className={activePage === label ? "active" : ""}
              aria-current={activePage === label ? "page" : undefined}
              onClick={() => setActivePage(label)}
            >
              <Icon size={20} />
              {label}
            </button>
          ))}
        </nav>

        <button type="button" className="logout-button" onClick={onLogout}>
          <LogOut size={20} />
          Logout
        </button>
      </aside>

      <main className="dashboard-main">
        <header className="dashboard-header">
          <div>
            <h2>{activePage}</h2>
            <p>{config.description}</p>
          </div>

          <div className="user-profile">
            <div className="user-avatar">
              {profile.full_name.charAt(0).toUpperCase()}
            </div>

            <div>
              <strong>{profile.full_name}</strong>
              <p>{profile.email}</p>
            </div>
          </div>
        </header>

        {activePage === "Dashboard" ? (
          <>
            <section className="welcome-banner">
              <h1>Welcome, {profile.full_name}!</h1>
              <p>{config.description}</p>
            </section>

            <div className="dashboard-grid">
              {config.menu.filter((item) => item.label !== "Patient Transport" || portalSettings?.allow_transport_requests !== false).map(({ label, icon: Icon }) => (
                <button
                  type="button"
                  className="dashboard-card"
                  key={label}
                  onClick={() => setActivePage(label)}
                >
                  <Icon size={30} />
                  <h3>{label}</h3>
                  <p>Open module</p>
                </button>
              ))}
            </div>
          </>
        ) : (
          renderModule()
        )}
      </main>

      <MedicalChatWidget session={session} />
    </div>
  );
}

export default Dashboard;
function ResidentSettings() {
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme || "light");
  function changeTheme(event) {
    const value = event.target.value;
    document.documentElement.dataset.theme = value;
    setTheme(value);
    try { localStorage.setItem("alagalink-theme", value); } catch { /* Theme still applies to this visit. */ }
  }
  return <section className="visit-panel"><h3>System Settings</h3><label htmlFor="resident-theme">Appearance</label><select id="resident-theme" value={theme} onChange={changeTheme}><option value="light">Light mode</option><option value="dark">Dark mode</option></select></section>;
}
