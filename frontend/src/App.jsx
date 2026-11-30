import { useState } from "react";

import LandingPage from "./LandingPage";
import AuthPage from "./pages/AuthPage";
import Dashboard from "./pages/Dashboard";

function App() {
  const [showAuth, setShowAuth] = useState(false);
  const [session, setSession] = useState(null);

  function handleLogin(sessionData) {
    setSession(sessionData);
    setShowAuth(false);
  }

  function handleLogout() {
    setSession(null);
    setShowAuth(false);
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
        onBack={() => setShowAuth(false)}
        onLogin={handleLogin}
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