import axiosInstance from './axiosConfig'; // On utilise l'instance existante

const notificationService = {
    // Étape A : Récupérer la liste des notifications
    getNotifications: () => {
        return axiosInstance.get('alerts/notifications/');
    },

    // Étape B : Récupérer uniquement le compteur des non-lues
    getUnreadCount: () => {
        return axiosInstance.get('alerts/notifications/unread_count/');
    },

    markAsRead: (id) => {
        return axiosInstance.post(`alerts/notifications/${id}/mark_as_read/`);
    }
};

export default notificationService;