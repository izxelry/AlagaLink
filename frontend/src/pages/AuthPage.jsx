import { useState } from "react";
import { HeartPulse, ArrowLeft } from "lucide-react";
import "./AuthPage.css";
import { API_BASE_URL } from "../api/config";

const API_URL = `${API_BASE_URL}/auth`;

function AuthPage({ onBack, onLogin }) {
  const [mode, setMode] = useState("login"); // "login" | "register" | "forgot" | "reset"

  const [form, setForm] = useState({
    full_name: "",
    email: "",
    password: "",
    code: "",
    confirmPassword: ""
  });

  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [issuedResetCode, setIssuedResetCode] = useState("");
  const [loading, setLoading] = useState(false);

  const isRegister = mode === "register";
  const isForgot = mode === "forgot";
  const isReset = mode === "reset";

  function handleChange(event) {
    setForm({
      ...form,
      [event.target.name]: event.target.value
    });
  }

  function switchMode(nextMode) {
    setMode(nextMode);
    setMessage("");
    setIsError(false);
    setIssuedResetCode("");
    setForm((prev) => ({
      full_name: "",
      email: nextMode === "forgot" || nextMode === "reset" ? prev.email : "",
      password: "",
      code: "",
      confirmPassword: ""
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();

    setLoading(true);
    setMessage("");
    setIsError(false);

    try {
      if (isReset && form.password !== form.confirmPassword) {
        throw new Error("Passwords do not match.");
      }

      let endpoint = "login";
      let payload = { email: form.email, password: form.password };

      if (isRegister) {
        endpoint = "register";
        payload = {
          full_name: form.full_name,
          email: form.email,
          password: form.password
        };
      } else if (isForgot) {
        endpoint = "forgot-password";
        payload = { email: form.email };
      } else if (isReset) {
        endpoint = "reset-password";
        payload = {
          email: form.email,
          code: form.code,
          newPassword: form.password
        };
      }

      const response = await fetch(`${API_URL}/${endpoint}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(payload)
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message);
      }

      if (isRegister) {
        setMode("login");
        setMessage("Account created successfully. You can now sign in.");
        setForm({
          full_name: "",
          email: form.email,
          password: "",
          code: "",
          confirmPassword: ""
        });
      } else if (isForgot) {
        setMode("reset");
        setIssuedResetCode(data.resetCode || "");
        setMessage(data.message);
        setForm((prev) => ({
          ...prev,
          password: "",
          code: "",
          confirmPassword: ""
        }));
      } else if (isReset) {
        setMode("login");
        setIssuedResetCode("");
        setMessage(data.message);
        setForm({
          full_name: "",
          email: form.email,
          password: "",
          code: "",
          confirmPassword: ""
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

  const heading = isRegister
    ? "Create your account"
    : isForgot
      ? "Forgot password"
      : isReset
        ? "Reset your password"
        : "Welcome back";

  const description = isRegister
    ? "Register as a Makati resident."
    : isForgot
      ? "Enter your registered email address to receive a 6-digit reset code."
      : isReset
        ? "Enter the 6-digit reset code and choose a new password."
        : "Sign in to access your healthcare services.";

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

        <h2>{heading}</h2>

        <p className="auth-description">{description}</p>

        {message && (
          <div className={isError ? "auth-error" : "auth-success"}>
            {message}
          </div>
        )}

        {isReset && issuedResetCode && (
          <div className="auth-info">
            Your verification code: <strong>{issuedResetCode}</strong>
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

          {isReset && (
            <div className="form-group">
              <label htmlFor="code">6-Digit Reset Code</label>
              <input
                id="code"
                type="text"
                name="code"
                inputMode="numeric"
                pattern="\d{6}"
                maxLength={6}
                placeholder="Enter 6-digit code"
                value={form.code}
                onChange={handleChange}
                required
              />
            </div>
          )}

          {!isForgot && (
            <div className="form-group">
              <div className="form-label-row">
                <label htmlFor="password">
                  {isReset ? "New Password" : "Password"}
                </label>
                {mode === "login" && (
                  <button
                    type="button"
                    className="forgot-link"
                    onClick={() => switchMode("forgot")}
                    disabled={loading}
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <input
                id="password"
                type="password"
                name="password"
                placeholder={isReset ? "Enter new password" : "Enter your password"}
                value={form.password}
                onChange={handleChange}
                minLength={isRegister || isReset ? 8 : undefined}
                autoComplete={
                  isRegister || isReset ? "new-password" : "current-password"
                }
                required
              />
            </div>
          )}

          {isReset && (
            <div className="form-group">
              <label htmlFor="confirmPassword">Confirm New Password</label>
              <input
                id="confirmPassword"
                type="password"
                name="confirmPassword"
                placeholder="Confirm new password"
                value={form.confirmPassword}
                onChange={handleChange}
                minLength={8}
                autoComplete="new-password"
                required
              />
            </div>
          )}

          <button
            type="submit"
            className="auth-button"
            disabled={loading}
          >
            {loading
              ? "Please wait..."
              : isRegister
                ? "Create Account"
                : isForgot
                  ? "Send Reset Code"
                  : isReset
                    ? "Reset Password"
                    : "Sign In"}
          </button>
        </form>

        <p className="auth-switch">
          {isForgot || isReset ? (
            <>
              Remembered your password?
              <button
                type="button"
                onClick={() => switchMode("login")}
                disabled={loading}
              >
                Sign In
              </button>
            </>
          ) : (
            <>
              {isRegister
                ? "Already have an account?"
                : "Don't have an account?"}
              <button
                type="button"
                onClick={() => switchMode(isRegister ? "login" : "register")}
                disabled={loading}
              >
                {isRegister ? "Sign In" : "Register"}
              </button>
            </>
          )}
        </p>
      </div>
    </main>
  );
}

export default AuthPage;