import axios from 'axios';

const axiosInstance = axios.create({
    baseURL: 'http://127.0.0.1:8000/api/', // Backend Django
});

axiosInstance.interceptors.request.use((config) => {
    // On récupère le jeton 'token' lors du login
    const token = localStorage.getItem('token');
    
    if (token) {
        // Changement ici : On utilise 'Bearer' pour les jetons access/refresh
        config.headers.Authorization = `Bearer ${token}`;
    }
    
    return config;
}, (error) => {
    return Promise.reject(error);
});

export default axiosInstance;