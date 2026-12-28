import api from "./api";

const notificationService = {
  // Retrieve paginated notifications with optional filters.
  getNotifications: async (filters = {}) => {
    const response = await api.get("/notifications", {
      params: filters,
    });

    return response.data;
  },

  // Retrieve the unread notification count.
  getUnreadCount: async () => {
    const response = await api.get("/notifications/unread-count");

    return response.data;
  },

  // Mark one notification as read.
  markAsRead: async (notificationId) => {
    const response = await api.patch(`/notifications/${notificationId}/read`);

    return response.data;
  },

  // Mark all notifications as read.
  markAllAsRead: async () => {
    const response = await api.patch("/notifications/read-all");

    return response.data;
  },

  // Delete one notification.
  deleteNotification: async (notificationId) => {
    const response = await api.delete(`/notifications/${notificationId}`);

    return response.data;
  },

  // Delete all notifications.
  deleteAllNotifications: async () => {
    const response = await api.delete("/notifications");

    return response.data;
  },
};

export default notificationService;
