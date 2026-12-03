import { useEffect, useState } from "react";
import VisitCalendar from "./VisitCalendar";
import "./HealthCenters.css";

const API_URL = "http://localhost:5000/api";

const categoryLabels = {
  medical: "Medical",
  dental: "Dental",
  medicine_refill: "Medicine Refill",
  animal_bite_followup: "Animal Bite Follow-up"
};

function serviceKey(service) {
  const name = service.service_name.trim().replace(/\s+/g, " ").toLowerCase();
  return JSON.stringify([service.category, name]);
}

async function getList(endpoint, token, signal) {
  const response = await fetch(`${API_URL}/${endpoint}`, {
    headers: { Authorization: `Bearer ${token}` },
    signal
  });

  const data = await response.json().catch(() => null);

  if (!response.ok || !Array.isArray(data)) {
    throw new Error(data?.message || `Could not load ${endpoint} (${response.status}).`);
  }

  return data;
}

export default function HealthVisitFinder({ session, onBook }) {
  const token = session.token;
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [category, setCategory] = useState("");
  const [selectedService, setSelectedService] = useState("");
  const [selectedCenter, setSelectedCenter] = useState("");
  const [date, setDate] = useState("");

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

  const categories = [...new Set(data.services.map((service) => service.category))];
  const serviceOptions = new Map();
  const centerOptions = new Map();
  const matchingServiceIds = new Set();

  for (const service of data.services) {
    const key = serviceKey(service);

    if (!category || service.category === category) {
      serviceOptions.set(key, service.service_name);
    }

    if (key === selectedService) {
      centerOptions.set(String(service.health_center_id), service.health_center_name);
      matchingServiceIds.add(String(service.id));
    }
  }

  const serviceSchedules = data.schedules.filter((schedule) =>
    matchingServiceIds.has(String(schedule.health_service_id))
  );

  const calendarSchedules = serviceSchedules.filter((schedule) =>
    String(schedule.health_center_id) === selectedCenter
  );

  const openOnDate = serviceSchedules.filter((schedule) =>
    schedule.appointment_date === date && Number(schedule.remaining_slots) > 0
  );

  const preferred = openOnDate.filter((schedule) =>
    String(schedule.health_center_id) === selectedCenter
  );

  const showAlternatives = preferred.length === 0 && openOnDate.length > 0;
  const results = showAlternatives ? openOnDate : preferred;
  const hasSelection = Boolean(selectedService && selectedCenter);

  return (
    <section aria-label="Find a health visit">
      <div className="center-form-container">
        <div className="center-form-grid">
          <label>
            Service Category
            <select
              value={category}
              onChange={(event) => {
                setCategory(event.target.value);
                setSelectedService("");
                setSelectedCenter("");
                setDate("");
              }}
            >
              <option value="">All categories</option>
              {categories.map((item) => (
                <option key={item} value={item}>{categoryLabels[item] || item}</option>
              ))}
            </select>
          </label>

          <label>
            Health Service
            <select
              value={selectedService}
              onChange={(event) => {
                setSelectedService(event.target.value);
                setSelectedCenter("");
                setDate("");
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
              disabled={!selectedService}
              onChange={(event) => {
                setSelectedCenter(event.target.value);
                setDate("");
              }}
            >
              <option value="">Select a health center</option>
              {[...centerOptions].map(([id, name]) => (
                <option key={id} value={id}>{name}</option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {hasSelection ? (
        <VisitCalendar
          key={`${selectedService}:${selectedCenter}`}
          schedules={calendarSchedules}
          date={date}
          onDateChange={setDate}
        />
      ) : (
        <p className="centers-empty">Select a service and health center to see availability.</p>
      )}

      {hasSelection && !date && (
        <p className="centers-empty">Select a date on the calendar to view timeslots.</p>
      )}

      {hasSelection && date && results.length === 0 && (
        <p className="centers-empty" role="status">
          No available timeslots for {date}. Choose another date.
        </p>
      )}

      {hasSelection && date && results.length > 0 && (
        <>
          <div className="centers-toolbar">
            <h3>
              {showAlternatives ? "Other Health Centers" : "Available Timeslots"} · {date}
            </h3>
          </div>

          {showAlternatives && (
            <p className="center-detail" role="status">
              No slots remain at your preferred center on this date. These centers offer the same service.
            </p>
          )}

          <div className="health-center-grid">
            {results.map((schedule) => (
              <article className="health-center-card" key={schedule.id}>
                <h3>{schedule.health_center_name}</h3>
                <p className="center-barangay">Barangay {schedule.barangay}</p>
                <p className="center-detail">{schedule.service_name}</p>
                <p className="center-detail">
                  {schedule.start_time}–{schedule.end_time} PHT · {schedule.remaining_slots} slots left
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