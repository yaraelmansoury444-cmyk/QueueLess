// One place for every call to the back end.
// Usage: api("/businesses"), api("/bookings", { method: "POST", body: { business: id } })
const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000/api";

export async function api(path, { method = "GET", body } = {}) {
  const token = localStorage.getItem("token");
  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(data.message || `Request failed (${res.status})`);
    error.status = res.status; // e.g. 401 = not logged in, 409 = conflict
    throw error;
  }
  return data;
}
