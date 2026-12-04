import { useState } from "react";
import { HeartPulse, ArrowLeft } from "lucide-react";
import "./AuthPage.css";
import { API_BASE_URL } from "../api/config";

const API_URL = `${API_BASE_URL}/auth`;

function AuthPage({ onBack, onLogin }) {
  const [isRegister, setIsRegister] = useState(false);

  const [form, setForm] = useState({
    full_name: "",
    email: "",
    password: ""
  });

  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [loading, setLoading] = useState(false);

  function handleChange(event) {
    setForm({
      ...form,
      [event.target.name]: event.target.value
    });
  }

  function switchMode() {
    setIsRegister(!isRegister);
    setMessage("");
    setIsError(false);
    setForm({ full_name: "", email: "", password: "" });
  }

  async function handleSubmit(event) {
    event.preventDefault();

    setLoading(true);
    setMessage("");
    setIsError(false);

    try {
      const endpoint = isRegister ? "register" : "login";

      const response = await fetch(`${API_URL}/${endpoint}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(form)
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message);
      }

      if (isRegister) {
        setIsRegister(false);
        setMessage("Account created successfully. You can now sign in.");

        setForm({
          full_name: "",
          email: form.email,
          password: ""
        });
      } else {
        onLogin({
          token: data.token,
          user: data.user
        });
      }

    } catch (error) {
      setIsError(true);
      setMessage(error.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth-page">
      <button className="back-button" onClick={onBack}>
        <ArrowLeft size={18} />
        Back to Home
      </button>

      <div className="auth-card">
        <div className="auth-brand">
          <HeartPulse size={38} />
          <h1>AlagaLink</h1>
        </div>

        <h2>
          {isRegister ? "Create your account" : "Welcome back"}
        </h2>

        <p className="auth-description">
          {isRegister
            ? "Register as a Makati resident."
            : "Sign in to access your healthcare services."}
        </p>

        {message && (
          <div className={isError ? "auth-error" : "auth-success"}>
            {message}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          {isRegister && (
            <div className="form-group">
              <label htmlFor="full_name">Full Name</label>
              <input
                id="full_name"
                type="text"
                name="full_name"
                placeholder="Enter your full name"
                value={form.full_name}
                onChange={handleChange}
                maxLength={150}
                required
              />
            </div>
          )}

          <div className="form-group">
            <label htmlFor="email">Email Address</label>
            <input
              id="email"
              type="email"
              name="email"
              placeholder="Enter your email"
              value={form.email}
              onChange={handleChange}
              autoComplete="email"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              name="password"
              placeholder="Enter your password"
              value={form.password}
              onChange={handleChange}
              minLength={isRegister ? 8 : undefined}
              autoComplete={
                isRegister ? "new-password" : "current-password"
              }
              required
            />
          </div>

          <button
            type="submit"
            className="auth-button"
            disabled={loading}
          >
            {loading
              ? "Please wait..."
              : isRegister
                ? "Create Account"
                : "Sign In"}
          </button>
        </form>

        <p className="auth-switch">
          {isRegister
            ? "Already have an account?"
            : "Don't have an account?"}

          <button onClick={switchMode} disabled={loading}>
            {isRegister ? "Sign In" : "Register"}
          </button>
        </p>
      </div>
    </main>
  );
}

export default AuthPage;