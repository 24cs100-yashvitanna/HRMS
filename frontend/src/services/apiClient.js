import axios from "axios";

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api";
export const AUTH_TOKEN_KEY = "hrms_auth_token";

if (!import.meta.env.PROD && !import.meta.env.VITE_API_BASE_URL) {
  console.warn("VITE_API_BASE_URL is not set; using http://localhost:5000/api");
}

export const getStoredToken = () => localStorage.getItem(AUTH_TOKEN_KEY);

export const setStoredToken = (token) => {
  localStorage.setItem(AUTH_TOKEN_KEY, token);
};

export const clearStoredToken = () => {
  localStorage.removeItem(AUTH_TOKEN_KEY);
};

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 8000,
});

apiClient.interceptors.request.use((config) => {
  const token = getStoredToken();

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});
