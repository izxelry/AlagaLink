import { useEffect, useState } from "react";
import { visitApi } from "../api/visitApi";
import "./HealthCenters.css";
import "./VisitTools.css";

const roles = {
  resident: "Resident",
  staff: "Staff",
  transport_coordinator: "Transport Coordinator",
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

export function SystemSettings({ session }) {
  const token = session.token;
  const [notice, setNotice] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    visitApi(token, "portal-tools/settings", { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) {
          setNotice(data.booking_notice);
          setLoaded(true);
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) setError(error.message);
      });

    return () => controller.abort();
  }, [token]);

  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    setError("");

    try {
      const data = await visitApi(token, "portal-tools/settings", {
        method: "PATCH",
        body: JSON.stringify({ booking_notice: notice })
      });

      setNotice(data.booking_notice);
      setMessage(data.message);
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="center-form-container" onSubmit={save}>
      {message && <p className="center-success" role="status">{message}</p>}
      {error && <p className="center-error" role="alert">{error}</p>}
      {!loaded && !error && <p role="status">Loading settings…</p>}

      <div className="center-form-grid">
        <label>
          Resident Booking Notice
          <textarea
            rows={4}
            maxLength={500}
            value={notice}
            disabled={!loaded || busy}
            onChange={(event) => setNotice(event.target.value)}
            aria-describedby="booking-notice-help"
          />
        </label>
      </div>
      <p id="booking-notice-help" className="center-detail">
        Appears in Find a Health Visit. Leave it blank to clear the notice.
      </p>
      <div className="center-form-actions">
        <button type="submit" className="add-center-button" disabled={!loaded || busy}>
          {busy ? "Saving…" : "Save Settings"}
        </button>
      </div>
    </form>
  );
}