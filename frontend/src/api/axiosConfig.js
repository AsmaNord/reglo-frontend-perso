import axios from 'axios';

// REMPLACEMENT par ton URL officielle Render de production
const RENDER_BACKEND_URL = 'https://reglo-backend.onrender.com'; 

const axiosInstance = axios.create({
    baseURL: `${RENDER_BACKEND_URL}/api/`,
});

// 1. Intercepteur de REQUÊTE
axiosInstance.interceptors.request.use((config) => {
    const token = localStorage.getItem('token');
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
}, (error) => Promise.reject(error));

// 2. Intercepteur de RÉPONSE
axiosInstance.interceptors.response.use(
    (response) => response,
    async (error) => {
        const originalRequest = error.config;

        console.log("ERREUR DÉTECTÉE :", error.response?.status);

        if ((error.response?.status === 401 || error.response?.status === 403) && !originalRequest._retry) {
            originalRequest._retry = true;
            console.log("TENTATIVE DE REFRESH...");

            try {
                const refreshToken = localStorage.getItem('refresh_token');
                console.log("REFRESH TOKEN UTILISÉ :", refreshToken);

                // REMPLACEMENT CI-DESSOUS de l'URL locale pour le rafraîchissement du Token
                const res = await axios.post(`${RENDER_BACKEND_URL}/api/token/refresh/`, {
                    refresh: refreshToken,
                });

                if (res.status === 200) {
                    console.log("REFRESH RÉUSSI ! NOUVEAU TOKEN :", res.data.access);
                    localStorage.setItem('token', res.data.access);
                    axiosInstance.defaults.headers.common['Authorization'] = `Bearer ${res.data.access}`;
                    originalRequest.headers['Authorization'] = `Bearer ${res.data.access}`;
                    return axiosInstance(originalRequest);
                }
            } catch (refreshError) {
                console.error("ÉCHEC CRITIQUE DU REFRESH :", refreshError);
                localStorage.clear();
                window.location.href = '/login';
                return Promise.reject(refreshError);
            }
        }
        return Promise.reject(error);
    }
);

export default axiosInstance;
