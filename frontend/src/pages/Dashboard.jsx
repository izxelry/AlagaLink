import { useEffect, useState } from "react";
import { API_BASE_URL } from "../api/config";
import {
  HeartPulse,
  LayoutDashboard,
  CalendarDays,
  UsersRound,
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
      { label: "Medicine Refills", icon: Pill },
      { label: "System Settings", icon: Settings }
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

function Dashboard({ session, onLogout, onProfileUpdate }) {
  const [activePage, setActivePage] = useState("Dashboard");
  const [profile, setProfile] = useState(null);
  const [portalSettings, setPortalSettings] = useState(null);
  const [settingsError, setSettingsError] = useState("");
  const [error, setError] = useState("");

  const { token, user } = session;
  const role = user.role;
  const config = dashboardConfig[role];

  useEffect(() => {
    try {
      const preferences = JSON.parse(localStorage.getItem(`alagalink-preferences-${session.user.id}`) || "{}");
      document.documentElement.dataset.largeText = String(Boolean(preferences.largeText));
      document.documentElement.dataset.reducedMotion = String(Boolean(preferences.reducedMotion));
    } catch { /* Use default accessibility preferences when storage is unavailable. */ }
  }, [session.user.id]);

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
        return (
          <HealthVisitFinder
            session={session}
            onOpenAppointments={() => setActivePage("My Appointments")}
          />
        );

      case "My Appointments":
        return <MyAppointments session={session} />;

      case "Appointment Schedules":
        return <AppointmentSchedules session={session} />;

      case "My Dependents":
      case "Dependent Verification":
        return <Dependents session={session} />;


      case "Medicine Refills":
        return <MedicineRefills session={session} />;

      case "Patient Appointments":
        return <StaffAppointments session={session} />;

      case "Patient Queue":
        return <PatientQueue session={session} />;

      case "User Management":
        return <UserManagement session={session} />;

      case "System Settings":
        return role !== "admin" ? <AccountSettings session={session} onLogout={onLogout} onProfileUpdate={(user) => { setProfile(user); onProfileUpdate(user); }} /> : <SystemSettings session={session} />;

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

          {config.menu.map(({ label, icon: Icon }) => (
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
              {config.menu.map(({ label, icon: Icon }) => (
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
function AccountSettings({ session, onLogout, onProfileUpdate }) {
  const key = `alagalink-preferences-${session.user.id}`;
  const [name, setName] = useState(session.user.full_name);
  const [email, setEmail] = useState(session.user.email);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme || "light");
  const [largeText, setLargeText] = useState(() => document.documentElement.dataset.largeText === "true");
  const [reducedMotion, setReducedMotion] = useState(() => document.documentElement.dataset.reducedMotion === "true");
  const [message, setMessage] = useState("");
  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    setError("");
    try {
      const response = await fetch(`${API_BASE_URL}/auth/profile`, {
        method: "PATCH", headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.token}` },
        body: JSON.stringify({ full_name: name, email, current_password: password })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not save account.");
      onProfileUpdate(data.user);
      setName(data.user.full_name);
      setEmail(data.user.email);
      setPassword("");
    } catch (error) { setError(error.message); setBusy(false); return; }
    setBusy(false);
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.largeText = String(largeText);
    document.documentElement.dataset.reducedMotion = String(reducedMotion);
    try {
      localStorage.setItem("alagalink-theme", theme);
      localStorage.setItem(key, JSON.stringify({ largeText, reducedMotion }));
      setMessage("Preferences saved for this browser.");
    } catch { setMessage("Preferences applied. Browser storage is unavailable."); }
  }
  return <form className="settings-shell account-settings" onSubmit={save}>
    <section className="settings-card"><div className="account-section-heading"><h3>Account information</h3><span>{session.user.role === "staff" ? "Health center staff" : "Resident"}</span></div><div className="account-fields">
      <label>Full name<input value={name} onChange={(event) => setName(event.target.value)} required maxLength={150} autoComplete="name" /></label>
      <label>Email address<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required maxLength={255} autoComplete="email" /></label>
      {email.trim().toLowerCase() !== session.user.email.toLowerCase() && <label>Current password<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} required autoComplete="current-password" /><small>Confirm your password to change your sign-in email.</small></label>}
    </div></section>
    <section className="settings-card"><h3>Appearance and accessibility</h3><div className="account-preferences">
      <label htmlFor="account-theme">Appearance</label><select id="account-theme" value={theme} onChange={(event) => setTheme(event.target.value)}><option value="light">Light mode</option><option value="dark">Dark mode</option></select>
      <label><input type="checkbox" checked={largeText} onChange={(event) => setLargeText(event.target.checked)} /> Larger text</label>
      <label><input type="checkbox" checked={reducedMotion} onChange={(event) => setReducedMotion(event.target.checked)} /> Reduce animations</label>
    </div></section>
    <section className="settings-card account-security"><h3>Session</h3><button type="button" className="settings-secondary-btn" onClick={onLogout}>Sign out of this account</button></section>
    <div className="account-save-bar">{error && <p role="alert" className="center-error">{error}</p>}{message && <p role="status">{message}</p>}<button type="submit" className="add-center-button" disabled={busy}>{busy ? "Saving..." : "Save changes"}</button></div>
  </form>;
}
