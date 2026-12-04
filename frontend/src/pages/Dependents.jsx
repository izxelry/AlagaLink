import { useEffect, useState } from "react";
import "./HealthCenters.css";
import { API_BASE_URL } from "../api/config";

const API_URL = `${API_BASE_URL}/dependents`;

const emptyForm = {
  resident_id: "",
  full_name: "",
  relationship: "",
  yellow_card_reference: ""
};

async function request(token, path = "", options = {}) {
  const response = await fetch(`${API_URL}${path}`, {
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

export default function Dependents({ session }) {
  const canReview = ["admin", "staff"].includes(session.user.role);
  const token = session.token;

  const [records, setRecords] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    request(token, "", { signal: controller.signal })
      .then(setRecords)
      .catch((error) => {
        if (!controller.signal.aborted) {
          setError(error.message);
          setRecords([]);
        }
      });

    return () => controller.abort();
  }, [token]);

  function openForm(record = null) {
    setEditing(record);
    setForm(record ? {
      resident_id: String(record.resident_id),
      full_name: record.full_name,
      relationship: record.relationship,
      yellow_card_reference: record.yellow_card_reference
    } : emptyForm);
    setNotice("");
    setError("");
    setShowForm(true);
  }

  function updateField(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  }

  async function reload() {
    setBusy(true);
    setError("");

    try {
      setRecords(await request(token));
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function changeRecord(path, options, closeForm = false) {
    setBusy(true);
    setNotice("");
    setError("");

    try {
      const result = await request(token, path, options);
      setNotice(result.message);
      if (closeForm) setShowForm(false);
      setRecords(await request(token));
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }

  function save(event) {
    event.preventDefault();

    changeRecord(editing ? `/${editing.id}` : "", {
      method: editing ? "PUT" : "POST",
      body: JSON.stringify({
        ...form,
        revision: editing?.revision
      })
    }, true);
  }

  function review(record, status) {
    changeRecord(`/${record.id}/review`, {
      method: "PATCH",
      body: JSON.stringify({ status, revision: record.revision })
    });
  }

  function remove(record) {
    if (window.confirm(`Remove ${record.full_name}'s dependent record?`)) {
      changeRecord(`/${record.id}?revision=${record.revision}`, {
        method: "DELETE"
      });
    }
  }

  return (
    <section aria-label="Dependent records">
      <div className="centers-toolbar">
        <button
          className="add-center-button"
          onClick={() => openForm()}
          disabled={busy}
        >
          Add Dependent
        </button>
        <button className="cancel-center-button" onClick={reload} disabled={busy}>
          Reload List
        </button>
      </div>

      {notice && <p className="center-success" role="status">{notice}</p>}
      {error && <p className="center-error" role="alert">{error}</p>}

      {showForm && (
        <form className="center-form-container" onSubmit={save}>
          <div className="center-form-header">
            <h3>{editing ? "Edit Dependent" : "Add Dependent"}</h3>
          </div>

          <div className="center-form-grid">
            {canReview && !editing && (
              <label>
                Resident Account ID
                <input
                  type="number"
                  name="resident_id"
                  min="1"
                  step="1"
                  value={form.resident_id}
                  onChange={updateField}
                  required
                />
              </label>
            )}

            <label>
              Dependent Full Name
              <input
                name="full_name"
                value={form.full_name}
                onChange={updateField}
                maxLength={150}
                required
              />
            </label>

            <label>
              Relationship to Resident
              <input
                name="relationship"
                value={form.relationship}
                onChange={updateField}
                maxLength={50}
                placeholder="e.g. Child"
                required
              />
            </label>

            <label>
              Yellow Card Reference
              <input
                name="yellow_card_reference"
                value={form.yellow_card_reference}
                onChange={updateField}
                maxLength={80}
                placeholder="e.g. DEMO-YC-001"
                required
              />
            </label>
          </div>

          <div className="center-form-actions">
            <button
              type="button"
              className="cancel-center-button"
              onClick={() => setShowForm(false)}
              disabled={busy}
            >
              Cancel
            </button>
            <button type="submit" className="add-center-button" disabled={busy}>
              {editing ? "Save and Send for Review" : "Submit for Review"}
            </button>
          </div>
        </form>
      )}

      {records === null && <p className="centers-empty">Loading dependents…</p>}
      {records?.length === 0 && !error && (
        <p className="centers-empty">No dependent records yet.</p>
      )}

      <div className="health-center-grid">
        {records?.map((record) => (
          <article className="health-center-card" key={record.id}>
            <h3>{record.full_name}</h3>
            <p className="center-detail">{record.relationship}</p>
            <p className="center-detail">
              Yellow Card reference: {record.yellow_card_reference}
            </p>
            {canReview && (
              <p className="center-detail">
                Resident: {record.resident_name} (ID {record.resident_id})
              </p>
            )}
            <p className="center-detail">Status: {record.status}</p>

            <div className="center-card-actions">
              <button
                className="edit-center-button"
                onClick={() => openForm(record)}
                disabled={busy}
              >
                Edit
              </button>
              <button
                className="delete-center-button"
                onClick={() => remove(record)}
                disabled={busy}
              >
                Remove
              </button>
            </div>

            {canReview && record.status === "pending" && (
              <div className="center-form-actions">
                <button
                  className="add-center-button"
                  onClick={() => review(record, "approved")}
                  disabled={busy}
                >
                  Approve
                </button>
                <button
                  className="cancel-center-button"
                  onClick={() => review(record, "rejected")}
                  disabled={busy}
                >
                  Reject
                </button>
              </div>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}