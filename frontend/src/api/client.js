/**
 * MineSafe Frontend API Client
 * Uses same-origin relative URLs proxied through Vite dev server to FastAPI backend (http://127.0.0.1:8000),
 * avoiding any cross-origin/CORS discrepancies between localhost, 127.0.0.1, or remote hosts.
 */

export const API_BASE_URL = import.meta.env.VITE_API_URL 
  ? import.meta.env.VITE_API_URL.replace(/\/+$/, '') 
  : ((typeof window !== 'undefined' && window.location.hostname && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'))
      ? ''
      : 'https://minesafe-ajaz.onrender.com');

export function resolveMediaUrl(url) {
  if (!url) return '';
  if (url.startsWith('data:') || url.startsWith('http://') || url.startsWith('https://')) return url;
  if (url.startsWith('/static')) {
    return API_BASE_URL ? `${API_BASE_URL}${url}` : url;
  }
  return url;
}

export async function detectImageAPI(file, zone = 'Site Inspection', conf = 0.35, iou = 0.45, model = 'yolo11s') {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('zone', zone);
  formData.append('conf_threshold', conf.toString());
  formData.append('iou_threshold', iou.toString());
  formData.append('model', model);

  const response = await fetch(`${API_BASE_URL}/api/detect/image`, {
    method: 'POST',
    body: formData
  });

  if (!response.ok) {
    let errorDetail = `Inference failed with HTTP status ${response.status}`;
    try {
      const errJson = await response.json();
      if (errJson && errJson.detail) {
        errorDetail = errJson.detail;
      }
    } catch {}
    throw new Error(errorDetail);
  }
  return await response.json();
}

export async function detectFrameAPI(base64Frame, conf = 0.35, model = 'yolo11s', annotate = true, iou = 0.45) {
  const formData = new FormData();
  formData.append('frame_data', base64Frame);
  formData.append('conf_threshold', conf.toString());
  formData.append('iou_threshold', iou.toString());
  formData.append('model', model);
  formData.append('annotate', annotate ? 'true' : 'false');

  const response = await fetch(`${API_BASE_URL}/api/detect/frame`, {
    method: 'POST',
    body: formData
  });

  if (!response.ok) {
    let errorDetail = `Frame inference failed (${response.status})`;
    try {
      const errJson = await response.json();
      if (errJson && errJson.detail) errorDetail = errJson.detail;
    } catch {}
    throw new Error(errorDetail);
  }
  return await response.json();
}

export async function warmupModelAPI(model = 'yolo11s') {
  try {
    const res = await fetch(`${API_BASE_URL}/api/system/warmup?model=${encodeURIComponent(model)}`, {
      method: 'POST'
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function detectVideoAPI(file, zone = 'Sector Alpha', conf = 0.35, iou = 0.45, frameStride = 5, model = 'yolo11s') {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('zone', zone);
  formData.append('conf_threshold', conf.toString());
  formData.append('iou_threshold', iou.toString());
  formData.append('frame_stride', frameStride.toString());
  formData.append('model', model);

  const response = await fetch(`${API_BASE_URL}/api/detect/video`, {
    method: 'POST',
    body: formData
  });

  if (!response.ok) {
    let errorDetail = `Video processing failed (${response.status})`;
    try {
      const errJson = await response.json();
      if (errJson && errJson.detail) errorDetail = errJson.detail;
    } catch {}
    throw new Error(errorDetail);
  }
  return await response.json();
}

export async function saveWebcamSessionAPI(sessionData) {
  const formData = new FormData();
  formData.append('zone', sessionData.zone || 'Sector Alpha');
  formData.append('duration_seconds', (sessionData.duration_seconds || 0).toString());
  formData.append('total_frames', (sessionData.total_frames || 0).toString());
  formData.append('total_workers', (sessionData.total_workers || 0).toString());
  formData.append('total_violations', (sessionData.total_violations || 0).toString());
  if (sessionData.compliance_rate !== null && sessionData.compliance_rate !== undefined) {
    formData.append('compliance_rate', sessionData.compliance_rate.toString());
  }
  if (sessionData.is_compliant !== null && sessionData.is_compliant !== undefined) {
    formData.append('is_compliant', Boolean(sessionData.is_compliant).toString());
  }
  formData.append('model', sessionData.model || 'yolo11s');
  if (sessionData.snapshot_base64) {
    formData.append('snapshot_base64', sessionData.snapshot_base64);
  }

  const response = await fetch(`${API_BASE_URL}/api/detect/webcam/session`, {
    method: 'POST',
    body: formData
  });

  if (!response.ok) {
    throw new Error(`Failed to save webcam session (${response.status})`);
  }
  return await response.json();
}

export async function fetchAnalyticsAPI(model = 'all') {
  try {
    const qs = model && model !== 'all' ? `?model=${encodeURIComponent(model)}` : '';
    const res = await fetch(`${API_BASE_URL}/api/analytics/summary${qs}`);
    if (!res.ok) throw new Error();
    return await res.json();
  } catch {
    return null;
  }
}

export async function fetchReportsSummaryAPI(model = 'all') {
  try {
    const qs = model && model !== 'all' ? `?model=${encodeURIComponent(model)}` : '';
    const res = await fetch(`${API_BASE_URL}/api/reports/summary${qs}`);
    if (!res.ok) throw new Error();
    return await res.json();
  } catch {
    return null;
  }
}

export function getReportExportCsvUrl(reportType = 'events') {
  return `${API_BASE_URL}/api/reports/export/csv?report_type=${encodeURIComponent(reportType)}`;
}

export async function fetchHistoryAPI(limit = 50) {
  try {
    const res = await fetch(`${API_BASE_URL}/api/history?limit=${limit}`);
    if (!res.ok) throw new Error();
    return await res.json();
  } catch {
    return null;
  }
}

export async function fetchSystemHealthAPI() {
  try {
    const res = await fetch(`${API_BASE_URL}/api/system/health`);
    if (!res.ok) throw new Error();
    return await res.json();
  } catch {
    return null;
  }
}

export async function fetchModelComparisonAPI() {
  try {
    const res = await fetch(`${API_BASE_URL}/api/system/models/benchmark`);
    if (!res.ok) throw new Error();
    return await res.json();
  } catch {
    return null;
  }
}

export async function fetchDatasetInfoAPI() {
  try {
    const res = await fetch(`${API_BASE_URL}/api/system/dataset`);
    if (!res.ok) throw new Error();
    return await res.json();
  } catch {
    return null;
  }
}

export async function fetchSettingsAPI() {
  try {
    const res = await fetch(`${API_BASE_URL}/api/settings`);
    if (!res.ok) throw new Error();
    return await res.json();
  } catch {
    return null;
  }
}

export async function updateSettingsAPI(settings) {
  const res = await fetch(`${API_BASE_URL}/api/settings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(settings)
  });
  return await res.json();
}
