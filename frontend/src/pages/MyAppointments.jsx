import { useEffect, useState } from "react";
import { visitApi } from "../api/visitApi";
import "./HealthCenters.css";
import "./VisitTools.css";

function displayStatus(appointment) {
  if (appointment.status === "cancelled") return ["Cancelled", "cancelled"];
  if (appointment.queue_status === "served") return ["Served", "completed"];
  if (appointment.status === "completed") return ["Completed", "completed"];
  if (appointment.queue_status === "called") return ["Called", "available"];
  if (appointment.queue_status === "waiting") return ["Waiting", "past"];
  return ["Confirmed", "confirmed"];
}

export default function MyAppointments({ session }) {
  const token = session.token;
  const [appointments, setAppointments] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let loading = false;

    async function refresh() {
      if (loading) return;
      loading = true;

      try {
        const rows = await visitApi(token, "appointments", {
          signal: controller.signal,
          cache: "no-store"
        });
        if (!controller.signal.aborted) {
          setAppointments(rows);
          setLoadError("");
        }
      } catch (error) {
        if (!controller.signal.aborted) setLoadError(error.message);
      } finally {
        loading = false;
      }
    }

    refresh();
    const interval = window.setInterval(refresh, 15000);
    window.addEventListener("focus", refresh);

    return () => {
      controller.abort();
      window.clearInterval(interval);
      window.removeEventListener("focus", refresh);
    };
  }, [token]);

  async function cancelAppointment(id) {
    if (!window.confirm(`Cancel appointment #${id}?`)) return;

    setSaving(true);
    setNotice("");
    setError("");

    try {
      const result = await visitApi(token, `appointments/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ action: "cancel" })
      });

      setAppointments((rows) => rows.map((row) =>
        row.id === id ? { ...row, status: "cancelled", can_modify: 0 } : row
      ));
      setNotice(result.message);
    } catch (error) {
      setError(error.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section aria-label="My appointments">
      {notice && <p className="center-success" role="status">{notice}</p>}
      {(error || loadError) && <p className="center-error" role="alert">{error || loadError}</p>}
      {!appointments && !loadError && <p className="centers-empty">Loading appointments…</p>}
      {appointments?.length === 0 && (
        <p className="centers-empty">No appointments yet. Book one under Find a Health Visit.</p>
      )}

      {appointments?.length > 0 && (
        <div className="visit-panel visit-table-wrap" tabIndex={0} aria-label="Appointment history">
          <table className="visit-table appointment-history-table">
            <caption>Appointment history · Philippine time</caption>
            <thead>
              <tr>
                <th scope="col">Reference</th>
                <th scope="col">Service and facility</th>
                <th scope="col">Date and timeslot</th>
                <th scope="col">Patient</th>
                <th scope="col">Status</th>
                <th scope="col">Action</th>
              </tr>
            </thead>
            <tbody>
              {appointments.map((appointment) => {
                const [label, color] = displayStatus(appointment);

                return (
                  <tr key={appointment.id}>
                    <th scope="row" data-label="Reference">#{appointment.id}</th>
                    <td data-label="Service and facility">{appointment.service_name}<br />{appointment.health_center_name}</td>
                    <td data-label="Date and time">{appointment.appointment_date}<br />{appointment.start_time}–{appointment.end_time}</td>
                    <td data-label="Patient">{appointment.dependent_name || session.user.full_name}</td>
                    <td data-label="Status"><span className={`visit-tag visit-${color}`}>{label}</span></td>
                    <td data-label="Action">
                      {Number(appointment.can_modify) === 1 ? (
                        <button
                          type="button"
                          className="delete-center-button"
                          disabled={saving}
                          onClick={() => cancelAppointment(appointment.id)}
                        >
                          Cancel Appointment
                        </button>
                      ) : "—"}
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
