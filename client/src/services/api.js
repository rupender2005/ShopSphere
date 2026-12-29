import axios from "axios";
import env from "../config/env";
import { getToken, removeToken } from "../utils/storage";

const api = axios.create({
  baseURL: env.apiUrl,
  timeout: 60000,
  headers: {
    Accept: "application/json",
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use(
  (config) => {
    const token = getToken();

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    // Let Axios/browser set the multipart boundary for FormData requests.
    if (config.data instanceof FormData) {
      delete config.headers["Content-Type"];
    }

    return config;
  },
  (error) => Promise.reject(error),
);

let onUnauthorized = null;

export const setUnauthorizedHandler = (handler) => {
  onUnauthorized = handler;
};

const CREDENTIAL_CHECK_PATHS = [
  "/auth/login",
  "/auth/google",
  "/users/change-password",
];

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const requestUrl = error.config?.url || "";
    const isCredentialCheck = CREDENTIAL_CHECK_PATHS.some((path) =>
      requestUrl.includes(path),
    );
    if (error.response?.status === 401 && !isCredentialCheck) {
      removeToken();
      onUnauthorized?.();
    }

    return Promise.reject(error);
  },
);

export default api;
