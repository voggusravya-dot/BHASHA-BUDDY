const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

let lastCallMap = new Map();

function canProceed(endpoint, minIntervalMs = 300) {
  const now = Date.now();
  const prev = lastCallMap.get(endpoint) || 0;
  if (now - prev < minIntervalMs) return false;
  lastCallMap.set(endpoint, now);
  return true;
}

export function getSessionToken() {
  return localStorage.getItem('bb_session_token') || 'bb_demo_token_2026';
}

export async function apiRequest(path, options = {}) {
  const method = options.method || 'GET';
  if (method !== 'GET' && !canProceed(`${method}:${path}`, 250)) {
    throw new Error('THROTTLED_CLIENT_REQUEST');
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3500);

  try {
    const res = await fetch(`${API_BASE}${path}`, {
      ...options,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        'X-Session-Token': getSessionToken(),
        ...(options.headers || {})
      }
    });
    clearTimeout(timeout);

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.message || `HTTP_${res.status}`);
    }
    return await res.json();
  } catch (err) {
    clearTimeout(timeout);
    throw err;
  }
}
