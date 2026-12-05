const API_BASE = '/api';

async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
      ...options,
    });
  } catch {
    throw new Error('Cannot reach PhishGuard API server. Make sure the FastAPI backend is running on port 8000.');
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const detail =
      data?.detail && typeof data.detail === 'string'
        ? data.detail
        : Array.isArray(data?.detail)
          ? data.detail.map((d) => d.msg).join('; ')
          : `Request failed with status ${response.status}`;
    throw new Error(detail);
  }

  return data;
}

export const api = {
  health: () => request('/health'),
  scanUrl: (url, checkWhois = false) =>
    request('/scan-url', {
      method: 'POST',
      body: JSON.stringify({ url, check_whois: checkWhois }),
    }),
  scanEmail: (emailText) =>
    request('/scan-email', {
      method: 'POST',
      body: JSON.stringify({ email_text: emailText }),
    }),
  getHistory: ({ search = '', verdict = '', inputType = '' } = {}) => {
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (verdict) params.set('verdict', verdict);
    if (inputType) params.set('input_type', inputType);
    const qs = params.toString();
    return request(`/history${qs ? `?${qs}` : ''}`);
  },
  clearHistory: () =>
    request('/history', {
      method: 'DELETE',
    }),
  getModelMetrics: () => request('/model-metrics'),
};
