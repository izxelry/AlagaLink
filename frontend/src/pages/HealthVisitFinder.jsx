import { useEffect, useState } from "react";

import { visitApi } from "../api/visitApi";
import { HOURLY_SLOTS, formatTime12h, slotKey } from "../api/hourlySlots";
import { directory } from "./makatiFacilities";
import VisitCalendar from "./VisitCalendar";

import "./HealthCenters.css";

const categoryLabels = {
  medical: "Medical",
  dental: "Dental",
  medicine_refill: "Medicine Refill",
  animal_bite_followup: "Animal Bite Follow-up"
};

const facilityNames = new Set(directory.map((facility) => facility.name));

function serviceKey(service) {
  const name = service.service_name.trim().replace(/\s+/g, " ").toLowerCase();
  return JSON.stringify([service.category, name]);
}

export default function HealthVisitFinder({ session, onOpenAppointments }) {
  const token = session.token;
  const [month, setMonth] = useState(() => new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit" }).format(new Date()));

  const [data, setData] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [bookingNotice, setBookingNotice] = useState("");

  const [category, setCategory] = useState("");
  const [selectedService, setSelectedService] = useState("");
  const [selectedCenter, setSelectedCenter] = useState("");
  const [date, setDate] = useState("");
  const [slotFilter, setSlotFilter] = useState("");
  const [dependentId, setDependentId] = useState("");

  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [bookingError, setBookingError] = useState("");
  const bookingStatus = data?.bookingStatus;
  const bookingLimitReached = bookingStatus && bookingStatus.active_count >= bookingStatus.limit;

  useEffect(() => {
    const controller = new AbortController();
    const options = { signal: controller.signal, cache: "no-store" };

    Promise.all([
      visitApi(token, "health-services", options),
      visitApi(token, `appointment-schedules?month=${month}`, options),
      visitApi(token, "dependents", options),
      visitApi(token, "appointments/booking-status", options)
    ])
      .then(([services, schedules, dependents, bookingStatus]) => {
        if (!controller.signal.aborted) {
          setData({ month, services, schedules, dependents, bookingStatus });
          setLoadError("");
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setLoadError(error.message);
        }
      });

    // The notice is optional while the Step 5 settings route is being set up.
    visitApi(token, "portal-tools/settings", options)
      .then((settings) => {
        if (!controller.signal.aborted) {
          setBookingNotice(settings.booking_notice || "");
        }
      })
      .catch(() => {});

    return () => controller.abort();
  }, [token, month]);

  async function bookAppointment(schedule) {
    if (saving || bookingLimitReached) return;

    const dependent = data.dependents.find(
      (item) => String(item.id) === dependentId && item.status === "approved"
    );

    if (dependentId && !dependent) {
      setBookingError("Choose yourself or an approved dependent.");
      return;
    }

    const patientName = dependent?.full_name || session.user.full_name;
    const confirmed = window.confirm(
      `Book ${schedule.service_name} for ${patientName}?\n\n` +
      `${schedule.health_center_name}\n` +
      `${schedule.appointment_date}, ${schedule.start_time}–${schedule.end_time} PHT`
    );

    if (!confirmed) return;

    setSaving(true);
    setNotice("");
    setBookingError("");

    try {
      const result = await visitApi(token, "appointments", {
        method: "POST",
        body: JSON.stringify({
          schedule_id: Number(schedule.id),
          dependent_id: dependent ? Number(dependent.id) : null
        })
      });

      setData((current) => ({
        ...current,
        bookingStatus: result.booking_status,
        schedules: current.schedules.map((item) =>
          item.id === schedule.id ? { ...item, remaining_slots: result.remaining_slots } : item
        )
      }));
      setNotice(`Appointment #${result.id} confirmed for ${patientName}.`);
    } catch (error) {
      if (error.data?.code === "BOOKING_LIMIT_REACHED") {
        setData((current) => ({ ...current, bookingStatus: error.data.booking_status }));
        setSaving(false);
        return;
      }
      setBookingError(error.message);
    }

    try {
      const schedules = await visitApi(token, `appointment-schedules?month=${month}`, {
        cache: "no-store"
      });

      setData((current) => current.month === month ? { ...current, schedules } : current);
    } catch {
      setBookingError((current) =>
        current || "Could not refresh availability. Reopen this page to see the latest slots."
      );
    } finally {
      setSaving(false);
    }
  }

  if (loadError) {
    return <p className="center-error" role="alert">{loadError}</p>;
  }

  if (!data) {
    return <p className="centers-empty" role="status">Loading booking options…</p>;
  }

  const directoryServices = data.services.filter((service) =>
    facilityNames.has(service.health_center_name)
  );

  const categories = [...new Set(directoryServices.map((service) => service.category))];
  const serviceOptions = new Map();
  const matchingServiceIds = new Set();

  for (const service of directoryServices) {
    const key = serviceKey(service);

    if (!category || service.category === category) {
      serviceOptions.set(key, service.service_name);
    }

    if (key === selectedService) {
      matchingServiceIds.add(String(service.id));
    }
  }

  const serviceSchedules = data.schedules.filter((schedule) =>
    matchingServiceIds.has(String(schedule.health_service_id))
  );

  const calendarSchedules = serviceSchedules.filter((schedule) =>
    schedule.health_center_name === selectedCenter
  );

  const availableOnDate = serviceSchedules.filter((schedule) =>
    schedule.appointment_date === date &&
    Number(schedule.remaining_slots) > 0 &&
    (!slotFilter || slotKey(schedule.start_time, schedule.end_time) === slotFilter)
  );

  const preferredSchedules = availableOnDate.filter((schedule) =>
    schedule.health_center_name === selectedCenter
  );

  const showAlternatives =
    preferredSchedules.length === 0 && availableOnDate.length > 0;

  const results = showAlternatives ? availableOnDate : preferredSchedules;
  const hasSelection = Boolean(selectedService && selectedCenter);
  const approvedDependents = data.dependents.filter(
    (dependent) => dependent.status === "approved"
  );

  return (
    <section aria-label="Find a health visit">
      {bookingNotice && <p className="center-detail">{bookingNotice}</p>}

      <div className="center-form-container">
        <div className="center-form-grid">
          <label>
            Preferred Health Center
            <select
              value={selectedCenter}
              disabled={saving}
              onChange={(event) => {
                setSelectedCenter(event.target.value);
                setDate("");
              }}
            >
              <option value="">Select a health center</option>
              {directory.map((facility) => (
                <option key={facility.name} value={facility.name}>
                  {facility.name}
                </option>
              ))}
            </select>
          </label>

          <label>
            Service Category
            <select
              value={category}
              disabled={saving}
              onChange={(event) => {
                setCategory(event.target.value);
                setSelectedService("");
                setDate("");
              }}
            >
              <option value="">All categories</option>
              {categories.map((item) => (
                <option key={item} value={item}>
                  {categoryLabels[item] || item}
                </option>
              ))}
            </select>
          </label>

          <label>
            Health Service
            <select
              value={selectedService}
              disabled={saving || serviceOptions.size === 0}
              onChange={(event) => {
                setSelectedService(event.target.value);
                setDate("");
              }}
            >
              <option value="">
                {serviceOptions.size > 0
                  ? "Select a service"
                  : "No active services configured"}
              </option>
              {[...serviceOptions].map(([key, name]) => (
                <option key={key} value={key}>{name}</option>
              ))}
            </select>
          </label>

          <label>
            Patient
            <select
              value={dependentId}
              disabled={saving}
              onChange={(event) => setDependentId(event.target.value)}
            >
              <option value="">Myself</option>
              {approvedDependents.map((dependent) => (
                <option key={dependent.id} value={dependent.id}>
                  {dependent.full_name}
                </option>
              ))}
            </select>
          </label>

          <label>
            Time Slot (Per Hour)
            <select
              value={slotFilter}
              disabled={saving}
              onChange={(event) => setSlotFilter(event.target.value)}
            >
              <option value="">All Hourly Slots</option>
              {HOURLY_SLOTS.map((slot) => (
                <option key={slot.key} value={slot.key}>
                  {slot.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {hasSelection ? (
        <VisitCalendar month={month} onMonthChange={setMonth} changingMonthDisabled={saving}
          key={JSON.stringify([selectedCenter, selectedService])}
          schedules={calendarSchedules}
          date={date}
          onDateChange={setDate}
        />
      ) : (
        <p className="centers-empty">
          {directoryServices.length === 0
            ? "No active services have been configured for the directory facilities yet."
            : "Select a health center and service to see availability."}
        </p>
      )}

      {notice && (
        <div className="center-success">
          <p role="status">{notice}</p>
          <button type="button" className="add-center-button" onClick={onOpenAppointments}>
            View My Appointments
          </button>
        </div>
      )}

      {bookingLimitReached && (
        <div className="center-error">
          <p role="status">
            You have {bookingStatus.active_count} active appointments. Your booking limit is {bookingStatus.limit}.
          </p>
          {!notice && (
            <button type="button" className="add-center-button" onClick={onOpenAppointments}>
              Manage My Appointments
            </button>
          )}
        </div>
      )}

      {bookingError && <p className="center-error" role="alert">{bookingError}</p>}

      {hasSelection && !date && (
        <p className="centers-empty">
          Select a date on the calendar to view timeslots.
        </p>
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
              Your preferred facility has no available slots on this date.
              The facilities below offer the same service.
            </p>
          )}

          <div className="health-center-grid">
            {results.map((schedule) => (
              <article className="health-center-card" key={schedule.id}>
                <h3>{schedule.health_center_name}</h3>
                <p className="center-barangay">Barangay {schedule.barangay}</p>
                <p className="center-detail">{schedule.service_name}</p>
                <p className="center-detail">
                  {formatTime12h(schedule.start_time)} – {formatTime12h(schedule.end_time)} PHT ·{" "}
                  {schedule.remaining_slots} slots left
                </p>

                <button
                  type="button"
                  className="add-center-button"
                  disabled={saving || bookingLimitReached}
                  onClick={() => bookAppointment(schedule)}
                >
                  {saving ? "Booking…" : "Book Appointment"}
                </button>
              </article>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
