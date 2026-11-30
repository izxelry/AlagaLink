import {
  HeartPulse,
  CalendarDays,
  MapPin,
  CarFront,
  UsersRound,
  ClipboardList,
  ArrowRight
} from "lucide-react";

import "./App.css";

const services = [
  {
    icon: MapPin,
    title: "Find Health Centers",
    description: "Explore barangay health centers and their available services."
  },
  {
    icon: CalendarDays,
    title: "Book an Appointment",
    description: "Schedule health visits for yourself and your verified dependents."
  },
  {
    icon: CarFront,
    title: "Patient Transport",
    description: "Request scheduled non-emergency transport for your health visit."
  },
  {
    icon: UsersRound,
    title: "Manage Dependents",
    description: "Manage your Yellow Card dependent records in one place."
  },
  {
    icon: ClipboardList,
    title: "Track Your Visit",
    description: "View queue updates, follow-ups, referrals, and medicine pickups."
  }
];

function LandingPage({ onOpenAuth }) {
  return (
    <>
      <header className="navbar">
        <a href="#home" className="brand">
          <HeartPulse size={32} />
          <span>AlagaLink</span>
        </a>

        <nav className="nav-links">
          <a href="#home">Home</a>
          <a href="#services">Services</a>
          <a href="#about">About</a>
          <button
            className="nav-button"
            onClick={onOpenAuth}
          >
            Sign In
          </button>
        </nav>
      </header>

      <main>
        <section className="hero" id="home">
          <div className="hero-content">
            <span className="hero-label">
              Healthcare for Makati Residents
            </span>

            <h1>
              Your Health.<br />
              <span>Connected Care.</span>
            </h1>

            <p>
              Access barangay health services, manage appointments,
              coordinate patient transport, and stay connected to
              your healthcare journey.
            </p>

            <a href="#services" className="primary-button">
              Explore Services
              <ArrowRight size={20} />
            </a>
          </div>

          <div className="hero-visual">
            <HeartPulse size={180} strokeWidth={1.3} />
          </div>
        </section>

        <section className="services" id="services">
          <div className="section-heading">
            <h2>Our Services</h2>
            <p>
              Convenient healthcare coordination for you and your family.
            </p>
          </div>

          <div className="service-grid">
            {services.map(({ icon: Icon, title, description }) => (
              <article className="service-card" key={title}>
                <div className="service-icon">
                  <Icon size={28} />
                </div>

                <h3>{title}</h3>
                <p>{description}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="about" id="about">
          <h2>About AlagaLink</h2>

          <p>
            AlagaLink is a web-based barangay health visit and patient
            transport coordination system designed to improve healthcare
            accessibility for Makati residents and their verified
            Yellow Card dependents.
          </p>
        </section>
      </main>

      <footer className="footer">
        <div className="footer-brand">
          <HeartPulse size={24} />
          <strong>AlagaLink</strong>
        </div>

        <p>
          © {new Date().getFullYear()} AlagaLink. All rights reserved.
        </p>
      </footer>
    </>
  );
}

export default LandingPage;