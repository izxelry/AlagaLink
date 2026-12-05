import { useEffect, useState } from "react";

import {
  CalendarDays,
  Clock,
  Building2,
  UsersRound,
  Plus,
  Pencil,
  Trash2,
  Search,
  X
} from "lucide-react";

import "./HealthCenters.css";
import "./HealthServices.css";
import "./AppointmentSchedules.css";
import { API_BASE_URL } from "../api/config";
import { HOURLY_SLOTS, formatTime12h, slotKey } from "../api/hourlySlots";

const API_URL = API_BASE_URL;

const initialForm = {
  health_service_id: "",
  appointment_date: "",
  start_time: "08:00",
  end_time: "09:00",
  max_slots: 10,
  status: "open"
};

async function apiRequest(endpoint, token, options = {}) {
  const response = await fetch(`${API_URL}/${endpoint}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json"
    }
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Request failed.");
  }

  return data;
}

function formatDate(date) {
  return new Date(
    `${date}T00:00:00+08:00`
  ).toLocaleDateString("en-PH", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "Asia/Manila"
  });
}

function formatTime(time) {
  const [hours, minutes] = time.split(":").map(Number);

  const period = hours >= 12 ? "PM" : "AM";
  const displayHour = hours % 12 || 12;

  return `${displayHour}:${String(minutes).padStart(2, "0")} ${period}`;
}

function AppointmentSchedules({ session }) {
  const [month, setMonth] = useState(() => new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit" }).format(new Date()));
  const [schedules, setSchedules] = useState([]);
  const [services, setServices] = useState([]);
  const [form, setForm] = useState(initialForm);

  const [selectedCenter, setSelectedCenter] = useState("");
  const [centerFilter, setCenterFilter] = useState("");
  const [search, setSearch] = useState("");
  const [dateFilter, setDateFilter] = useState(() => new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Manila" }).format(new Date()));
  const [slotFilter, setSlotFilter] = useState("");
  const [page, setPage] = useState(1);

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const canManage = ["admin", "staff"].includes(
    session.user.role
  );

  useEffect(() => {
    let cancelled = false;

    async function loadData() {
      try {
        const [scheduleData, serviceData] = await Promise.all([
          apiRequest(`appointment-schedules?month=${month}`, session.token),
          apiRequest("health-services", session.token)
        ]);

        if (!cancelled) {
          setSchedules(scheduleData);
          setServices(serviceData);
        }

      } catch (error) {
        if (!cancelled) {
          setError(error.message);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadData();

    return () => {
      cancelled = true;
    };
  }, [session.token, month]);

  async function refreshSchedules() {
    const data = await apiRequest(
      `appointment-schedules?month=${month}`,
      session.token
    );

    setSchedules(data);
  }

  const centers = Array.from(
    new Map(
      services.map((service) => [
        service.health_center_id,
        {
          id: service.health_center_id,
          name: service.health_center_name
        }
      ])
    ).values()
  );

  const centerServices = services.filter(
    (service) =>
      String(service.health_center_id) === selectedCenter &&
      (
        service.status === "active" ||
        String(service.id) === form.health_service_id
      )
  );

  function handleChange(event) {
    setForm({
      ...form,
      [event.target.name]: event.target.value
    });
  }

  function handleCenterChange(event) {
    setSelectedCenter(event.target.value);

    setForm({
      ...form,
      health_service_id: ""
    });
  }

  function openAddForm() {
    setForm({ ...initialForm, appointment_date: dateFilter });
    setSelectedCenter("");
    setEditingId(null);
    setShowForm(true);
    setMessage("");
    setError("");
  }

  function openEditForm(schedule) {
    setForm({
      health_service_id: String(schedule.health_service_id),
      appointment_date: schedule.appointment_date,
      start_time: schedule.start_time,
      end_time: schedule.end_time,
      max_slots: schedule.max_slots,
      status: schedule.status
    });

    setSelectedCenter(String(schedule.health_center_id));
    setEditingId(schedule.id);
    setShowForm(true);
    setMessage("");
    setError("");
  }

  function closeForm() {
    setForm({ ...initialForm, appointment_date: dateFilter });
    setSelectedCenter("");
    setEditingId(null);
    setShowForm(false);
  }

  async function handleSubmit(event) {
    event.preventDefault();

    setError("");
    setMessage("");

    if (form.end_time <= form.start_time) {
      setError("End time must be later than start time.");
      return;
    }

    setSaving(true);

    try {
      const endpoint = editingId
        ? `appointment-schedules/${editingId}`
        : "appointment-schedules";

      const data = await apiRequest(
        endpoint,
        session.token,
        {
          method: editingId ? "PUT" : "POST",
          body: JSON.stringify(form)
        }
      );

      closeForm();
      setMessage(data.message);

      await refreshSchedules();

    } catch (error) {
      setError(error.message);
    } finally {
      setSaving(false);
    }
  }

  function selectDay(value) {
    if (!value) return;
    setDateFilter(value);
    setMonth(value.slice(0, 7));
    setPage(1);
  }
  function moveDay(offset) {
    const day = new Date(`${dateFilter}T12:00:00Z`);
    day.setUTCDate(day.getUTCDate() + offset);
    selectDay(day.toISOString().slice(0, 10));
  }

  async function changeDayStatus(status) {
    setSaving(true);
    setError("");
    try {
      const result = await apiRequest("appointment-schedules/day-status", session.token, {
        method: "POST",
        body: JSON.stringify({ appointment_date: dateFilter, health_center_id: Number(centerFilter), status })
      });
      setMessage(result.message);
      await refreshSchedules();
    } catch (error) { setError(error.message); }
    finally { setSaving(false); }
  }

  async function handleDelete(schedule) {
    if (!window.confirm("Close this session to new bookings? Existing appointments will be retained.")) {
      return;
    }

    setSaving(true);
    setMessage("");
    setError("");

    try {
      const data = await apiRequest(
        `appointment-schedules/${schedule.id}`,
        session.token,
        {
          method: "DELETE"
        }
      );

      setMessage(data.message);

      await refreshSchedules();

    } catch (error) {
      setError(error.message);
    } finally {
      setSaving(false);
    }
  }

  const filteredSchedules = schedules.filter((schedule) => {
    const keyword = search.trim().toLowerCase();

    const matchesSearch =
      schedule.service_name.toLowerCase().includes(keyword) ||
      schedule.health_center_name.toLowerCase().includes(keyword);

    const matchesCenter =
      !centerFilter || String(schedule.health_center_id) === centerFilter;

    const matchesDate =
      !dateFilter || schedule.appointment_date === dateFilter;

    const matchesSlot =
      !slotFilter || slotKey(schedule.start_time, schedule.end_time) === slotFilter;

    return matchesSearch && matchesCenter && matchesDate && matchesSlot;
  });

  const pageSize = 24;
  const totalPages = Math.max(1, Math.ceil(filteredSchedules.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedSchedules = filteredSchedules.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );

  const currentSlotKey = slotKey(form.start_time, form.end_time);
  const hasMatchingPresetSlot = HOURLY_SLOTS.some((slot) => slot.key === currentSlotKey);

  return (
    <section className="appointment-schedules-module">
      {canManage && <div className="visit-controls">
        <button type="button" disabled={saving || !dateFilter || !centerFilter} onClick={() => changeDayStatus("closed")}>Close selected facility day</button>
        <button type="button" disabled={saving || !dateFilter || !centerFilter} onClick={() => changeDayStatus("open")}>Reopen selected facility day</button>
      </div>}
      <div className="schedule-day-navigation">
        <button type="button" onClick={() => moveDay(-1)}>Previous day</button>
        <label>Schedule date<input type="date" value={dateFilter} onChange={(event) => selectDay(event.target.value)} /></label>
        <button type="button" onClick={() => moveDay(1)}>Next day</button>
      </div>
      <p className="schedule-help">Select a facility to close or reopen the selected day. Daily defaults are 10 slots per hour, 8 AM to 5 PM, with a noon break.</p>

      <div className="centers-toolbar">

        <div className="center-search">
          <Search size={20} />

          <input
            type="search"
            placeholder="Search appointment schedules..."
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
          />
        </div>

        <select
          className="service-filter"
          aria-label="Filter by health center"
          value={centerFilter}
          onChange={(event) => {
            setCenterFilter(event.target.value);
            setPage(1);
          }}
        >
          <option value="">All Health Centers</option>
          {centers.map((center) => (
            <option key={center.id} value={center.id}>
              {center.name}
            </option>
          ))}
        </select>


        <select
          className="service-filter"
          aria-label="Filter by hourly time slot"
          value={slotFilter}
          onChange={(event) => {
            setSlotFilter(event.target.value);
            setPage(1);
          }}
        >
          <option value="">All Time Slots</option>
          {HOURLY_SLOTS.map((slot) => (
            <option key={slot.key} value={slot.key}>
              {slot.label}
            </option>
          ))}
        </select>

        {canManage && (
          <button
            className="add-center-button"
            onClick={openAddForm}
            disabled={saving}
          >
            <Plus size={20} />
            Add Schedule
          </button>
        )}

      </div>

      {message && (
        <div className="center-success">{message}</div>
      )}

      {error && (
        <div className="center-error">{error}</div>
      )}

      {showForm && canManage && (
        <div className="center-form-container">

          <div className="center-form-header">
            <h2>
              {editingId
                ? "Edit Appointment Schedule"
                : "Add Appointment Schedule"}
            </h2>

            <button
              className="close-form-button"
              onClick={closeForm}
              disabled={saving}
              aria-label="Close form"
            >
              <X size={22} />
            </button>
          </div>

          <form onSubmit={handleSubmit}>

            <div className="center-form-grid">

              <label>
                Health Center

                <select
                  value={selectedCenter}
                  onChange={handleCenterChange}
                  required
                >
                  <option value="">Select Health Center</option>

                  {centers.map((center) => (
                    <option key={center.id} value={center.id}>
                      {center.name}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Health Service

                <select
                  name="health_service_id"
                  value={form.health_service_id}
                  onChange={handleChange}
                  disabled={!selectedCenter}
                  required
                >
                  <option value="">Select Health Service</option>

                  {centerServices.map((service) => (
                    <option key={service.id} value={service.id}>
                      {service.service_name}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Appointment Date

                <input
                  type="date"
                  name="appointment_date"
                  value={form.appointment_date}
                  onChange={handleChange}
                  required
                />
              </label>

              <label>
                Maximum Patient Slots

                <input
                  type="number"
                  name="max_slots"
                  min="1"
                  max="1000"
                  value={form.max_slots}
                  onChange={handleChange}
                  required
                />
              </label>

              <label>
                Time Slot (Per Hour)

                <select
                  value={currentSlotKey}
                  onChange={(event) => {
                    const [start_time, end_time] = event.target.value.split("-");
                    setForm((current) => ({ ...current, start_time, end_time }));
                  }}
                  required
                >
                  {!hasMatchingPresetSlot && form.start_time && form.end_time && (
                    <option value={currentSlotKey}>
                      {formatTime12h(form.start_time)} - {formatTime12h(form.end_time)}
                    </option>
                  )}
                  {HOURLY_SLOTS.map((slot) => (
                    <option key={slot.key} value={slot.key}>
                      {slot.label}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Schedule Status

                <select
                  name="status"
                  value={form.status}
                  onChange={handleChange}
                >
                  <option value="open">Open</option>
                  <option value="closed">Closed</option>
                </select>
              </label>

            </div>

            <div className="center-form-actions">

              <button
                type="button"
                className="cancel-center-button"
                onClick={closeForm}
                disabled={saving}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="add-center-button"
                disabled={saving}
              >
                {saving
                  ? "Saving..."
                  : editingId
                    ? "Update Schedule"
                    : "Save Schedule"}
              </button>

            </div>

          </form>

        </div>
      )}

      {loading ? (
        <p className="centers-empty">
          Loading appointment schedules...
        </p>
      ) : filteredSchedules.length === 0 ? (
        <p className="centers-empty">
          No appointment schedules found.
        </p>
      ) : (
        <>
          <div className="centers-toolbar">
            <p className="center-detail">
              Showing {(safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, filteredSchedules.length)} of {filteredSchedules.length} schedules
            </p>
            {totalPages > 1 && (
              <div className="center-form-actions" style={{ marginTop: 0 }}>
                <button
                  type="button"
                  className="cancel-center-button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </button>
                <span className="center-detail" style={{ margin: "0 6px" }}>
                  Page {safePage} of {totalPages}
                </span>
                <button
                  type="button"
                  className="cancel-center-button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Next
                </button>
              </div>
            )}
          </div>

          <div className="health-center-grid">

          {pagedSchedules.map((schedule) => (
            <article
              className="health-center-card"
              key={schedule.id}
            >

              <div className="center-card-top">

                <div className="center-icon">
                  <CalendarDays size={28} />
                </div>

                <span className={`schedule-status ${schedule.status}`}>
                  {schedule.status}
                </span>

              </div>

              <h3>{schedule.service_name}</h3>

              <div className="center-detail">
                <Building2 size={18} />
                <span>{schedule.health_center_name}</span>
              </div>

              <div className="center-detail">
                <CalendarDays size={18} />

                <span>
                  {formatDate(schedule.appointment_date)}
                </span>
              </div>

              <div className="center-detail">
                <Clock size={18} />

                <span>
                  {formatTime(schedule.start_time)}
                  {" - "}
                  {formatTime(schedule.end_time)}
                </span>
              </div>

              <div className="schedule-capacity">
                <UsersRound size={20} />

                <div>
                  <strong>{schedule.max_slots}</strong>
                  <span>Maximum patient slots</span>
                </div>
              </div>

              {canManage && (
                <div className="center-card-actions">

                  <button
                    className="edit-center-button"
                    onClick={() => openEditForm(schedule)}
                    disabled={saving}
                  >
                    <Pencil size={16} />
                    Edit
                  </button>

                  <button
                    className="delete-center-button"
                    onClick={() => handleDelete(schedule)}
                    disabled={saving}
                  >
                    <Trash2 size={16} />
                    Close
                  </button>

                </div>
              )}

            </article>
          ))}

          </div>
        </>
      )}

    </section>
  );
}

export default AppointmentSchedules;