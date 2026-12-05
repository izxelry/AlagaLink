import { useEffect, useState } from "react";
import { HeartPulse, ArrowLeft, Eye, EyeOff } from "lucide-react";
import {
  confirmPasswordReset,
  sendPasswordResetEmail,
  verifyPasswordResetCode
} from "firebase/auth";
import "./AuthPage.css";
import { API_BASE_URL } from "../api/config";
import { firebaseAuth, isFirebaseConfigured } from "../firebase";

const API_URL = `${API_BASE_URL}/auth`;

function AuthPage({ settings, onBack, onLogin, initialResetCode = "", onClearResetCode }) {
  const [mode, setMode] = useState(() => (initialResetCode ? "confirm-reset" : "login")); // "login" | "register" | "forgot" | "confirm-reset"

  const [form, setForm] = useState({
    full_name: "",
    email: "",
    password: "",
    confirmPassword: ""
  });

  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [loading, setLoading] = useState(false);

  const isRegister = mode === "register";
  const isForgot = mode === "forgot";
  const isConfirmReset = mode === "confirm-reset";

  useEffect(() => {
    if (!initialResetCode || !isFirebaseConfigured || !firebaseAuth) {
      return;
    }

    let cancelled = false;
    verifyPasswordResetCode(firebaseAuth, initialResetCode)
      .then((email) => {
        if (!cancelled) {
          setForm((prev) => ({ ...prev, email }));
        }
      })
      .catch(() => {
        if (!cancelled) {
          setIsError(true);
          setMessage("This password reset link is invalid or has expired.");
        }
      });

    return () => {
      cancelled = true;
    };
  }, [initialResetCode]);

  function handleChange(event) {
    setForm({
      ...form,
      [event.target.name]: event.target.value
    });
  }

  function switchMode(nextMode) {
    if (isConfirmReset && onClearResetCode) {
      onClearResetCode();
    }
    setShowPassword(false);
    setMode(nextMode);
    setMessage("");
    setIsError(false);
    setForm((prev) => ({
      full_name: "",
      email: nextMode === "forgot" ? prev.email : "",
      password: "",
      confirmPassword: ""
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();

    setLoading(true);
    setMessage("");
    setIsError(false);

    try {
      if (isRegister && (settings?.allow_registration === false || settings?.maintenance_mode)) {
        throw new Error(settings.maintenance_mode ? "Server is down or under construction" : "New resident registration is currently disabled.");
      }
      if (isForgot) {
        if (!isFirebaseConfigured || !firebaseAuth) {
          throw new Error(
            "Firebase is not configured yet. Please add your VITE_FIREBASE_* environment variables."
          );
        }

        const normalizedEmail = form.email.trim().toLowerCase();

        const response = await fetch(`${API_URL}/prepare-firebase-reset`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({ email: normalizedEmail })
        });

        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.message);
        }

        await sendPasswordResetEmail(firebaseAuth, normalizedEmail);

        setMessage(
          `A password reset link has been sent to ${normalizedEmail}. Please check your Gmail inbox (and spam folder).`
        );
        return;
      }

      if (isConfirmReset) {
        if (!isFirebaseConfigured || !firebaseAuth || !initialResetCode) {
          throw new Error("Invalid or expired password reset link.");
        }

        if (form.password.length < 8) {
          throw new Error("Password must have at least 8 characters.");
        }

        if (form.password !== form.confirmPassword) {
          throw new Error("Passwords do not match.");
        }

        await confirmPasswordReset(firebaseAuth, initialResetCode, form.password);

        if (onClearResetCode) {
          onClearResetCode();
        }

        setMode("login");
        setMessage("Password reset successful. You can now sign in with your new password.");
        setForm({
          full_name: "",
          email: form.email,
          password: "",
          confirmPassword: ""
        });
        return;
      }

      const endpoint = isRegister ? "register" : "login";
      const payload = isRegister
        ? {
            full_name: form.full_name,
            email: form.email,
            password: form.password
          }
        : {
            email: form.email,
            password: form.password
          };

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
      ? "Reset Password"
      : isConfirmReset
        ? "Set New Password"
        : "Welcome back";

  const description = isRegister
    ? "Register as a Makati resident."
    : isForgot
      ? "Enter your registered Gmail or email address and we will send you a password reset link."
      : isConfirmReset
        ? "Enter your new password below."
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

          {!isConfirmReset && (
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
          )}

          {!isForgot && (
            <div className="form-group">
              <div className="form-label-row">
                <label htmlFor="password">
                  {isConfirmReset ? "New Password" : "Password"}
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
              <div className="password-field">
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                name="password"
                placeholder={isConfirmReset ? "Enter new password" : "Enter your password"}
                value={form.password}
                onChange={handleChange}
                minLength={isRegister || isConfirmReset ? 8 : undefined}
                autoComplete={
                  isRegister || isConfirmReset ? "new-password" : "current-password"
                }
                required
              />
                <button type="button" className="password-toggle" aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword} onClick={() => setShowPassword((visible) => !visible)}>
                  {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
              </div>
            </div>
          )}

          {isConfirmReset && (
            <div className="form-group">
              <label htmlFor="confirmPassword">Confirm New Password</label>
              <div className="password-field">
              <input
                id="confirmPassword"
                type={showPassword ? "text" : "password"}
                name="confirmPassword"
                placeholder="Confirm new password"
                value={form.confirmPassword}
                onChange={handleChange}
                minLength={8}
                autoComplete="new-password"
                required
              />
                <button type="button" className="password-toggle" aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword} onClick={() => setShowPassword((visible) => !visible)}>
                  {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
              </div>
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
                  ? "Send Reset Link"
                  : isConfirmReset
                    ? "Reset Password"
                    : "Sign In"}
          </button>
        </form>

        <p className="auth-switch">
          {isForgot || isConfirmReset ? (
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