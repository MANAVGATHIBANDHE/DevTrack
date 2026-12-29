import api from "./api";

const profileService = {
  updateProfile: async (profileData) => {
    const response = await api.patch("/auth/profile", profileData);
    return response.data;
  },

  changePassword: async (passwordData) => {
    const response = await api.patch("/auth/password", passwordData);
    return response.data;
  },
};

export default profileService;
