import { useEffect, useState } from "react";

import {
  HeartPulse,
  Building2,
  Plus,
  Pencil,
  Trash2,
  Search,
  X
} from "lucide-react";

import "./HealthCenters.css";
import "./HealthServices.css";
import { API_BASE_URL } from "../api/config";

const API_URL = API_BASE_URL;

const categories = {
  medical: "Medical Consultation",
  dental: "Dental Services",
  medicine_refill: "Medicine Refill Pickup",
  animal_bite_followup: "Animal Bite Follow-up"
};

const initialForm = {
  health_center_id: "",
  service_name: "",
  category: "medical",
  description: "",
  status: "active"
};

async function apiRequest(endpoint, token, options = {}) {
  const response = await fetch(`${API_URL}/${endpoint}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json"
    }
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Request failed.");
  }

  return data;
}

function HealthServices({ session }) {
  const [services, setServices] = useState([]);
  const [centers, setCenters] = useState([]);
  const [form, setForm] = useState(initialForm);

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const canManage = ["admin", "staff"].includes(
    session.user.role
  );

  useEffect(() => {
    let cancelled = false;

    async function loadData() {
      try {
        const [serviceData, centerData] = await Promise.all([
          apiRequest("health-services", session.token),
          apiRequest("health-centers", session.token)
        ]);

        if (!cancelled) {
          setServices(serviceData);
          setCenters(centerData);
        }

      } catch (error) {
        if (!cancelled) {
          setError(error.message);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadData();

    return () => {
      cancelled = true;
    };
  }, [session.token]);

  async function refreshServices() {
    const data = await apiRequest(
      "health-services",
      session.token
    );

    setServices(data);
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

  function openEditForm(service) {
    setForm({
      health_center_id: String(service.health_center_id),
      service_name: service.service_name,
      category: service.category,
      description: service.description || "",
      status: service.status
    });

    setEditingId(service.id);
    setShowForm(true);
    setError("");
    setMessage("");
  }

  function closeForm() {
    setForm(initialForm);
    setEditingId(null);
    setShowForm(false);
  }

  async function handleSubmit(event) {
    event.preventDefault();

    setSaving(true);
    setMessage("");
    setError("");

    try {
      const endpoint = editingId
        ? `health-services/${editingId}`
        : "health-services";

      const data = await apiRequest(
        endpoint,
        session.token,
        {
          method: editingId ? "PUT" : "POST",
          body: JSON.stringify(form)
        }
      );

      closeForm();
      setMessage(data.message);

      await refreshServices();

    } catch (error) {
      setError(error.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(service) {
    if (
      !window.confirm(
        `Are you sure you want to delete ${service.service_name}?`
      )
    ) {
      return;
    }

    setSaving(true);
    setError("");
    setMessage("");

    try {
      const data = await apiRequest(
        `health-services/${service.id}`,
        session.token,
        {
          method: "DELETE"
        }
      );

      setMessage(data.message);

      await refreshServices();

    } catch (error) {
      setError(error.message);
    } finally {
      setSaving(false);
    }
  }

  const filteredServices = services.filter((service) => {
    const keyword = search.trim().toLowerCase();

    const matchesSearch =
      service.service_name.toLowerCase().includes(keyword) ||
      service.health_center_name.toLowerCase().includes(keyword) ||
      service.barangay.toLowerCase().includes(keyword);

    const matchesCategory =
      !categoryFilter ||
      service.category === categoryFilter;

    return matchesSearch && matchesCategory;
  });

  const availableCenters = centers.filter(
    (center) =>
      center.status === "active" ||
      String(center.id) === form.health_center_id
  );

  return (
    <section className="health-services-module">

      <div className="centers-toolbar">

        <div className="center-search">
          <Search size={20} />

          <input
            type="search"
            placeholder="Search health services..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>

        <select
          className="service-filter"
          value={categoryFilter}
          onChange={(event) =>
            setCategoryFilter(event.target.value)
          }
        >
          <option value="">All Categories</option>

          {Object.entries(categories).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>

        {canManage && (
          <button
            className="add-center-button"
            onClick={openAddForm}
            disabled={saving}
          >
            <Plus size={20} />
            Add Health Service
          </button>
        )}

      </div>

      {message && (
        <div className="center-success">{message}</div>
      )}

      {error && (
        <div className="center-error">{error}</div>
      )}

      {showForm && canManage && (
        <div className="center-form-container">

          <div className="center-form-header">
            <h2>
              {editingId
                ? "Edit Health Service"
                : "Add Health Service"}
            </h2>

            <button
              className="close-form-button"
              onClick={closeForm}
              disabled={saving}
              aria-label="Close form"
            >
              <X size={22} />
            </button>
          </div>

          <form onSubmit={handleSubmit}>

            <div className="center-form-grid">

              <label>
                Health Center

                <select
                  name="health_center_id"
                  value={form.health_center_id}
                  onChange={handleChange}
                  required
                >
                  <option value="">Select Health Center</option>

                  {availableCenters.map((center) => (
                    <option key={center.id} value={center.id}>
                      {center.name}
                    </option>
                  ))}

                  {form.health_center_id &&
                    !availableCenters.some(
                      (center) =>
                        String(center.id) === form.health_center_id
                    ) && (
                      <option value={form.health_center_id}>
                        Current health center
                      </option>
                    )}
                </select>
              </label>

              <label>
                Service Name

                <input
                  name="service_name"
                  placeholder="Enter service name"
                  value={form.service_name}
                  onChange={handleChange}
                  maxLength={150}
                  required
                />
              </label>

              <label>
                Service Category

                <select
                  name="category"
                  value={form.category}
                  onChange={handleChange}
                >
                  {Object.entries(categories).map(
                    ([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    )
                  )}
                </select>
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

              <label className="service-description-field">
                Description

                <textarea
                  name="description"
                  rows={4}
                  placeholder="Describe the healthcare service"
                  value={form.description}
                  onChange={handleChange}
                  maxLength={2000}
                />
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
                    ? "Update Service"
                    : "Save Service"}
              </button>

            </div>

          </form>

        </div>
      )}

      {loading ? (
        <p className="centers-empty">
          Loading health services...
        </p>
      ) : filteredServices.length === 0 ? (
        <p className="centers-empty">
          No health services found.
        </p>
      ) : (
        <div className="health-center-grid">

          {filteredServices.map((service) => (
            <article
              className="health-center-card"
              key={service.id}
            >

              <div className="center-card-top">

                <div className="center-icon">
                  <HeartPulse size={28} />
                </div>

                <span className={`center-status ${service.status}`}>
                  {service.status}
                </span>

              </div>

              <span className="service-category">
                {categories[service.category]}
              </span>

              <h3>{service.service_name}</h3>

              <div className="center-detail">
                <Building2 size={18} />

                <span>
                  {service.health_center_name}
                  <br />
                  Barangay {service.barangay}
                </span>
              </div>

              <p className="service-description">
                {service.description ||
                  "No description available."}
              </p>

              {canManage && (
                <div className="center-card-actions">

                  <button
                    className="edit-center-button"
                    onClick={() => openEditForm(service)}
                    disabled={saving}
                  >
                    <Pencil size={16} />
                    Edit
                  </button>

                  <button
                    className="delete-center-button"
                    onClick={() => handleDelete(service)}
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

export default HealthServices;