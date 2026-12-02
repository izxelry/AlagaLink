import { useEffect, useState } from "react";
import "./HealthCenters.css";

const API_URL = "http://localhost:5000/api";

function serviceKey(service) {
  const name = service.service_name.trim().replace(/\s+/g, " ").toLowerCase();
  return `${service.category}:${name}`;
}

async function getList(endpoint, token, signal) {
  const response = await fetch(`${API_URL}/${endpoint}`, {
    headers: { Authorization: `Bearer ${token}` },
    signal
  });

  const data = await response.json().catch(() => null);

  if (!response.ok || !Array.isArray(data)) {
    throw new Error(data?.message || `Could not load ${endpoint}.`);
  }

  return data;
}

export default function HealthVisitFinder({ session, onBook }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [selectedService, setSelectedService] = useState("");
  const [selectedCenter, setSelectedCenter] = useState("");
  const [date, setDate] = useState("");

  const token = session.token;

  useEffect(() => {
    const controller = new AbortController();

    Promise.all([
      getList("health-services", token, controller.signal),
      getList("appointment-schedules", token, controller.signal)
    ])
      .then(([services, schedules]) => {
        if (!controller.signal.aborted) setData({ services, schedules });
      })
      .catch((error) => {
        if (!controller.signal.aborted) setError(error.message);
      });

    return () => controller.abort();
  }, [token]);

  if (error) {
    return <p className="center-error" role="alert">{error}</p>;
  }

  if (!data) {
    return <p className="centers-empty" role="status">Loading schedules…</p>;
  }

  if (data.services.length === 0) {
    return <p className="centers-empty">No active health services are listed.</p>;
  }

  const serviceOptions = new Map();
  const centerOptions = new Map();
  const matchingServiceIds = new Set();

  for (const service of data.services) {
    const key = serviceKey(service);
    serviceOptions.set(key, service.service_name);

    if (key === selectedService) {
      centerOptions.set(service.health_center_id, service.health_center_name);
      matchingServiceIds.add(service.id);
    }
  }

  const matchingSchedules = data.schedules.filter(
    (schedule) =>
      schedule.remaining_slots > 0 &&
      matchingServiceIds.has(schedule.health_service_id) &&
      (!date || schedule.appointment_date === date)
  );

  const preferredSchedules = matchingSchedules.filter(
    (schedule) => String(schedule.health_center_id) === selectedCenter
  );

  const hasSelection = Boolean(selectedService && selectedCenter);
  const showAlternatives =
    hasSelection && preferredSchedules.length === 0 && matchingSchedules.length > 0;
  const results = showAlternatives ? matchingSchedules : preferredSchedules;

  return (
    <section aria-label="Find a health visit">
      <div className="center-form-container">
        <div className="center-form-grid">
          <label>
            Health Service
            <select
              value={selectedService}
              onChange={(event) => {
                setSelectedService(event.target.value);
                setSelectedCenter("");
              }}
            >
              <option value="">Select a service</option>
              {[...serviceOptions].map(([key, name]) => (
                <option key={key} value={key}>{name}</option>
              ))}
            </select>
          </label>

          <label>
            Preferred Health Center
            <select
              value={selectedCenter}
              onChange={(event) => setSelectedCenter(event.target.value)}
              disabled={!selectedService}
            >
              <option value="">Select a health center</option>
              {[...centerOptions].map(([id, name]) => (
                <option key={id} value={id}>{name}</option>
              ))}
            </select>
          </label>

          <label>
            Appointment Date (Optional)
            <input
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
            />
          </label>
        </div>
      </div>

      {!hasSelection && (
        <p className="centers-empty">Select a service and health center to see schedules.</p>
      )}

      {hasSelection && results.length === 0 && (
        <p className="centers-empty" role="status">
          No open schedules match your search. Try a different date or clear the date filter.
        </p>
      )}

      {results.length > 0 && (
        <>
          <div className="centers-toolbar">
            <h3>{showAlternatives ? "Schedules at Other Health Centers" : "Open Schedules"}</h3>
          </div>

          {showAlternatives && (
            <p className="center-detail" role="status">
              Your preferred center has no open schedules matching this search.
            </p>
          )}

          <div className="health-center-grid">
            {results.map((schedule) => (
              <article className="health-center-card" key={schedule.id}>
                <h3>{schedule.health_center_name}</h3>
                <p className="center-barangay">Barangay {schedule.barangay}</p>
                <p className="center-detail">{schedule.service_name}</p>
                <p className="center-detail">
                  {schedule.appointment_date} · {schedule.start_time}–{schedule.end_time} (PHT)
                </p>
                 <p className="center-detail">
                  Remaining slots: {schedule.remaining_slots}
                </p>
                <button
                  type="button"
                  className="add-center-button"
                  onClick={() => onBook(schedule.id)}
                >
                  Book Appointment
                </button>
              </article>
            ))}
          </div>
        </>
      )}
    </section>
  );
}