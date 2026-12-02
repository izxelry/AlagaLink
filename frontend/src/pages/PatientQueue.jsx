import { useEffect, useState } from "react";
import { visitApi } from "../api/visitApi";
import "./HealthCenters.css";

const nextStatus = {
  waiting: { value: "called", label: "Call Patient" },
  called: { value: "served", label: "Mark Served" }
};

const labels = { waiting: "Waiting", called: "Called", served: "Served" };

export default function PatientQueue({ session }) {
  const token = session.token;
  const canManage = ["staff", "admin"].includes(session.user.role);
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    visitApi(token, "visit-queue", { signal: controller.signal })
      .then(setRows)
      .catch((error) => {
        if (!controller.signal.aborted) setError(error.message);
      });

    return () => controller.abort();
  }, [token]);

  async function updateQueue(id, status) {
    setBusy(true);
    setError("");

    try {
      if (id !== undefined) {
        await visitApi(token, `visit-queue/${id}`, {
          method: "PATCH",
          body: JSON.stringify({ status })
        });
      }

      setRows(await visitApi(token, "visit-queue"));
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-label="Patient queue">
      <div className="centers-toolbar">
        <button
          className="cancel-center-button"
          disabled={busy || (!rows && !error)}
          onClick={() => updateQueue()}
        >
          Refresh Queue
        </button>
      </div>

      {error && <p className="center-error" role="alert">{error}</p>}
      {!rows && !error && <p className="centers-empty">Loading queue…</p>}
      {rows?.length === 0 && <p className="centers-empty">No visits in today’s queue.</p>}

      <div className="health-center-grid">
        {rows?.map((row) => {
          const action = row.queue_status
            ? nextStatus[row.queue_status]
            : { value: "waiting", label: "Check In" };

          return (
            <article className="health-center-card" key={row.id}>
              <h3>{row.patient_name}</h3>
              <p className="center-detail">{row.service_name} · {row.health_center_name}</p>
              <p className="center-detail">Appointment: {row.start_time} PHT</p>
              <p className="center-detail">
                Status: {labels[row.queue_status] || "Awaiting Check-In"}
              </p>
              {canManage && action && (
                <button
                  className="add-center-button"
                  disabled={busy}
                  onClick={() => updateQueue(row.id, action.value)}
                >
                  {action.label}
                </button>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}