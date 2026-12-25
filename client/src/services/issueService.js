import api from "./api";

const issueService = {
  // Retrieve issues with optional filters.
  getIssues: async (filters = {}) => {
    const response = await api.get("/issues", {
      params: filters,
    });

    return response.data;
  },

  // Retrieve one issue.
  getIssue: async (issueId) => {
    const response = await api.get(`/issues/${issueId}`);

    return response.data;
  },

  // Create an issue.
  createIssue: async (issueData) => {
    const response = await api.post("/issues", issueData);

    return response.data;
  },

  // Update an issue.
  updateIssue: async (issueId, issueData) => {
    const response = await api.patch(`/issues/${issueId}`, issueData);

    return response.data;
  },

  // Delete an issue.
  deleteIssue: async (issueId) => {
    const response = await api.delete(`/issues/${issueId}`);

    return response.data;
  },
};

export default issueService;
