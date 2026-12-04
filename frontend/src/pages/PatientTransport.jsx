import { useEffect, useState } from "react";
import "./HealthCenters.css";
import { API_BASE_URL } from "../api/config";

const API_URL = API_BASE_URL;

const statusLabels = {
  pending: "Pending",
  approved: "Approved",
  declined: "Declined",
  needs_reconfirmation: "Needs Reconfirmation",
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
    throw new Error(data?.message || `${path} returned ${response.status}.`);
  }

  return data;
}

async function loadTransportPage(token, signal) {
  const [appointments, transportRequests] = await Promise.all([
    request("appointments", token, { signal }),
    request("transport-requests", token, { signal })
  ]);

  return { appointments, transportRequests };
}

export default function PatientTransport({ session }) {
  const token = session.token;
  const [data, setData] = useState(null);
  const [appointmentId, setAppointmentId] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    loadTransportPage(token, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setData(result);
      })
      .catch((error) => {
        if (!controller.signal.aborted) setError(error.message);
      });

    return () => controller.abort();
  }, [token]);

  async function submitRequest(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");

    try {
      const result = await request("transport-requests", token, {
        method: "POST",
        body: JSON.stringify({
          appointment_id: Number(appointmentId),
          pickup_address: address,
          contact_number: phone
        })
      });

      setNotice(result.message);
      setAppointmentId("");
      setAddress("");
      setPhone("");
    } catch (error) {
      setError(error.message);
    }

    try {
      setData(await loadTransportPage(token));
    } catch {
      setError((current) =>
        current || "Could not refresh the list. Reopen Patient Transport to reload it."
      );
    } finally {
      setSaving(false);
    }
  }

  if (!data) {
    return error ? (
      <p className="center-error" role="alert">{error}</p>
    ) : (
      <p className="centers-empty" role="status">Loading transport requests…</p>
    );
  }

  const requestedIds = new Set(
    data.transportRequests.map((item) => item.appointment_id)
  );
  const eligibleAppointments = data.appointments.filter(
    (appointment) => appointment.can_modify === 1 && !requestedIds.has(appointment.id)
  );
  const hasSelection = eligibleAppointments.some(
    (appointment) => String(appointment.id) === appointmentId
  );

  return (
    <section aria-label="Patient transport">
      {notice && <p className="center-success" role="status">{notice}</p>}
      {error && <p className="center-error" role="alert">{error}</p>}

      <form className="center-form-container" onSubmit={submitRequest}>
        <div className="center-form-header">
          <h3>Request Scheduled Pickup</h3>
        </div>

        <div className="center-form-grid">
          <label>
            Confirmed Appointment
            <select
              value={hasSelection ? appointmentId : ""}
              onChange={(event) => setAppointmentId(event.target.value)}
              disabled={saving || eligibleAppointments.length === 0}
              required
            >
              <option value="">
                {eligibleAppointments.length
                  ? "Select an appointment"
                  : "No eligible appointments"}
              </option>
              {eligibleAppointments.map((appointment) => (
                <option key={appointment.id} value={appointment.id}>
                  {appointment.service_name} · {appointment.health_center_name} ·{" "}
                  {appointment.appointment_date} {appointment.start_time} PHT ·{" "}
                  {appointment.dependent_name || "Myself"}
                </option>
              ))}
            </select>
          </label>

          <label>
            Pickup Address
            <input
              value={address}
              onChange={(event) => setAddress(event.target.value)}
              maxLength={255}
              disabled={saving}
              required
            />
          </label>

          <label>
            Contact Number
            <input
              type="tel"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              maxLength={30}
              disabled={saving}
              required
            />
          </label>
        </div>

        <div className="center-form-actions">
          <button
            type="submit"
            className="add-center-button"
            disabled={saving || !hasSelection}
          >
            {saving ? "Submitting…" : "Submit Transport Request"}
          </button>
        </div>
      </form>

      {data.transportRequests.length === 0 ? (
        <p className="centers-empty">No transport requests yet.</p>
      ) : (
        <div className="health-center-grid">
          {data.transportRequests.map((item) => (
            <article className="health-center-card" key={item.id}>
              <h3>{item.service_name}</h3>
              <p className="center-detail">{item.health_center_name}</p>
              <p className="center-detail">
                Visit: {item.appointment_date} at {item.start_time} PHT
              </p>
              <p className="center-detail">Pickup address: {item.pickup_address}</p>
              <p className="center-detail">Contact: {item.contact_number}</p>
              <p className="center-detail">Status: {statusLabels[item.status]}</p>
              {item.pickup_at && (
                <p className="center-detail">Scheduled pickup: {item.pickup_at} PHT</p>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}