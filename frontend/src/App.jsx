import { useState } from "react";

import LandingPage from "./LandingPage";
import AuthPage from "./pages/AuthPage";
import Dashboard from "./pages/Dashboard";

function getInitialResetCode() {
  const params = new URLSearchParams(window.location.search);
  return params.get("mode") === "resetPassword" ? params.get("oobCode") || "" : "";
}

function App() {
  const [initialResetCode, setInitialResetCode] = useState(getInitialResetCode);
  const [showAuth, setShowAuth] = useState(() => Boolean(getInitialResetCode()));
  const [session, setSession] = useState(null);

  function handleLogin(sessionData) {
    setSession(sessionData);
    setShowAuth(false);
    setInitialResetCode("");
  }

  function handleLogout() {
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
        onLogout={handleLogout}
      />
    );
  }

  if (showAuth) {
    return (
      <AuthPage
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
    <LandingPage
      onOpenAuth={() => setShowAuth(true)}
    />
  );
}

export default App;