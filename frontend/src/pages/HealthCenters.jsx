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

import "./HealthCenters.css";

const API_URL = "http://localhost:5000/api/health-centers";

const initialForm = {
  name: "",
  barangay: "",
  address: "",
  contact_number: "",
  status: "active"
};

function HealthCenters({ session }) {
  const [centers, setCenters] = useState([]);
  const [search, setSearch] = useState("");
  const [form, setForm] = useState(initialForm);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const isAdmin = session.user.role === "admin";

  useEffect(() => {
    const controller = new AbortController();

    async function loadCenters() {
      try {
        const response = await fetch(API_URL, {
          headers: {
            Authorization: `Bearer ${session.token}`
          },
          signal: controller.signal
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message);
        }

        setCenters(data);

      } catch (error) {
        if (error.name !== "AbortError") {
          setError(error.message);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadCenters();

    return () => controller.abort();
  }, [session.token]);

  async function refreshCenters() {
    const response = await fetch(API_URL, {
      headers: {
        Authorization: `Bearer ${session.token}`
      }
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message);
    }

    setCenters(data);
  }

  function handleChange(event) {
    setForm({
      ...form,
      [event.target.name]: event.target.value
    });
  }

  function openAddForm() {
    setForm(initialForm);
    setEditingId(null);
    setShowForm(true);
    setError("");
    setMessage("");
  }

  function openEditForm(center) {
    setForm({
      name: center.name,
      barangay: center.barangay,
      address: center.address,
      contact_number: center.contact_number || "",
      status: center.status
    });

    setEditingId(center.id);
    setShowForm(true);
    setError("");
    setMessage("");
  }

  function closeForm() {
    setShowForm(false);
    setEditingId(null);
    setForm(initialForm);
  }

  async function handleSubmit(event) {
    event.preventDefault();

    setError("");
    setMessage("");
    setSaving(true);

    try {
      const url = editingId
        ? `${API_URL}/${editingId}`
        : API_URL;

      const response = await fetch(url, {
        method: editingId ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.token}`
        },
        body: JSON.stringify(form)
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message);
      }

      closeForm();
      setMessage(data.message);
      await refreshCenters();

    } catch (error) {
      setError(error.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(center) {
    const confirmed = window.confirm(
      `Are you sure you want to delete ${center.name}?`
    );

    if (!confirmed) return;

    setMessage("");
    setError("");
    setSaving(true);

    try {
      const response = await fetch(
        `${API_URL}/${center.id}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${session.token}`
          }
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message);
      }

      setMessage(data.message);
      await refreshCenters();

    } catch (error) {
      setError(error.message);
    } finally {
      setSaving(false);
    }
  }

  const filteredCenters = centers.filter((center) => {
    const keyword = search.trim().toLowerCase();

    return (
      center.name.toLowerCase().includes(keyword) ||
      center.barangay.toLowerCase().includes(keyword) ||
      center.address.toLowerCase().includes(keyword)
    );
  });

  return (
    <section className="health-centers-module">

      <div className="centers-toolbar">

        <div className="center-search">
          <Search size={20} />

          <input
            type="search"
            placeholder="Search health centers..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>

        {isAdmin && (
          <button
            className="add-center-button"
            onClick={openAddForm}
            disabled={saving}
          >
            <Plus size={20} />
            Add Health Center
          </button>
        )}

      </div>

      {message && (
        <div className="center-success">{message}</div>
      )}

      {error && (
        <div className="center-error">{error}</div>
      )}

      {showForm && isAdmin && (
        <div className="center-form-container">

          <div className="center-form-header">
            <h2>
              {editingId
                ? "Edit Health Center"
                : "Add Health Center"}
            </h2>

            <button
              className="close-form-button"
              onClick={closeForm}
              aria-label="Close form"
              disabled={saving}
            >
              <X size={22} />
            </button>
          </div>

          <form onSubmit={handleSubmit}>

            <div className="center-form-grid">

              <label>
                Health Center Name

                <input
                  name="name"
                  value={form.name}
                  onChange={handleChange}
                  maxLength={150}
                  required
                />
              </label>

              <label>
                Barangay

                <input
                  name="barangay"
                  value={form.barangay}
                  onChange={handleChange}
                  maxLength={100}
                  required
                />
              </label>

              <label>
                Complete Address

                <input
                  name="address"
                  value={form.address}
                  onChange={handleChange}
                  maxLength={255}
                  required
                />
              </label>

              <label>
                Contact Number

                <input
                  type="tel"
                  name="contact_number"
                  value={form.contact_number}
                  onChange={handleChange}
                  maxLength={30}
                />
              </label>

              <label>
                Status

                <select
                  name="status"
                  value={form.status}
                  onChange={handleChange}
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

              <button
                type="submit"
                className="add-center-button"
                disabled={saving}
              >
                {saving
                  ? "Saving..."
                  : editingId
                    ? "Update Health Center"
                    : "Save Health Center"}
              </button>

            </div>

          </form>

        </div>
      )}

      {loading ? (
        <p className="centers-empty">Loading health centers...</p>
      ) : filteredCenters.length === 0 ? (
        <p className="centers-empty">No health centers found.</p>
      ) : (
        <div className="health-center-grid">

          {filteredCenters.map((center) => (
            <article
              className="health-center-card"
              key={center.id}
            >

              <div className="center-card-top">

                <div className="center-icon">
                  <Building2 size={28} />
                </div>

                <span className={`center-status ${center.status}`}>
                  {center.status}
                </span>

              </div>

              <h3>{center.name}</h3>

              <p className="center-barangay">
                Barangay {center.barangay}
              </p>

              <div className="center-detail">
                <MapPin size={18} />
                <span>{center.address}</span>
              </div>

              <div className="center-detail">
                <Phone size={18} />
                <span>
                  {center.contact_number || "No contact number"}
                </span>
              </div>

              {isAdmin && (
                <div className="center-card-actions">

                  <button
                    className="edit-center-button"
                    onClick={() => openEditForm(center)}
                    disabled={saving}
                  >
                    <Pencil size={16} />
                    Edit
                  </button>

                  <button
                    className="delete-center-button"
                    onClick={() => handleDelete(center)}
                    disabled={saving}
                  >
                    <Trash2 size={16} />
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

export default HealthCenters;