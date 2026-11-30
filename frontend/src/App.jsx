import { useState } from "react";
import LandingPage from "./LandingPage";
import AuthPage from "./pages/AuthPage";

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
      <main className="welcome-dashboard">
        <h1>Welcome, {session.user.full_name}!</h1>

        <p>You have successfully logged in to AlagaLink.</p>

        <p>Account type: {session.user.role}</p>

        <button className="auth-button" onClick={handleLogout}>
          Logout
        </button>
      </main>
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
    <LandingPage onOpenAuth={() => setShowAuth(true)} />
  );
}

export default App;