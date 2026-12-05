const storageKey = "alagalink-theme";
let sessionPreference;

export function getThemePreference() {
  if (sessionPreference !== undefined) return sessionPreference;
  try {
    const preference = localStorage.getItem(storageKey);
    return preference === "light" || preference === "dark" ? preference : "default";
  } catch {
    return "default";
  }
}

export function applyTheme(defaultTheme = "light") {
  const preference = getThemePreference();
  const theme = preference === "default" ? defaultTheme : preference;
  document.documentElement.dataset.theme = theme === "dark" ? "dark" : "light";
}

export function saveThemePreference(preference, defaultTheme) {
  try {
    if (preference === "default") localStorage.removeItem(storageKey);
    else localStorage.setItem(storageKey, preference);
    sessionPreference = undefined;
  } catch (error) {
    sessionPreference = preference;
    throw error;
  } finally {
    applyTheme(defaultTheme);
  }
}
