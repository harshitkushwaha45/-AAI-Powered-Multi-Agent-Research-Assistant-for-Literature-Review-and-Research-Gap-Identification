import axios from "axios";

const TOKEN_STORAGE_KEY = "researchmind_auth_token";

// In local development, the Vite dev server proxies "/api" directly to the backend at http://localhost:5000.
// In production (e.g. frontend on Vercel, backend on Render), set VITE_API_BASE_URL to
// the backend's API endpoint, e.g. https://aai-powered-multi-agent-research.onrender.com/api
const rawBase = (import.meta.env.VITE_API_BASE_URL || "/api").trim().replace(/\/+$/, "");
const baseURL = rawBase === "/api" || rawBase.endsWith("/api") ? rawBase : `${rawBase}/api`;
const api = axios.create({ baseURL });

let unauthorizedHandler = null;

export function getAuthToken() {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setAuthToken(token) {
  try {
    if (token) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage failures in restricted browser contexts
  }
}

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = typeof handler === "function" ? handler : null;
}

api.interceptors.request.use((config) => {
  const token = getAuthToken();
  if (token) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const url = error.config?.url || "";
    const isAuthCredentialCall = url.includes("/auth/login") || url.includes("/auth/register");
    if (status === 401 && !isAuthCredentialCall && unauthorizedHandler) {
      unauthorizedHandler();
    }
    return Promise.reject(error);
  }
);

export async function registerUser({ name, email, password }) {
  const { data } = await api.post("/auth/register", { name, email, password });
  return data;
}

export async function loginUser({ email, password }) {
  const { data } = await api.post("/auth/login", { email, password });
  return data;
}

export async function fetchCurrentUser() {
  const { data } = await api.get("/auth/me");
  return data;
}

export async function logoutUser() {
  const { data } = await api.post("/auth/logout");
  return data;
}

export async function createResearchSession(topic, cutoffYear) {
  const payload = { topic };
  if (cutoffYear) payload.cutoffYear = Number(cutoffYear);
  const { data } = await api.post("/research", payload);
  return data; // { sessionId }
}

export async function fetchSession(sessionId) {
  const { data } = await api.get(`/research/${sessionId}`);
  return data;
}

export async function fetchSessionPapers(sessionId) {
  const { data } = await api.get(`/research/${sessionId}/papers`);
  return data;
}

export async function retryResearchSession(sessionId) {
  const { data } = await api.post(`/research/${sessionId}/retry`);
  return data;
}

export async function fetchRecentSessions() {
  const { data } = await api.get("/research");
  return data;
}

export async function deleteSession(sessionId) {
  await api.delete(`/research/${sessionId}`);
}

export async function fetchSubgraph(sessionId, params = {}) {
  const { data } = await api.get(`/graph/${sessionId}`, { params });
  return data;
}

export async function fetchGraphStats(sessionId, params = {}) {
  const { data } = await api.get(`/graph/${sessionId}/stats`, { params });
  return data;
}

export async function fetchHypotheses(sessionId) {
  const { data } = await api.get(`/hypotheses/${sessionId}`);
  return data;
}

export async function exportSessionReport(sessionId, format = "json") {
  const response = await api.get(`/hypotheses/${sessionId}/export`, {
    params: { format },
    responseType: format === "json" ? "json" : "blob",
  });
  return response.data;
}

export async function fetchLatestEvaluation() {
  const { data } = await api.get("/evaluations/latest");
  return data;
}

export async function fetchEvaluationRuns() {
  const { data } = await api.get("/evaluations");
  return data;
}

export async function runBacktest(params = {}) {
  const { data } = await api.post("/evaluations/run", params);
  return data;
}
