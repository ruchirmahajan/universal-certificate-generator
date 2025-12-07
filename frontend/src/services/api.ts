/**
 * API Client Service
 * Handles all HTTP requests to the backend API
 */

import axios, { AxiosInstance, AxiosError, InternalAxiosRequestConfig } from 'axios';
import toast from 'react-hot-toast';

// =============================================================================
// CONFIGURATION
// =============================================================================

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';

// Create axios instance with default config
const api: AxiosInstance = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 30000, // 30 second timeout
});

// =============================================================================
// TOKEN MANAGEMENT
// =============================================================================

let accessToken: string | null = null;
let refreshToken: string | null = null;

/**
 * Set authentication tokens
 */
export const setTokens = (access: string, refresh: string): void => {
  accessToken = access;
  refreshToken = refresh;
  localStorage.setItem('accessToken', access);
  localStorage.setItem('refreshToken', refresh);
};

/**
 * Get stored tokens from localStorage on init
 */
export const loadTokens = (): void => {
  accessToken = localStorage.getItem('accessToken');
  refreshToken = localStorage.getItem('refreshToken');
};

/**
 * Clear authentication tokens
 */
export const clearTokens = (): void => {
  accessToken = null;
  refreshToken = null;
  localStorage.removeItem('accessToken');
  localStorage.removeItem('refreshToken');
};

/**
 * Get current access token
 */
export const getAccessToken = (): string | null => accessToken;

// Load tokens on module init
loadTokens();

// =============================================================================
// REQUEST INTERCEPTOR
// =============================================================================

api.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    // Add auth token to requests
    if (accessToken && config.headers) {
      config.headers.Authorization = `Bearer ${accessToken}`;
    }
    return config;
  },
  (error: AxiosError) => {
    return Promise.reject(error);
  }
);

// =============================================================================
// RESPONSE INTERCEPTOR
// =============================================================================

let isRefreshing = false;
let refreshSubscribers: ((token: string) => void)[] = [];

const subscribeTokenRefresh = (callback: (token: string) => void) => {
  refreshSubscribers.push(callback);
};

const onTokenRefreshed = (newToken: string) => {
  refreshSubscribers.forEach((callback) => callback(newToken));
  refreshSubscribers = [];
};

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean };

    // Handle 401 Unauthorized - attempt token refresh
    if (error.response?.status === 401 && !originalRequest._retry && refreshToken) {
      if (isRefreshing) {
        // Wait for token refresh
        return new Promise((resolve) => {
          subscribeTokenRefresh((newToken: string) => {
            if (originalRequest.headers) {
              originalRequest.headers.Authorization = `Bearer ${newToken}`;
            }
            resolve(api(originalRequest));
          });
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const response = await axios.post(`${API_URL}/auth/refresh`, {
          refreshToken,
        });

        const newAccessToken = response.data.accessToken;
        accessToken = newAccessToken;
        localStorage.setItem('accessToken', newAccessToken);

        onTokenRefreshed(newAccessToken);
        isRefreshing = false;

        if (originalRequest.headers) {
          originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
        }
        return api(originalRequest);
      } catch (refreshError) {
        // Refresh failed - clear tokens and redirect to login
        clearTokens();
        isRefreshing = false;
        window.location.href = '/login';
        return Promise.reject(refreshError);
      }
    }

    // Handle other errors
    const errorMessage = (error.response?.data as { message?: string })?.message || 'An error occurred';
    
    // Don't show toast for 401 (handled above) or validation errors
    if (error.response?.status !== 401 && error.response?.status !== 400) {
      toast.error(errorMessage);
    }

    return Promise.reject(error);
  }
);

// =============================================================================
// API METHODS
// =============================================================================

export default api;

// =============================================================================
// AUTH ENDPOINTS
// =============================================================================

export const authApi = {
  register: (data: { name: string; email: string; password: string }) =>
    api.post('/auth/register', data),
  
  login: (data: { email: string; password: string }) =>
    api.post('/auth/login', data),
  
  me: () => api.get('/auth/me'),
  
  refresh: (token: string) =>
    api.post('/auth/refresh', { refreshToken: token }),
};

// =============================================================================
// ORGANIZATION ENDPOINTS
// =============================================================================

