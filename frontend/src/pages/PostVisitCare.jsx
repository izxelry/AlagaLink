import { useEffect, useState } from "react";
import { visitApi } from "../api/visitApi";
import "./HealthCenters.css";

const emptyForm = {
  appointment_id: "",
  kind: "follow_up",
  follow_up_date: "",
  referral_center_id: "",
  instructions: ""
};

export default function PostVisitCare({ session }) {
  const token = session.token;
  const canManage = ["staff", "admin"].includes(session.user.role);
  const [data, setData] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const options = { signal: controller.signal };

    Promise.all([
      visitApi(token, "post-visit-care", options),
      canManage
        ? visitApi(token, "post-visit-care/options", options)
        : Promise.resolve({ visits: [], centers: [] })
    ])
      .then(([records, choices]) => setData({ records, ...choices }))
      .catch((error) => {
        if (!controller.signal.aborted) setError(error.message);
      });

    return () => controller.abort();
  }, [token, canManage]);

  function updateField(event) {
    const { name, value } = event.target;
    setForm((current) => ({
      ...current,
      [name]: value,
      ...(name === "appointment_id" && { referral_center_id: "" })
    }));
  }

  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    setError("");

    try {
      const result = await visitApi(token, "post-visit-care", {
        method: "POST",
        body: JSON.stringify({
          ...form,
          appointment_id: Number(form.appointment_id),
          referral_center_id: form.kind === "referral"
            ? Number(form.referral_center_id)
            : null
        })
      });

      setMessage(result.message);
      setForm(emptyForm);
      const records = await visitApi(token, "post-visit-care");
      setData((current) => ({ ...current, records }));
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }

  const currentVisit = data?.visits.find(
    (visit) => String(visit.id) === form.appointment_id
  );
  const referralCenters = data?.centers.filter(
    (center) => center.id !== currentVisit?.health_center_id
  );

  return (
    <section aria-label="Post-visit care">
      {message && <p className="center-success" role="status">{message}</p>}
      {error && <p className="center-error" role="alert">{error}</p>}
      {!data && !error && <p className="centers-empty">Loading post-visit records…</p>}

      {canManage && data && (
        <form className="center-form-container" onSubmit={save}>
          <div className="center-form-header">
            <h3>Record Follow-up or Referral</h3>
          </div>

          <fieldset disabled={busy} style={{ border: 0, minWidth: 0 }}>
            <div className="center-form-grid">
              <label>
                Completed Visit
                <select
                  name="appointment_id"
                  value={form.appointment_id}
                  onChange={updateField}
                  required
                >
                  <option value="">
                    {data.visits.length ? "Select a completed visit" : "No completed visits"}
                  </option>
                  {data.visits.map((visit) => (
                    <option key={visit.id} value={visit.id}>
                      {visit.patient_name} · {visit.service_name} ·{" "}
                      {visit.health_center_name} · {visit.appointment_date}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Next Step
                <select name="kind" value={form.kind} onChange={updateField}>
                  <option value="follow_up">Follow-up</option>
                  <option value="referral">Referral</option>
                </select>
              </label>

              {form.kind === "follow_up" ? (
                <label>
                  Follow-up Date
                  <input
                    type="date"
                    name="follow_up_date"
                    value={form.follow_up_date}
                    onChange={updateField}
                    required
                  />
                </label>
              ) : (
                <label>
                  Referral Center
                  <select
                    name="referral_center_id"
                    value={form.referral_center_id}
                    onChange={updateField}
                    required
                  >
                    <option value="">Select another health center</option>
                    {referralCenters.map((center) => (
                      <option key={center.id} value={center.id}>{center.name}</option>
                    ))}
                  </select>
                </label>
              )}

              <label>
                Instructions for the Resident
                <input
                  name="instructions"
                  value={form.instructions}
                  onChange={updateField}
                  maxLength={500}
                  required
                />
              </label>
            </div>

            <div className="center-form-actions">
              <button type="submit" className="add-center-button" disabled={!currentVisit}>
                {busy ? "Saving…" : "Save Record"}
              </button>
            </div>
          </fieldset>
        </form>
      )}

      {data?.records.length === 0 && <p className="centers-empty">No follow-ups or referrals yet.</p>}

      <div className="health-center-grid">
        {data?.records.map((record) => (
          <article className="health-center-card" key={record.id}>
            <h3>{record.kind === "follow_up" ? "Follow-up" : "Referral"}</h3>
            <p className="center-detail">{record.patient_name} · {record.service_name}</p>
            <p className="center-detail">
              Completed visit: {record.health_center_name} · {record.appointment_date}
            </p>
            {record.follow_up_date && (
              <p className="center-detail">Follow-up date: {record.follow_up_date}</p>
            )}
            {record.referral_center_name && (
              <p className="center-detail">Referred to: {record.referral_center_name}</p>
            )}
            <p className="center-detail">{record.instructions}</p>
          </article>
        ))}
      </div>
    </section>
  );
}