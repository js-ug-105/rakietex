const API_BASE = import.meta.env.VITE_API_URL || '/api/v1';

export async function getPlanetsEphemeris(date) {
  const query = date ? `?date=${encodeURIComponent(date.toISOString())}` : '';
  const response = await fetch(`${API_BASE}/planets${query}`);

  if (!response.ok) {
    const errBody = await response.json().catch(() => ({}));
    throw new Error(errBody.error || `HTTP ${response.status}`);
  }

  return response.json();
}