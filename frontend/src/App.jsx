import { API_BASE_URL } from "./api/config";
import { lazy, Suspense, useEffect, useState } from "react";

import LandingPage from "./LandingPage";
const AuthPage = lazy(() => import("./pages/AuthPage"));
const Dashboard = lazy(() => import("./pages/Dashboard"));

function getInitialResetCode() {
  const params = new URLSearchParams(window.location.search);
  return params.get("mode") === "resetPassword" ? params.get("oobCode") || "" : "";
}

function restoreSession() {
  if (getInitialResetCode()) return null;
  try {
    const saved = JSON.parse(sessionStorage.getItem("alagalink-session"));
    if (!saved?.token || !saved?.user) return null;
    const payload = JSON.parse(atob(saved.token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    return payload.exp * 1000 > Date.now() ? saved : null;
  } catch {
    return null;
  }
}

function AppContent() {
  const [settings, setSettings] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    let loading = false;
    async function refresh(initial = false) {
      if (loading) return;
      loading = true;
      try {
        let data = initial ? await window.alagalinkInitialSettings : null;
        if (controller.signal.aborted) return;
        if (!data) {
          const response = await fetch(`${API_BASE_URL}/public-settings`, {
            cache: "no-store",
            signal: AbortSignal.any([controller.signal, AbortSignal.timeout(5000)])
          });
          if (!response.ok) return;
          data = await response.json();
        }
        if (!controller.signal.aborted) {
          setSettings(data);
          document.title = `${data.site_name} | Connected Healthcare`;
          if (!localStorage.getItem("alagalink-theme")) document.documentElement.dataset.theme = data.default_theme;
        }
      } catch { /* Keep the last known settings during a temporary failure. */ }
      finally { loading = false; }
    }
    refresh(true);
    const timer = setInterval(refresh, 5000);
    return () => { controller.abort(); clearInterval(timer); };
  }, []);
  const [initialResetCode, setInitialResetCode] = useState(getInitialResetCode);
  const [showAuth, setShowAuth] = useState(() => Boolean(getInitialResetCode()));
  const [session, setSession] = useState(restoreSession);

  function handleLogin(sessionData) {
    try {
      sessionStorage.setItem("alagalink-session", JSON.stringify(sessionData));
    } catch { /* Login remains usable when browser storage is unavailable. */ }
    setSession(sessionData);
    setShowAuth(false);
    setInitialResetCode("");
  }

  function handleLogout() {
    try {
      sessionStorage.removeItem("alagalink-session");
    } catch { /* Storage may be disabled by the browser. */ }
    setSession(null);
    setShowAuth(false);
  }

  function handleClearResetCode() {
    setInitialResetCode("");
    if (window.location.search) {
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }

  if (session) {
    return (
      <Dashboard
        session={session}
        settings={settings}
        onProfileUpdate={(user) => handleLogin({ ...session, user })}
        onLogout={handleLogout}
        onSignInAgain={() => {
          handleLogout();
          setShowAuth(true);
        }}
      />
    );
  }

  if (showAuth) {
    return (
      <AuthPage settings={settings}
        onBack={() => {
          handleClearResetCode();
          setShowAuth(false);
        }}
        onLogin={handleLogin}
        initialResetCode={initialResetCode}
        onClearResetCode={handleClearResetCode}
      />
    );
  }

  return (
    <LandingPage settings={settings}
      onOpenAuth={() => setShowAuth(true)}
    />
  );
}

export default function App() {
  return (
    <Suspense fallback={<main role="status" aria-live="polite">Loading your portal...</main>}>
      <AppContent />
    </Suspense>
  );
}
