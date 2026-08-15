import axios from "axios";

// Auth uses httpOnly cookies set by the backend — no tokens in localStorage.
// baseURL is same-origin (/api), cookies are sent automatically; withCredentials is explicit.
const apiClient = axios.create({
  baseURL: "/api",
  withCredentials: true,
});

export default apiClient;
