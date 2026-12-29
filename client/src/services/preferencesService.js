import api from "./api";

const preferencesService = {
  updatePreferences: async (preferences) => {
    const response = await api.patch("/auth/preferences", preferences);
    return response.data;
  },
};

export default preferencesService;
