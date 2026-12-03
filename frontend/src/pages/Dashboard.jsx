import { useEffect, useState } from "react";
import {
  HeartPulse,
  LayoutDashboard,
  CalendarDays,
  MapPin,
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
import HealthServices from "./HealthServices";
import AppointmentSchedules from "./AppointmentSchedules";
import HealthVisitFinder from "./HealthVisitFinder";
import MyAppointments from "./MyAppointments";
import PatientTransport from "./PatientTransport";
import TransportCoordination from "./TransportCoordination";
import PatientQueue from "./PatientQueue";
import MedicineRefills from "./MedicineRefills";
import PostVisitCare from "./PostVisitCare";
import FacilityDirectory from "./FacilityDirectory";

import "./Dashboard.css";

const dashboardConfig = {
  resident: {
    title: "Resident Portal",
    description: "Manage your healthcare visits and services.",
    menu: [
      { label: "Health Centers", icon: MapPin },
      { label: "Facility Directory", icon: Building2 },
      { label: "Health Services", icon: HeartPulse },
      { label: "Find a Health Visit", icon: CalendarDays },
      { label: "My Appointments", icon: CalendarDays },
      { label: "My Dependents", icon: UsersRound },
      { label: "Patient Transport", icon: CarFront },
      { label: "Queue Status", icon: Clock },
      { label: "Medicine Refills", icon: Pill },
      { label: "Follow-up Care", icon: ClipboardList }
    ]
  },

  staff: {
    title: "Health Center Staff Portal",
    description: "Manage health services and patient visits.",
    menu: [
      { label: "Health Centers", icon: MapPin },
      { label: "Health Services", icon: HeartPulse },
      { label: "Appointment Schedules", icon: CalendarDays },
      { label: "Patient Appointments", icon: ClipboardList },
      { label: "Dependent Verification", icon: UsersRound },
      { label: "Patient Queue", icon: Clock },
      { label: "Medicine Refills", icon: Pill },
      { label: "Follow-ups and Referrals", icon: ClipboardList }
    ]
  },

  transport_coordinator: {
    title: "Transport Coordinator Portal",
    description: "Coordinate scheduled patient transportation.",
    menu: [
      { label: "Transport Requests", icon: CarFront },
      { label: "Pickup Schedules", icon: CalendarDays },
      { label: "Reconfirmation Requests", icon: ClipboardList }
    ]
  },

  admin: {
    title: "Administrator Portal",
    description: "Manage AlagaLink system operations.",
    menu: [
      { label: "Health Centers", icon: Building2 },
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
  const [bookingScheduleId, setBookingScheduleId] = useState(null);
  const [profile, setProfile] = useState(null);
  const [error, setError] = useState("");

  const config = dashboardConfig[session.user.role];

  useEffect(() => {
    const controller = new AbortController();

    async function loadDashboard() {
      try {
        const response = await fetch(
          `http://localhost:5000/api/dashboard/${session.user.role}`,
          {
            headers: {
              Authorization: `Bearer ${session.token}`
            },
            signal: controller.signal
          }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message);
        }

        setProfile(data.user);
      } catch (err) {
        if (err.name !== "AbortError") {
          setError(err.message);
        }
      }
    }

    loadDashboard();

    return () => controller.abort();
  }, [session.token, session.user.role]);

  function openPage(label) {
    setBookingScheduleId(null);
    setActivePage(label);
  }

  function openBooking(scheduleId) {
    setBookingScheduleId(scheduleId);
    setActivePage("My Appointments");
  }

  if (error || !config) {
    return (
      <main className="dashboard-loading">
        <h2>Unable to access dashboard</h2>
        <p>{error || "Unknown account role."}</p>
        <button onClick={onLogout}>Return to Home</button>
      </main>
    );
  }

  if (!profile) {
    return (
      <main className="dashboard-loading">
        <p>Loading your dashboard...</p>
      </main>
    );
  }

  return (
    <div className="dashboard-layout">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <HeartPulse size={32} />
          <h2>AlagaLink</h2>
        </div>

        <p className="sidebar-role">{config.title}</p>

        <nav className="sidebar-menu">
          <button
            className={activePage === "Dashboard" ? "active" : ""}
            onClick={() => openPage("Dashboard")}
          >
            <LayoutDashboard size={20} />
            Dashboard
          </button>

          {config.menu.map(({ label, icon: Icon }) => (
            <button
              key={label}
              className={activePage === label ? "active" : ""}
              onClick={() => openPage(label)}
            >
              <Icon size={20} />
              {label}
            </button>
          ))}
        </nav>

        <button className="logout-button" onClick={onLogout}>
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
                  className="dashboard-card"
                  key={label}
                  onClick={() => openPage(label)}
                >
                  <Icon size={30} />
                  <h3>{label}</h3>
                  <p>Open module</p>
                </button>
              ))}
            </div>
          </>
        ) : activePage === "Facility Directory" ? (
          <FacilityDirectory />
        ) : activePage === "Health Centers" ? (
          <HealthCenters session={session} />
        ) : activePage === "Health Services" ? (
          <HealthServices session={session} />
        ) : activePage === "Find a Health Visit" ? (
          <HealthVisitFinder session={session} onBook={openBooking} />
        ) : activePage === "My Appointments" ? (
          <MyAppointments
            key={bookingScheduleId ?? "manual"}
            session={session}
            initialScheduleId={bookingScheduleId}
          />
        ) : activePage === "Appointment Schedules" ? (
          <AppointmentSchedules session={session} />
        ) : ["My Dependents", "Dependent Verification"].includes(activePage) ? (
          <Dependents session={session} />
        ) : activePage === "Patient Transport" ? (
          <PatientTransport session={session} />
        ) : ["Transport Requests", "Pickup Schedules", "Reconfirmation Requests"].includes(activePage) ? (
          <TransportCoordination session={session} page={activePage} />
        ) : activePage === "Medicine Refills" ? (
          <MedicineRefills session={session} />
        ) : ["Patient Queue", "Queue Status"].includes(activePage) ? (
          <PatientQueue session={session} />
        ) : ["Follow-up Care", "Follow-ups and Referrals"].includes(activePage) ? (
          <PostVisitCare session={session} />
        ) : (
          <section className="module-content">
            <h2>{activePage}</h2>
            <p>This module is currently under development.</p>
          </section>
        )}
      </main>
    </div>
  );
}

export default Dashboard;