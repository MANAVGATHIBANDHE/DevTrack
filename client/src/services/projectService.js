import api from "./api";

const projectService = {
  // Retrieve all projects with optional filters.
  getProjects: async (filters = {}) => {
    const response = await api.get("/projects", {
      params: filters,
    });

    return response.data;
  },

  // Retrieve one project.
  getProject: async (projectId) => {
    const response = await api.get(`/projects/${projectId}`);

    return response.data;
  },

  // Create a new project.
  createProject: async (projectData) => {
    const response = await api.post("/projects", projectData);

    return response.data;
  },

  // Update an existing project.
  updateProject: async (projectId, projectData) => {
    const response = await api.patch(`/projects/${projectId}`, projectData);

    return response.data;
  },

  // Delete a project.
  deleteProject: async (projectId) => {
    const response = await api.delete(`/projects/${projectId}`);

    return response.data;
  },

  // Retrieve dashboard analytics.
  getDashboardStats: async () => {
    const response = await api.get("/projects/dashboard/stats");

    return response.data;
  },
};

export default projectService;
