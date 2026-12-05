import { useEffect, useState } from "react";
import { visitApi } from "../api/visitApi";
import "./HealthCenters.css";
import "./VisitTools.css";

export default function StaffAppointments({ session }) {
  const token = session.token;
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [date, setDate] = useState(() => new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Manila" }).format(new Date()));
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    visitApi(token, "portal-tools/staff-appointments", {
      signal: controller.signal,
      cache: "no-store"
    })
      .then((data) => {
        if (!controller.signal.aborted) setRows(data);
      })
      .catch((error) => {
        if (!controller.signal.aborted) setError(error.message);
      });

    return () => controller.abort();
  }, [token, revision]);

  const visible = rows?.filter((row) => !date || row.appointment_date === date);

  return (
    <section aria-label="Patient appointments">
      <div className="center-form-container center-form-grid">
        <label>
          Filter by appointment date
          <input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
        </label>
        <div className="visit-controls">
          <button type="button" onClick={() => setDate("")}>All Dates</button>
          <button type="button" onClick={() => {
            setError("");
            setRevision((current) => current + 1);
          }}>Refresh</button>
        </div>
      </div>

      {error && <p className="center-error" role="alert">{error}</p>}
      {!rows && !error && <p className="centers-empty">Loading appointments…</p>}
      {visible?.length === 0 && <p className="centers-empty">No appointments match this date.</p>}

      {visible?.length > 0 && (
        <div className="visit-panel visit-table-wrap" tabIndex={0} aria-label="Staff appointment list">
          <table className="visit-table">
            <caption>Patient appointments · Philippine time</caption>
            <thead>
              <tr>
                <th scope="col">Reference</th>
                <th scope="col">Patient</th>
                <th scope="col">Service and facility</th>
                <th scope="col">Date and time</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((row) => (
                <tr key={row.id}>
                  <th scope="row">#{row.id}</th>
                  <td>{row.patient_name}</td>
                  <td>{row.service_name}<br />{row.health_center_name}</td>
                  <td>{row.appointment_date}<br />{row.start_time}–{row.end_time}</td>
                  <td style={{ textTransform: "capitalize" }}>
                    {row.status === "cancelled" ? row.status : row.queue_status || row.status}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}