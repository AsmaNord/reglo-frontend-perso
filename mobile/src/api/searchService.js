import api from './client';

export const searchService = {
  globalSearch: async (query) => {
    try {
      // On appelle l'endpoint qu'on a dans ManagerLayout.jsx
      const data = await api.get(`/manager/search/?q=${encodeURIComponent(query)}`);
      // Le backend renvoie { results: [...] }
      return data.results || [];
    } catch (error) {
      console.error("Erreur lors de la recherche globale:", error);
      return [];
    }
  }
};