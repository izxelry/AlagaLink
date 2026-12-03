import { useEffect, useState } from "react";
import "./HealthCenters.css";
import "./VisitTools.css";

const API_URL = "http://localhost:5000/api";

const appointmentStatusLabels = {
  confirmed: "Confirmed",
  completed: "Completed",
  cancelled: "Cancelled"
};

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
        <div className="visit-panel visit-table-wrap" tabIndex={0} aria-label="Appointment list">
          <table className="visit-table">
            <caption>Appointment history · Philippine time</caption>
            <thead>
              <tr>
                <th scope="col">Reference</th>
                <th scope="col">Service and facility</th>
                <th scope="col">Date and timeslot</th>
                <th scope="col">Patient</th>
                <th scope="col">Status</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {data.appointments.map((appointment) => {
                const canModify = Number(appointment.can_modify) === 1;
                const isEditing = editingAppointmentId === appointment.id;
                const alternatives = openSchedules.filter((schedule) =>
                  String(schedule.health_service_id) === String(appointment.health_service_id) &&
                  String(schedule.id) !== String(appointment.schedule_id)
                );
                const hasNewSchedule = alternatives.some(
                  (schedule) => String(schedule.id) === newScheduleId
                );

                return (
                  <tr key={appointment.id}>
                    <th scope="row">#{appointment.id}</th>
                    <td>
                      <strong>{appointment.service_name}</strong><br />
                      {appointment.health_center_name}
                    </td>
                    <td>
                      {appointment.appointment_date}<br />
                      {appointment.start_time}–{appointment.end_time}
                    </td>
                    <td>{appointment.dependent_name || session.user.full_name}</td>
                    <td>
                      <span className={`visit-tag visit-${appointment.status}`}>
                        {appointmentStatusLabels[appointment.status] || appointment.status}
                      </span>
                    </td>
                    <td>
                      {canModify ? (
                        <>
                          <div className="visit-row-actions">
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
                            <p className="center-detail">No alternate timeslots at this facility.</p>
                          )}

                          {isEditing && (
                            <form
                              className="center-form-grid visit-reschedule-form"
                              onSubmit={(event) => {
                                event.preventDefault();
                                if (hasNewSchedule) {
                                  changeAppointment(appointment.id, "reschedule");
                                }
                              }}
                            >
                              <label>
                                New Schedule
                                <select
                                  value={hasNewSchedule ? newScheduleId : ""}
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

                              <div className="visit-row-actions">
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
                                  disabled={saving || !hasNewSchedule}
                                >
                                  Confirm New Schedule
                                </button>
                              </div>
                            </form>
                          )}
                        </>
                      ) : (
                        <span>—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}