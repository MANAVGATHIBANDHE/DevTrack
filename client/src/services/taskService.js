import api from "./api";

const taskService = {
  // Retrieve all tasks with optional filters.
  getTasks: async (filters = {}) => {
    const response = await api.get("/tasks", {
      params: filters,
    });

    return response.data;
  },

  // Retrieve one task.
  getTask: async (taskId) => {
    const response = await api.get(`/tasks/${taskId}`);

    return response.data;
  },

  // Create a new task.
  createTask: async (taskData) => {
    const response = await api.post("/tasks", taskData);

    return response.data;
  },

  // Update an existing task.
  updateTask: async (taskId, taskData) => {
    const response = await api.patch(`/tasks/${taskId}`, taskData);

    return response.data;
  },

  // Delete a task.
  deleteTask: async (taskId) => {
    const response = await api.delete(`/tasks/${taskId}`);

    return response.data;
  },
};

export default taskService;
