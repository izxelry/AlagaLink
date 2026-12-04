import { useEffect, useState } from "react";
import "./HealthCenters.css";
import { API_BASE_URL } from "../api/config";

const API_URL = `${API_BASE_URL}/transport-requests`;

const labels = {
  pending: "Pending",
  approved: "Approved",
  declined: "Declined",
  needs_reconfirmation: "Needs Reconfirmation",
  cancelled: "Cancelled"
};

async function transportRequest(token, path, options = {}) {
  const response = await fetch(`${API_URL}/${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(options.body && { "Content-Type": "application/json" })
    }
  });

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(data?.message || `Transport request failed (${response.status}).`);
  }

  return data;
}

export default function TransportCoordination({ session, page }) {
  const token = session.token;
  const [rows, setRows] = useState(null);
  const [pickupTimes, setPickupTimes] = useState({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    transportRequest(token, "coordination", { signal: controller.signal })
      .then(setRows)
      .catch((error) => {
        if (!controller.signal.aborted) setError(error.message);
      });

    return () => controller.abort();
  }, [token]);

  async function review(row, decision) {
    setBusy(true);
    setMessage("");
    setError("");

    try {
      const data = await transportRequest(token, `${row.id}/review`, {
        method: "PATCH",
        body: JSON.stringify({
          decision,
          schedule_id: row.schedule_id,
          pickup_at: pickupTimes[row.id] || null
        })
      });

      setMessage(data.message);
    } catch (error) {
      setError(error.message);
    }

    try {
      setRows(await transportRequest(token, "coordination"));
      setPickupTimes({});
    } catch (error) {
      setError((current) => current || error.message);
    } finally {
      setBusy(false);
    }
  }

  const visible = rows?.filter((row) => {
    if (page === "Pickup Schedules") return row.status === "approved";
    if (page === "Reconfirmation Requests") {
      return row.status === "needs_reconfirmation" && Number(row.can_review) === 1;
    }
    return true;
  });

  return (
    <section aria-label={page}>
      {message && <p className="center-success" role="status">{message}</p>}
      {error && <p className="center-error" role="alert">{error}</p>}
      {!rows && !error && <p className="centers-empty">Loading transport requests…</p>}
      {visible?.length === 0 && <p className="centers-empty">No requests to display.</p>}

      <div className="health-center-grid">
        {visible?.map((row) => {
          const canReview = Number(row.can_review) === 1 &&
            ["pending", "needs_reconfirmation"].includes(row.status);

          return (
            <article className="health-center-card" key={row.id}>
              <h3>{row.patient_name}</h3>
              <p className="center-detail">{row.health_center_name}</p>
              <p className="center-detail">Visit: {row.visit_at.replace("T", " ")} PHT</p>
              <p className="center-detail">Pickup address: {row.pickup_address}</p>
              <p className="center-detail">Contact: {row.contact_number}</p>
              <p className="center-detail">Status: {labels[row.status]}</p>
              {row.pickup_at && <p className="center-detail">Pickup: {row.pickup_at} PHT</p>}

              {canReview && (
                <form
                  className="center-form-grid"
                  onSubmit={(event) => {
                    event.preventDefault();
                    review(row, "approved");
                  }}
                >
                  <label>
                    Pickup Date and Time (PHT)
                    <input
                      type="datetime-local"
                      value={pickupTimes[row.id] || ""}
                      max={row.visit_at}
                      disabled={busy}
                      onChange={(event) => {
                        const value = event.target.value;
                        setPickupTimes((current) => ({ ...current, [row.id]: value }));
                      }}
                      required
                    />
                  </label>

                  <div className="center-form-actions">
                    <button type="submit" className="add-center-button" disabled={busy}>
                      {row.status === "needs_reconfirmation" ? "Confirm New Pickup" : "Approve"}
                    </button>
                    <button
                      type="button"
                      className="cancel-center-button"
                      disabled={busy}
                      onClick={() => review(row, "declined")}
                    >
                      Decline
                    </button>
                  </div>
                </form>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}