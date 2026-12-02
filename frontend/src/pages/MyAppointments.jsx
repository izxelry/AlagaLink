import { useEffect, useState } from "react";
import "./HealthCenters.css";

const API_URL = "http://localhost:5000/api";

async function request(path, token, options = {}) {
  const response = await fetch(`${API_URL}/${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(options.body && { "Content-Type": "application/json" })
    }
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(data?.message || `Request failed (${response.status}).`);
  }

  return data;
}

async function loadData(token, signal) {
  const [appointments, schedules, dependents] = await Promise.all([
    request("appointments", token, { signal }),
    request("appointment-schedules", token, { signal }),
    request("dependents", token, { signal })
  ]);

  return { appointments, schedules, dependents };
}

export default function MyAppointments({ session, initialScheduleId }) {
  const token = session.token;
  const [data, setData] = useState(null);
  const [scheduleId, setScheduleId] = useState(String(initialScheduleId || ""));
  const [dependentId, setDependentId] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [editingAppointmentId, setEditingAppointmentId] = useState(null);
  const [newScheduleId, setNewScheduleId] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    loadData(token, controller.signal)
      .then(setData)
      .catch((error) => {
        if (!controller.signal.aborted) setError(error.message);
      });

    return () => controller.abort();
  }, [token]);

  async function bookAppointment(event) {
    event.preventDefault();
    setSaving(true);
    setNotice("");
    setError("");

    try {
      const result = await request("appointments", token, {
        method: "POST",
        body: JSON.stringify({
          schedule_id: Number(scheduleId),
          dependent_id: dependentId ? Number(dependentId) : null
        })
      });

      setNotice(result.message);
      setScheduleId("");
      setDependentId("");
    } catch (error) {
      setError(error.message);
    }

    try {
      setData(await loadData(token));
    } catch {
      setError((current) =>
        current || "Could not refresh the list. Reopen My Appointments to reload it."
      );
    } finally {
      setSaving(false);
    }
  }

  async function changeAppointment(appointmentId, action) {
  if (action === "cancel" && !window.confirm("Cancel this appointment?")) {
    return;
  }

  setSaving(true);
  setNotice("");
  setError("");

  try {
    const result = await request(`appointments/${appointmentId}`, token, {
      method: "PATCH",
      body: JSON.stringify(
        action === "reschedule"
          ? { action, schedule_id: Number(newScheduleId) }
          : { action }
      )
    });

    setNotice(result.message);
    setEditingAppointmentId(null);
    setNewScheduleId("");
  } catch (error) {
    setError(error.message);
  }

  try {
    setData(await loadData(token));
  } catch {
    setError((current) =>
      current || "Could not refresh the list. Reopen My Appointments to reload it."
    );
  } finally {
    setSaving(false);
  }
}

  if (!data) {
    return error ? (
      <p className="center-error" role="alert">{error}</p>
    ) : (
      <p className="centers-empty" role="status">Loading appointments…</p>
    );
  }

  const openSchedules = data.schedules.filter((schedule) => schedule.remaining_slots > 0);
  const approvedDependents = data.dependents.filter((dependent) => dependent.status === "approved");
  const selectedSchedule = openSchedules.find((schedule) => String(schedule.id) === scheduleId);

  return (
    <section aria-label="My Appointments">
      {notice && <p className="center-success" role="status">{notice}</p>}
      {error && <p className="center-error" role="alert">{error}</p>}

      <form className="center-form-container" onSubmit={bookAppointment}>
        <div className="center-form-header">
          <h3>Book an Appointment</h3>
        </div>

        <div className="center-form-grid">
          <label>
            Schedule
            <select
              value={selectedSchedule ? scheduleId : ""}
              onChange={(event) => setScheduleId(event.target.value)}
              disabled={saving || openSchedules.length === 0}
              required
            >
              <option value="">
                {openSchedules.length ? "Select a schedule" : "No schedules with remaining slots"}
              </option>
              {openSchedules.map((schedule) => (
                <option key={schedule.id} value={schedule.id}>
                  {schedule.service_name} · {schedule.health_center_name} ·{" "}
                  {schedule.appointment_date} {schedule.start_time} PHT ·{" "}
                  {schedule.remaining_slots} left
                </option>
              ))}
            </select>
          </label>

          <label>
            Patient
            <select
              value={dependentId}
              onChange={(event) => setDependentId(event.target.value)}
              disabled={saving}
            >
              <option value="">Myself</option>
              {approvedDependents.map((dependent) => (
                <option key={dependent.id} value={dependent.id}>
                  {dependent.full_name} ({dependent.relationship})
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="center-form-actions">
          <button
            type="submit"
            className="add-center-button"
            disabled={saving || !selectedSchedule}
          >
            {saving ? "Confirming…" : "Confirm Appointment"}
          </button>
        </div>
      </form>

            {data.appointments.length === 0 ? (
        <p className="centers-empty">No appointments booked yet.</p>
      ) : (
        <div className="health-center-grid">
          {data.appointments.map((appointment) => {
            const alternatives = openSchedules.filter(
              (schedule) =>
                schedule.health_service_id === appointment.health_service_id &&
                schedule.id !== appointment.schedule_id
            );

            return (
              <article className="health-center-card" key={appointment.id}>
                <h3>{appointment.service_name}</h3>
                <p className="center-detail">{appointment.health_center_name}</p>
                <p className="center-detail">
                  {appointment.appointment_date} · {appointment.start_time}–
                  {appointment.end_time} PHT
                </p>
                <p className="center-detail">
                  Patient: {appointment.dependent_name || session.user.full_name}
                </p>
                <p className="center-detail">Status: {appointment.status}</p>

                {Boolean(appointment.can_modify) && (
                  <>
                    <div className="center-card-actions">
                      <button
                        type="button"
                        className="edit-center-button"
                        disabled={saving || alternatives.length === 0}
                        onClick={() => {
                          setEditingAppointmentId(appointment.id);
                          setNewScheduleId("");
                          setNotice("");
                          setError("");
                        }}
                      >
                        Reschedule
                      </button>
                      <button
                        type="button"
                        className="delete-center-button"
                        disabled={saving}
                        onClick={() => changeAppointment(appointment.id, "cancel")}
                      >
                        Cancel Appointment
                      </button>
                    </div>

                    {alternatives.length === 0 && (
                      <p className="center-detail">
                        No other schedules with remaining slots for this service at this center.
                      </p>
                    )}

                    {editingAppointmentId === appointment.id && (
                      <form
                        className="center-form-grid"
                        onSubmit={(event) => {
                          event.preventDefault();
                          changeAppointment(appointment.id, "reschedule");
                        }}
                      >
                        <label>
                          New Schedule
                          <select
                            value={newScheduleId}
                            onChange={(event) => setNewScheduleId(event.target.value)}
                            disabled={saving}
                            required
                          >
                            <option value="">Select a new schedule</option>
                            {alternatives.map((schedule) => (
                              <option key={schedule.id} value={schedule.id}>
                                {schedule.appointment_date} · {schedule.start_time} PHT ·{" "}
                                {schedule.remaining_slots} left
                              </option>
                            ))}
                          </select>
                        </label>

                        <div className="center-form-actions">
                          <button
                            type="button"
                            className="cancel-center-button"
                            disabled={saving}
                            onClick={() => {
                              setEditingAppointmentId(null);
                              setNewScheduleId("");
                            }}
                          >
                            Back
                          </button>
                          <button
                            type="submit"
                            className="add-center-button"
                            disabled={
                              saving ||
                              !alternatives.some(
                                (schedule) => String(schedule.id) === newScheduleId
                              )
                            }
                          >
                            Confirm New Schedule
                          </button>
                        </div>
                      </form>
                    )}
                  </>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}