import { API_BASE_URL } from "./config";

const API_URL = API_BASE_URL;

export async function visitApi(token, path, options = {}) {
  const response = await fetch(`${API_URL}/${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(options.body && { "Content-Type": "application/json" })
    }
  });

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(data?.message || `${path} returned ${response.status}.`);
    error.data = data;
    throw error;
  }

  return data;
}