export const organizationApi = {
  list: () => api.get('/organizations'),
  
  get: (orgId: string) => api.get(`/organizations/${orgId}`),
  
  create: (data: { name: string; slug: string; primaryColor?: string; secondaryColor?: string }) =>
    api.post('/organizations', data),
  
  update: (orgId: string, data: Partial<{ name: string; logoUrl: string; primaryColor: string; secondaryColor: string }>) =>
    api.put(`/organizations/${orgId}`, data),
  
  getMembers: (orgId: string) =>
    api.get(`/organizations/${orgId}/members`),
  
  invite: (orgId: string, data: { email: string; role: string }) =>
    api.post(`/organizations/${orgId}/invite`, data),
  
  updateMember: (orgId: string, membershipId: string, data: { role: string }) =>
    api.put(`/organizations/${orgId}/members/${membershipId}`, data),
  
  removeMember: (orgId: string, membershipId: string) =>
    api.delete(`/organizations/${orgId}/members/${membershipId}`),
};

// =============================================================================
// TEMPLATE ENDPOINTS
// =============================================================================

export const templateApi = {
  list: (orgId: string) =>
    api.get(`/organizations/${orgId}/templates`),
  
  get: (templateId: string) =>
    api.get(`/templates/${templateId}`),
  
  create: (orgId: string, data: {
    name: string;
    description?: string;
    backgroundType?: string;
    backgroundColor?: string;
    backgroundImageUrl?: string;
    fieldsConfig?: unknown[];
    sampleData?: Record<string, string>;
  }) => api.post(`/organizations/${orgId}/templates`, data),
  
  update: (templateId: string, data: Partial<{
    name: string;
    description: string;
    backgroundType: string;
    backgroundColor: string;
    backgroundImageUrl: string;
    fieldsConfig: unknown[];
    sampleData: Record<string, string>;
  }>) => api.put(`/templates/${templateId}`, data),
  
  delete: (templateId: string) =>
    api.delete(`/templates/${templateId}`),
};

// =============================================================================
// BATCH ENDPOINTS
// =============================================================================

export const batchApi = {
  list: (orgId: string, params?: { status?: string; templateId?: string }) =>
    api.get(`/organizations/${orgId}/batches`, { params }),
  
  get: (batchId: string) =>
    api.get(`/batches/${batchId}`),
  
  create: (orgId: string, data: { name: string; description?: string; templateId: string }) =>
    api.post(`/organizations/${orgId}/batches`, data),
  
  update: (batchId: string, data: { name?: string; description?: string; columnMapping?: Record<string, string> }) =>
    api.put(`/batches/${batchId}`, data),
  
  delete: (batchId: string) =>
    api.delete(`/batches/${batchId}`),
  
  uploadCsv: (batchId: string, file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return api.post(`/batches/${batchId}/recipients/upload`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
  
  addRecipients: (batchId: string, data: { recipients: Record<string, string>[]; columnMapping?: Record<string, string> }) =>
    api.post(`/batches/${batchId}/recipients`, data),
  
  generate: (batchId: string) =>
    api.post(`/batches/${batchId}/generate`),
  
  sendEmails: (batchId: string) =>
    api.post(`/batches/${batchId}/send`),
};

// =============================================================================
// CERTIFICATE ENDPOINTS
// =============================================================================

export const certificateApi = {
  list: (orgId: string, params?: {
    templateId?: string;
    status?: string;
    startDate?: string;
    endDate?: string;
    search?: string;
    page?: number;
    limit?: number;
  }) => api.get(`/organizations/${orgId}/certificates`, { params }),
  
  get: (certificateId: string) =>
    api.get(`/certificates/${certificateId}`),
  
  sendEmail: (certificateId: string) =>
    api.post(`/certificates/${certificateId}/send`),
  
  updateStatus: (certificateId: string, status: string) =>
    api.put(`/certificates/${certificateId}/status`, { status }),
};

// =============================================================================
// PUBLIC ENDPOINTS
// =============================================================================

export const publicApi = {
  verify: (certificateId: string) =>
    api.get(`/public/verify/${certificateId}`),
};

// =============================================================================
// ANALYTICS ENDPOINTS
// =============================================================================

export const analyticsApi = {
  overview: (orgId: string) =>
    api.get(`/organizations/${orgId}/analytics/overview`),
  
  templateStats: (orgId: string, templateId: string) =>
    api.get(`/organizations/${orgId}/analytics/templates/${templateId}`),
};

// =============================================================================
// WEBHOOK ENDPOINTS
// =============================================================================

export const webhookApi = {
  list: (orgId: string) =>
    api.get(`/organizations/${orgId}/webhooks`),
  
  create: (orgId: string, data: { targetUrl: string; eventType: string }) =>
    api.post(`/organizations/${orgId}/webhooks`, data),
  
  update: (webhookId: string, data: { isActive: boolean }) =>
    api.put(`/webhooks/${webhookId}`, data),
  
  delete: (webhookId: string) =>
    api.delete(`/webhooks/${webhookId}`),
};
