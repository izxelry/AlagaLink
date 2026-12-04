import { useEffect, useState } from "react";
import {
  Building2,
  MapPin,
  Phone,
  Plus,
  Search,
  Pencil,
  Trash2,
  X
} from "lucide-react";

import { visitApi } from "../api/visitApi";
import "./HealthCenters.css";

const endpoint = "health-centers";

const initialForm = {
  name: "",
  barangay: "",
  address: "",
  contact_number: "",
  status: "active"
};

const fields = [
  { name: "name", label: "Health Center Name", maxLength: 150, required: true },
  { name: "barangay", label: "Barangay", maxLength: 100, required: true },
  { name: "address", label: "Complete Address", maxLength: 255, required: true },
  { name: "contact_number", label: "Contact Number", maxLength: 30, type: "tel" }
];

export default function HealthCenters({ session }) {
  const token = session.token;
  const isAdmin = session.user.role === "admin";

  const [centers, setCenters] = useState(null);
  const [search, setSearch] = useState("");
  const [form, setForm] = useState(initialForm);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    visitApi(token, endpoint, {
      signal: controller.signal,
      cache: "no-store"
    })
      .then((rows) => {
        if (!controller.signal.aborted) setCenters(rows);
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(err.message);
      });

    return () => controller.abort();
  }, [token]);

  function openForm(center = null) {
    setEditingId(center?.id ?? null);
    setForm(center ? {
      name: center.name,
      barangay: center.barangay,
      address: center.address,
      contact_number: center.contact_number || "",
      status: center.status
    } : initialForm);
    setMessage("");
    setError("");
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setEditingId(null);
    setForm(initialForm);
  }

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  }

  async function saveCenter(event) {
    event.preventDefault();
    if (saving) return;

    setSaving(true);
    setError("");
    setMessage("");

    const isEditing = editingId !== null;

    try {
      const result = await visitApi(
        token,
        isEditing ? `${endpoint}/${editingId}` : endpoint,
        {
          method: isEditing ? "PUT" : "POST",
          body: JSON.stringify(form)
        }
      );

      closeForm();
      setMessage(result.message);
      setCenters(await visitApi(token, endpoint, { cache: "no-store" }));
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function deleteCenter(center) {
    if (saving || !window.confirm(`Remove ${center.name}?`)) return;

    setSaving(true);
    setError("");
    setMessage("");

    try {
      const result = await visitApi(token, `${endpoint}/${center.id}`, {
        method: "DELETE"
      });

      if (editingId === center.id) closeForm();
      setCenters((current) => current.filter((item) => item.id !== center.id));
      setMessage(result.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  const keyword = search.trim().toLowerCase();
  const filteredCenters = centers?.filter((center) =>
    [center.name, center.barangay, center.address].some(
      (value) => (value || "").toLowerCase().includes(keyword)
    )
  );

  return (
    <section className="health-centers-module" aria-label="Health centers">
      <div className="centers-toolbar">
        <div className="center-search">
          <Search size={20} aria-hidden="true" />
          <input
            type="search"
            aria-label="Search health centers"
            placeholder="Search health centers…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>

        {isAdmin && (
          <button
            type="button"
            className="add-center-button"
            onClick={() => openForm()}
            disabled={saving}
          >
            <Plus size={20} aria-hidden="true" />
            Add Health Center
          </button>
        )}
      </div>

      {message && <p className="center-success" role="status">{message}</p>}
      {error && <p className="center-error" role="alert">{error}</p>}

      {showForm && isAdmin && (
        <div className="center-form-container">
          <div className="center-form-header">
            <h2>{editingId === null ? "Add Health Center" : "Edit Health Center"}</h2>
            <button
              type="button"
              className="close-form-button"
              aria-label="Close form"
              onClick={closeForm}
              disabled={saving}
            >
              <X size={22} aria-hidden="true" />
            </button>
          </div>

          <form onSubmit={saveCenter}>
            <div className="center-form-grid">
              {fields.map(({ name, label, maxLength, required, type = "text" }) => (
                <label key={name}>
                  {label}
                  <input
                    type={type}
                    name={name}
                    value={form[name]}
                    maxLength={maxLength}
                    required={required}
                    onChange={handleChange}
                    disabled={saving}
                  />
                </label>
              ))}

              <label>
                Status
                <select
                  name="status"
                  value={form.status}
                  onChange={handleChange}
                  disabled={saving}
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </label>
            </div>

            <div className="center-form-actions">
              <button
                type="button"
                className="cancel-center-button"
                onClick={closeForm}
                disabled={saving}
              >
                Cancel
              </button>
              <button type="submit" className="add-center-button" disabled={saving}>
                {saving ? "Saving…" : editingId === null ? "Save Health Center" : "Update Health Center"}
              </button>
            </div>
          </form>
        </div>
      )}

      {centers === null && !error && (
        <p className="centers-empty" role="status">Loading health centers…</p>
      )}

      {filteredCenters?.length === 0 && (
        <p className="centers-empty">No health centers found.</p>
      )}

      {filteredCenters?.length > 0 && (
        <div className="health-center-grid">
          {filteredCenters.map((center) => (
            <article className="health-center-card" key={center.id}>
              <div className="center-card-top">
                <div className="center-icon">
                  <Building2 size={28} aria-hidden="true" />
                </div>
                <span className={`center-status ${center.status}`}>
                  {center.status}
                </span>
              </div>

              <h3>{center.name}</h3>
              <p className="center-barangay">Barangay {center.barangay}</p>

              <div className="center-detail">
                <MapPin size={18} aria-hidden="true" />
                <span>{center.address}</span>
              </div>

              <div className="center-detail">
                <Phone size={18} aria-hidden="true" />
                <span>{center.contact_number || "No contact number"}</span>
              </div>

              {isAdmin && (
                <div className="center-card-actions">
                  <button
                    type="button"
                    className="edit-center-button"
                    onClick={() => openForm(center)}
                    disabled={saving}
                  >
                    <Pencil size={16} aria-hidden="true" />
                    Edit
                  </button>
                  <button
                    type="button"
                    className="delete-center-button"
                    onClick={() => deleteCenter(center)}
                    disabled={saving}
                  >
                    <Trash2 size={16} aria-hidden="true" />
                    Delete
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}