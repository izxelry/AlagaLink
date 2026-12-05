import { useEffect, useState } from "react";
import {
  Download,
  Globe,
  Moon,
  RotateCcw,
  Save,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  Trash2
} from "lucide-react";
import { visitApi } from "../api/visitApi";
import { applyTheme, getThemePreference, saveThemePreference } from "../theme";
import "./HealthCenters.css";
import "./VisitTools.css";
import "./AdminTools.css";

const roles = {
  resident: "Resident",
  staff: "Staff",
  admin: "Administrator"
};

export function UserManagement({ session }) {
  const token = session.token;
  const [users, setUsers] = useState(null);
  const [drafts, setDrafts] = useState({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    visitApi(token, "portal-tools/users", { signal: controller.signal })
      .then((rows) => {
        if (!controller.signal.aborted) setUsers(rows);
      })
      .catch((error) => {
        if (!controller.signal.aborted) setError(error.message);
      });

    return () => controller.abort();
  }, [token]);

  async function saveRole(user) {
    const role = drafts[user.id];

    if (!role || role === user.role) return;
    if (!window.confirm(`Change ${user.full_name}'s role to ${roles[role]}?`)) return;

    setBusy(true);
    setMessage("");
    setError("");

    try {
      const result = await visitApi(token, `portal-tools/users/${user.id}/role`, {
        method: "PATCH",
        body: JSON.stringify({ role })
      });

      setUsers((current) => current.map((item) =>
        item.id === user.id ? { ...item, role } : item
      ));
      setMessage(`${result.message} Ask the user to sign out and back in to refresh their menu.`);
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-label="User management">
      {message && <p className="center-success" role="status">{message}</p>}
      {error && <p className="center-error" role="alert">{error}</p>}
      {!users && !error && <p className="centers-empty">Loading users…</p>}

      {users && (
        <div className="visit-panel visit-table-wrap" tabIndex={0} aria-label="User accounts">
          <table className="visit-table">
            <caption>{users.length} accounts</caption>
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Email</th>
                <th scope="col">Role</th>
                <th scope="col">Action</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => {
                const selectedRole = drafts[user.id] || user.role;
                const isSelf = session.user?.id === user.id;

                return (
                  <tr key={user.id}>
                    <th scope="row">{user.full_name}</th>
                    <td>{user.email}</td>
                    <td>
                      {isSelf ? roles[user.role] : (
                        <select
                          value={selectedRole}
                          disabled={busy}
                          aria-label={`Role for ${user.full_name}`}
                          onChange={(event) => {
                            const value = event.target.value;
                            setDrafts((current) => ({ ...current, [user.id]: value }));
                          }}
                        >
                          {Object.entries(roles).map(([role, label]) => (
                            <option key={role} value={role}>{label}</option>
                          ))}
                        </select>
                      )}
                    </td>
                    <td>
                      {!isSelf && (
                        <button
                          type="button"
                          className="add-center-button"
                          disabled={busy || selectedRole === user.role}
                          onClick={() => saveRole(user)}
                        >
                          Save Role
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

const defaultSettings = {
  site_name: "AlagaLink",
  support_email: "support@alagalink.ph",
  support_phone: "(02) 8870-1600",
  booking_notice: "",
  allow_registration: true,
  require_dependent_approval: true,
  maintenance_mode: false,
  max_active_bookings_per_resident: 3,
  default_theme: "light",
  updated_at: null
};

export function SystemSettings({ session, defaultTheme }) {
  const token = session.token;
  const [form, setForm] = useState(defaultSettings);
  const [theme, setTheme] = useState(getThemePreference);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    visitApi(token, "portal-tools/settings", { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) {
          setForm({ ...defaultSettings, ...data });
          setLoaded(true);
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(err.message);
      });

    return () => controller.abort();
  }, [token]);

  function handleThemeSelect(mode) {
    setTheme(mode);
    setError("");
    try {
      saveThemePreference(mode, defaultTheme);
      setMessage(mode === "default" ? "This browser now uses the portal default." : "Appearance saved for this browser.");
    } catch {
      setMessage("Appearance applied for this session. Browser storage is unavailable.");
    }
  }

  function updateField(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function toggleField(field) {
    setForm((current) => ({ ...current, [field]: !current[field] }));
  }

  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    setError("");

    try {
      const data = await visitApi(token, "portal-tools/settings", {
        method: "PATCH",
        body: JSON.stringify({
          site_name: form.site_name,
          support_email: form.support_email,
          support_phone: form.support_phone,
          booking_notice: form.booking_notice,
          allow_registration: form.allow_registration,
          require_dependent_approval: form.require_dependent_approval,
          maintenance_mode: form.maintenance_mode,
          max_active_bookings_per_resident: Number(form.max_active_bookings_per_resident),
          default_theme: form.default_theme
        })
      });

      setForm({ ...defaultSettings, ...data });
      applyTheme(data.default_theme);
      setMessage(data.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function reloadSettings() {
    setBusy(true);
    setMessage("");
    setError("");
    try {
      const data = await visitApi(token, "portal-tools/settings");
      setForm({ ...defaultSettings, ...data });
      applyTheme(data.default_theme);
      setMessage("Reloaded saved settings from database.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function resetToDefaults() {
    if (!window.confirm("Reset all system settings back to their default values?")) return;
    setBusy(true);
    setMessage("");
    setError("");
    try {
      const data = await visitApi(token, "portal-tools/settings/reset", {
        method: "POST"
      });
      setForm({ ...defaultSettings, ...data });
      applyTheme(data.default_theme);
      setMessage(data.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function exportJson() {
    const blob = new Blob([JSON.stringify(form, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "alagalink-settings.json";
    link.click();
    URL.revokeObjectURL(url);
    setMessage("Exported current settings to alagalink-settings.json.");
    setError("");
  }

  const toggles = [
    {
      key: "allow_registration",
      title: "Allow New Resident Registration",
      desc: "Permit new residents to sign up on the login page."
    },
    {
      key: "require_dependent_approval",
      title: "Require Dependent Verification",
      desc: "Hold newly added dependents in pending status until reviewed by staff or admin."
    },
    {
      key: "maintenance_mode",
      title: "Maintenance Mode",
      desc: "Display maintenance state for scheduled system updates.",
      danger: true
    }
  ];

  return (
    <form className="settings-shell" onSubmit={save}>
      {message && <p className="center-success" role="status">{message}</p>}
      {error && <p className="center-error" role="alert">{error}</p>}
      {!loaded && !error && <p role="status">Loading settings…</p>}

      <section className="settings-card" aria-label="Appearance settings">
        <div className="settings-card-header">
          <div>
            <h3 className="settings-card-title">
              <Sun size={18} aria-hidden="true" />
              Appearance & Theme
            </h3>
            <p className="settings-card-subtitle">
              Choose an appearance for this browser and set the default for all accounts and visitors.
            </p>
          </div>
        </div>

        <div className="theme-switcher">
          <button
            type="button"
            className={`theme-option ${theme === "light" ? "active" : ""}`}
            aria-pressed={theme === "light"}
            onClick={() => handleThemeSelect("light")}
            disabled={busy}
          >
            <Sun size={20} aria-hidden="true" />
            <div>
              <strong>Light Mode</strong>
              <span>Bright, clean clinical workspace</span>
            </div>
          </button>

          <button
            type="button"
            className={`theme-option ${theme === "dark" ? "active" : ""}`}
            aria-pressed={theme === "dark"}
            onClick={() => handleThemeSelect("dark")}
            disabled={busy}
          >
            <Moon size={20} aria-hidden="true" />
            <div>
              <strong>Dark Mode</strong>
              <span>Low-glare interface for night shifts</span>
            </div>
          </button>

          <button
            type="button"
            className={`theme-option ${theme === "default" ? "active" : ""}`}
            aria-pressed={theme === "default"}
            onClick={() => handleThemeSelect("default")}
            disabled={busy}
          >
            <div>
              <strong>Use Portal Default</strong>
              <span>Follow the saved portal theme</span>
            </div>
          </button>
        </div>

        <div className="center-form-grid portal-theme-setting">
          <label>
            Portal Default Theme
            <select
              value={form.default_theme}
              disabled={!loaded || busy}
              onChange={(event) => updateField("default_theme", event.target.value)}
            >
              <option value="light">Light mode</option>
              <option value="dark">Dark mode</option>
            </select>
          </label>
        </div>
      </section>

      <section className="settings-card" aria-label="General portal settings">
        <div className="settings-card-header">
          <div>
            <h3 className="settings-card-title">
              <Globe size={18} aria-hidden="true" />
              General Portal Information
            </h3>
            <p className="settings-card-subtitle">
              Configure branding and public support contact details.
            </p>
          </div>
        </div>

        <div className="center-form-grid">
          <label>
            Portal Name
            <input
              type="text"
              maxLength={120}
              required
              value={form.site_name}
              disabled={!loaded || busy}
              onChange={(event) => updateField("site_name", event.target.value)}
            />
          </label>

          <label>
            Support Email
            <input
              type="email"
              maxLength={255}
              value={form.support_email}
              disabled={!loaded || busy}
              onChange={(event) => updateField("support_email", event.target.value)}
            />
          </label>

          <label>
            Support Hotline
            <input
              type="tel"
              maxLength={30}
              value={form.support_phone}
              disabled={!loaded || busy}
              onChange={(event) => updateField("support_phone", event.target.value)}
            />
          </label>

          <label>
            Max Active Bookings per Resident
            <input
              type="number"
              min={1}
              max={20}
              required
              value={form.max_active_bookings_per_resident}
              disabled={!loaded || busy}
              onChange={(event) => updateField("max_active_bookings_per_resident", event.target.value)}
            />
          </label>
        </div>
      </section>

      <section className="settings-card" aria-label="Operations and access controls">
        <div className="settings-card-header">
          <div>
            <h3 className="settings-card-title">
              <ShieldCheck size={18} aria-hidden="true" />
              Operations & Access Controls
            </h3>
            <p className="settings-card-subtitle">
              Enable or pause portal features across resident and staff workflows.
            </p>
          </div>
        </div>

        <div className="settings-toggle-list">
          {toggles.map((item) => {
            const isOn = Boolean(form[item.key]);
            return (
              <div className="settings-toggle-row" key={item.key}>
                <div className="settings-toggle-info">
                  <strong>{item.title}</strong>
                  <span>{item.desc}</span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={isOn}
                  aria-label={item.title}
                  className={`toggle-pill ${isOn ? "on" : ""} ${item.danger ? "danger" : ""}`}
                  disabled={!loaded || busy}
                  onClick={() => toggleField(item.key)}
                >
                  <span className="toggle-knob" />
                </button>
              </div>
            );
          })}
        </div>
      </section>

      <section className="settings-card" aria-label="Resident booking notice">
        <div className="settings-card-header">
          <div>
            <h3 className="settings-card-title">
              <SlidersHorizontal size={18} aria-hidden="true" />
              Resident Booking Notice
            </h3>
            <p className="settings-card-subtitle">
              Appears in Find a Health Visit. Leave it blank to clear the notice.
            </p>
          </div>
          <button
            type="button"
            className="settings-secondary-btn"
            disabled={!loaded || busy || !form.booking_notice}
            onClick={() => updateField("booking_notice", "")}
          >
            <Trash2 size={15} aria-hidden="true" />
            Clear Notice
          </button>
        </div>

        <div className="center-form-grid">
          <label>
            Announcement Message ({form.booking_notice.length}/500)
            <textarea
              rows={3}
              maxLength={500}
              placeholder="e.g. Please arrive 15 minutes before your scheduled appointment and bring your Makati Yellow Card."
              value={form.booking_notice}
              disabled={!loaded || busy}
              onChange={(event) => updateField("booking_notice", event.target.value)}
            />
          </label>
        </div>
      </section>

      <div className="settings-actions-bar">
        <div className="settings-actions-group">
          <button
            type="button"
            className="settings-secondary-btn"
            onClick={reloadSettings}
            disabled={!loaded || busy}
          >
            <RotateCcw size={16} aria-hidden="true" />
            Discard Changes
          </button>
          <button
            type="button"
            className="settings-secondary-btn"
            onClick={exportJson}
            disabled={!loaded || busy}
          >
            <Download size={16} aria-hidden="true" />
            Export JSON
          </button>
          <button
            type="button"
            className="settings-secondary-btn danger"
            onClick={resetToDefaults}
            disabled={!loaded || busy}
          >
            <Trash2 size={16} aria-hidden="true" />
            Reset to Defaults
          </button>
        </div>

        <button type="submit" className="add-center-button" disabled={!loaded || busy}>
          <Save size={16} aria-hidden="true" />
          {busy ? "Saving…" : "Save All Settings"}
        </button>
      </div>
    </form>
  );
}
