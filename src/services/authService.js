import axios from 'axios';
import API_ENDPOINTS from '../config/apiConfig';

const API_BASE = import.meta.env.VITE_API_BASE_URL

// Seed in-memory token from localStorage on page load
const storedToken = localStorage.getItem('liveApiToken');
let accessToken = storedToken || null;
let isRefreshing = false;
let refreshQueue = [];

const processQueue = (error, token = null) => {
  refreshQueue.forEach((p) => error ? p.reject(error) : p.resolve(token));
  refreshQueue = [];
};

export const setAccessToken = (token) => { accessToken = token; };
export const getAccessToken = () => accessToken;

const api = axios.create({
  baseURL: API_BASE,
  headers: { 'Content-Type': 'application/json' },
  withCredentials: true, // send HTTP-only refresh token cookie
});

// Attach access token from memory on every request
api.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  return config;
});

// On 401, try silent refresh once — queue concurrent requests
api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;
    if (error.response?.status === 401 && !original._retry) {
      original._retry = true;

      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          refreshQueue.push({ resolve, reject });
        }).then((token) => {
          original.headers.Authorization = `Bearer ${token}`;
          return api(original);
        }).catch(() => Promise.reject(error));
      }

      isRefreshing = true;
      try {
        const { data } = await axios.post(`${API_BASE}${API_ENDPOINTS.auth.refresh}`, {}, { withCredentials: true });
        setAccessToken(data.accessToken);
        processQueue(null, data.accessToken);
        original.headers.Authorization = `Bearer ${data.accessToken}`;
        return api(original);
      } catch (err) {
        processQueue(err, null);
        setAccessToken(null);
        window.location.href = '/login';
      } finally {
        isRefreshing = false;
      }
    }
    return Promise.reject(error);
  }
);

export const loginAPI = async (credentials) => {
  const response = await api.post(API_ENDPOINTS.auth.login, credentials);
  return response.data;
};

export const refreshAPI = async () => {
  const response = await axios.post(`${API_BASE}${API_ENDPOINTS.auth.refresh}`, {}, { withCredentials: true });
  return response.data;
};

export const logoutAPI = () => api.post(API_ENDPOINTS.auth.logout);

export default api;
