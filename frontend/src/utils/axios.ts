import axios from 'axios';

// The backend runs on port 8000 locally
export const API_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000/api/v1';

const apiClient = axios.create({
    baseURL: API_URL,
    withCredentials: true, // Crucial for sending/receiving httpOnly refresh cookies
    headers: {
        'Content-Type': 'application/json',
    },
});

// Request interceptor: attach access token if it exists in memory
let accessToken: string | null = null;

export const setAccessToken = (token: string | null) => {
    accessToken = token;
};

apiClient.interceptors.request.use(
    (config) => {
        if (accessToken) {
            config.headers.Authorization = `Bearer ${accessToken}`;
        }
        return config;
    },
    (error) => Promise.reject(error)
);

// Response interceptor: handle 401s by attempting to refresh the token
apiClient.interceptors.response.use(
    (response) => response,
    async (error) => {
        const originalRequest = error.config;

        // If it's a 401 and we haven't already retried this request
        if (error.response?.status === 401 && !originalRequest._retry) {
            if (originalRequest.url === '/auth/login' || originalRequest.url === '/auth/refresh') {
                // Don't loop infinitely if refresh endpoint itself returns 401
                return Promise.reject(error);
            }

            originalRequest._retry = true;

            try {
                // Attempt to refresh. This relies on the httpOnly cookie automatically being sent.
                const response = await axios.post(
                    `${API_URL}/auth/refresh`,
                    {},
                    { withCredentials: true }
                );

                const newAccessToken = response.data.access_token;
                setAccessToken(newAccessToken);

                // Update the header on the original failed request and retry it
                originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
                return apiClient(originalRequest);
            } catch (refreshError) {
                // If refresh fails (e.g., refresh cookie expired), clear token and conditionally redirect to login
                setAccessToken(null);
                if (window.location.pathname !== '/login') {
                    window.location.href = '/login';
                }
                return Promise.reject(refreshError);
            }
        }

        return Promise.reject(error);
    }
);

export default apiClient;
