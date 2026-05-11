import axios from 'axios';

const axiosInstance = axios.create({
    baseURL: 'http://127.0.0.1:8000/api/',
});

// 1. Intercepteur de REQUÊTE
axiosInstance.interceptors.request.use((config) => {
    const token = localStorage.getItem('token');
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
}, (error) => Promise.reject(error));

// 2. NOUVEAU : Intercepteur de RÉPONSE
axiosInstance.interceptors.response.use(
    (response) => response,
    async (error) => {
        const originalRequest = error.config;

        console.log("ERREUR DÉTECTÉE :", error.response?.status); // Vérifie si on capte bien le 401

        if ((error.response?.status === 401 || error.response?.status === 403) && !originalRequest._retry) {
            originalRequest._retry = true;
            console.log("TENTATIVE DE REFRESH...");

            try {
                const refreshToken = localStorage.getItem('refresh_token');
                console.log("REFRESH TOKEN UTILISÉ :", refreshToken);

                // Utilise AXIOS (le module de base) ici pour éviter de boucler sur l'intercepteur
                const res = await axios.post('http://127.0.0.1:8000/api/token/refresh/', {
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