import { useEffect, useState } from "react";
import { visitApi } from "../api/visitApi";
import "./HealthCenters.css";

const labels = {
  pending: "Pending",
  ready: "Ready for Pickup",
  collected: "Collected"
};

export default function MedicineRefills({ session }) {
  const token = session.token;
  const canManage = ["staff", "admin"].includes(session.user.role);
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    visitApi(token, "medicine-refills", { signal: controller.signal })
      .then(setRows)
      .catch((error) => {
        if (!controller.signal.aborted) setError(error.message);
      });

    return () => controller.abort();
  }, [token]);

  async function updateRefill(id, status) {
    setBusy(true);
    setError("");

    try {
      if (id !== undefined) {
        await visitApi(token, `medicine-refills/${id}`, {
          method: "PATCH",
          body: JSON.stringify({ status })
        });
      }

      setRows(await visitApi(token, "medicine-refills"));
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-label="Medicine refills">
      <div className="centers-toolbar">
        <button
          className="cancel-center-button"
          disabled={busy || (!rows && !error)}
          onClick={() => updateRefill()}
        >
          Refresh Refills
        </button>
      </div>

      {error && <p className="center-error" role="alert">{error}</p>}
      {!rows && !error && <p className="centers-empty">Loading refills…</p>}
      {rows?.length === 0 && <p className="centers-empty">No refill pickups to display.</p>}

      <div className="health-center-grid">
        {rows?.map((row) => (
          <article className="health-center-card" key={row.id}>
            <h3>{row.service_name}</h3>
            <p className="center-detail">{row.patient_name} · {row.health_center_name}</p>
            <p className="center-detail">Visit date: {row.appointment_date}</p>
            <p className="center-detail">
              Status: {row.appointment_status === "cancelled" ? "Appointment Cancelled" : labels[row.refill_status]}
            </p>
            {canManage && row.appointment_status !== "cancelled" && row.refill_status !== "collected" && (
              <button
                className="add-center-button"
                disabled={busy}
                onClick={() => updateRefill(
                  row.id,
                  row.refill_status === "pending" ? "ready" : "collected"
                )}
              >
                {row.refill_status === "pending" ? "Mark Ready for Pickup" : "Mark Collected"}
              </button>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}