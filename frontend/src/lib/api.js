import axios from "axios";

const API_URL = process.env.REACT_APP_BACKEND_URL;

// Create axios instance with interceptors to handle auth
// Use relative path /api to avoid 307 redirect issues on the same domain
const apiClient = axios.create({
  baseURL: "/api",
});

// Request interceptor to always add token from localStorage
apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem("visualai_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Response interceptor for error handling
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    // If 401, clear token and redirect to login
    if (error.response?.status === 401) {
      localStorage.removeItem("visualai_token");
      // Don't redirect here, let AuthContext handle it
    }
    return Promise.reject(error);
  }
);

export default apiClient;
export { API_URL };
