import {
  HeartPulse,
  CalendarDays,
  MapPin,
  CarFront,
  UsersRound,
  ClipboardList,
  ArrowRight,
  ArrowUpRight,
  Sparkles,
  ShieldCheck,
  Activity
} from "lucide-react";

import "./App.css";

const services = [
  {
    icon: MapPin,
    title: "Find Health Centers",
    description: "Explore 20+ Makati barangay health centers, live availability, and offered clinical services.",
    featured: true
  },
  {
    icon: CalendarDays,
    title: "Book an Appointment",
    description: "Schedule medical, dental, refill, or animal bite visits for yourself and verified dependents."
  },
  {
    icon: CarFront,
    title: "Patient Transport",
    description: "Request scheduled non-emergency pickup and transport coordination for your health visit."
  },
  {
    icon: UsersRound,
    title: "Manage Dependents",
    description: "Manage your Makati Yellow Card dependent records and verification status in one place.",
    featured: true
  },
  {
    icon: ClipboardList,
    title: "Track Your Visit",
    description: "View live queue updates, post-visit care instructions, referrals, and medicine pickups."
  }
];

const stats = [
  { value: "20+", label: "Makati Health Centers" },
  { value: "4", label: "Connected Care Portals" },
  { value: "Live", label: "Queue & Slot Tracking" },
  { value: "24/7", label: "AI Visit Assistant" }
];

function LandingPage({ onOpenAuth, settings }) {
  return (
    <div className="landing-shell">
      <header className="navbar">
        <a href="#home" className="brand">
          <span className="brand-mark">
            <HeartPulse size={24} />
          </span>
          <span>{settings?.site_name || "AlagaLink"}</span>
        </a>

        <nav className="nav-links">
          <a href="#home">Home</a>
          <a href="#services">Services</a>
          <a href="#about">How It Works</a>
          <button
            className="nav-button"
            onClick={onOpenAuth}
          >
            <span>Sign In</span>
            <ArrowUpRight size={16} />
          </button>
        </nav>
      </header>

      <main>
        <section className="hero" id="home">
          <div className="hero-grid-bg" aria-hidden="true" />

          <div className="hero-content">
            <span className="hero-label">
              <Sparkles size={14} />
              Smart Healthcare for Makati Residents
            </span>

            <h1>
              Your Health.<br />
              <span>Connected Care.</span>
            </h1>

            <p>
              Access barangay health services, manage appointments,
              coordinate patient transport, and stay connected to
              your healthcare journey in one unified platform.
            </p>

            <div className="hero-actions">
              <button
                type="button"
                className="primary-button"
                onClick={onOpenAuth}
              >
                Get Started
                <ArrowRight size={18} />
              </button>
              <a href="#services" className="secondary-pill-btn">
                Explore Services
                <ArrowUpRight size={16} />
              </a>
            </div>
          </div>

          <div className="hero-visual-stage" aria-hidden="true">
            <div className="pulse-ring ring-1" />
            <div className="pulse-ring ring-2" />

            <div className="hero-core-orb">
              <HeartPulse size={72} strokeWidth={1.6} />
              <svg className="ecg-line" viewBox="0 0 220 50" fill="none">
                <path
                  d="M0 28 H50 L64 10 L78 44 L92 6 L106 38 L118 28 H220"
                  stroke="url(#ecgGrad)"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <defs>
                  <linearGradient id="ecgGrad" x1="0" y1="0" x2="220" y2="0" gradientUnits="userSpaceOnUse">
                    <stop stopColor="#38bdf8" />
                    <stop offset="0.5" stopColor="#60a5fa" />
                    <stop stopColor="#0284c7" />
                  </linearGradient>
                </defs>
              </svg>
              <span className="orb-caption">AlagaLink Care Sync</span>
            </div>

            <div className="float-card card-top">
              <span className="float-icon mint">
                <ShieldCheck size={18} />
              </span>
              <div>
                <strong>20+ Centers</strong>
                <span>Makati Network</span>
              </div>
            </div>

            <div className="float-card card-bottom">
              <span className="float-icon cyan">
                <Activity size={18} />
              </span>
              <div>
                <strong>Real-Time Queue</strong>
                <span>Appointments &amp; Transport</span>
              </div>
            </div>
          </div>
        </section>

        <section className="stats-strip" aria-label="Platform highlights">
          {stats.map((item) => (
            <div className="stat-pill-item" key={item.label}>
              <strong>{item.value}</strong>
              <span>{item.label}</span>
            </div>
          ))}
        </section>

        <section className="services" id="services">
          <div className="section-heading">
            <span className="section-eyebrow">OUR SERVICES</span>
            <h2>Everything Your Family Needs</h2>
            <p>
              Convenient, coordinated healthcare across Makati barangay health centers.
            </p>
          </div>

          <div className="service-grid">
            {services.map((service) => {
              const Icon = service.icon;

              return (
                <article
                  className={`service-card ${service.featured ? "featured" : ""}`}
                  key={service.title}
                >
                  <div className="service-card-top">
                    <div className="service-icon">
                      <Icon size={26} />
                    </div>
                  </div>
                  <h3>{service.title}</h3>
                  <p>{service.description}</p>
                </article>
              );
            })}
          </div>
        </section>

        <section className="about" id="about">
          <div className="about-glass-box">
            <span className="section-eyebrow">ABOUT ALAGALINK</span>
            <h2>Designed for Residents, Staff &amp; Care Teams</h2>
            <p>
              AlagaLink connects residents, health center staff, transport coordinators,
              and administrators in one streamlined platform—making every clinic visit,
              medicine refill, and patient pickup faster, clearer, and stress-free.
            </p>
            <button type="button" className="primary-button" onClick={onOpenAuth}>
              Open Your Portal
              <ArrowRight size={18} />
            </button>
          </div>
        </section>
      </main>

      <footer className="footer">
        <div className="footer-brand">
          <HeartPulse size={24} />
          <strong>{settings?.site_name || "AlagaLink"}</strong>
        </div>
        {settings && <p>{settings.support_email}<br />{settings.support_phone}</p>}
        <p>Connected Barangay Healthcare &amp; Patient Transport Coordination</p>
      </footer>
    </div>
  );
}

export default LandingPage;
