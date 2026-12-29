const BASE_URL = (
    import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000"
).replace(/\/$/, "");

async function request(path, options = {}) {
    const res = await fetch(`${BASE_URL}${path}`, {
        headers: {
            "Content-Type": "application/json",
            ...(options.headers || {}),
        },
        ...options,
    });

    let data = null;
    try {
        data = await res.json();
    } catch {
        data = null;
    }

    if (!res.ok) {
        const detail =
            data?.detail || `Request failed (${res.status} ${res.statusText})`;
        throw new Error(typeof detail === "string" ? detail : JSON.stringify(detail));
    }

    return data;
}

export const getHealth = () => request("/health");
export const getMetrics = () => request("/api/metrics");
export const getScenarios = () => request("/api/scenarios");
export const getDiagnostics = () => request("/api/diagnostics");

export const getReplay = (startIndex = 24, length = 168) =>
    request(`/api/replay?start_index=${startIndex}&length=${length}`);

export const predictTraffic = (payload) =>
    request("/api/predict", {
        method: "POST",
        body: JSON.stringify(payload),
    });

export const simulateTraffic = (payload) =>
    request("/api/simulate", {
        method: "POST",
        body: JSON.stringify(payload),
    });
