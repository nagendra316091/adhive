import axios, { AxiosError } from 'axios';

export const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api',
  withCredentials: true,
});

api.interceptors.request.use((cfg) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('adhive_token');
    if (token) cfg.headers.Authorization = `Bearer ${token}`;
  }
  return cfg;
});

api.interceptors.response.use(
  (r) => r,
  (err: AxiosError<any>) => {
    // 401 cleanup so stale tokens don't keep firing
    if (err.response?.status === 401 && typeof window !== 'undefined') {
      localStorage.removeItem('adhive_token');
    }
    return Promise.reject(err);
  }
);

export function errorMessage(err: unknown, fallback = 'Something went wrong') {
  const e = err as AxiosError<any>;
  return e?.response?.data?.message || e?.message || fallback;
}
