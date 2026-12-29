import { useEffect, useState } from "react";

import {
  Bug,
  Plus,
  Search,
  Pencil,
  Trash2,
  CalendarDays,
  X,
  RefreshCw,
  CircleAlert,
  CircleCheck,
  Clock3,
  Circle,
  FolderKanban,
  LoaderCircle,
} from "lucide-react";

import issueService from "../services/issueService";
import projectService from "../services/projectService";

import "./Tasks.css";
import "./Issues.css";

const initialForm = {
  title: "",
  description: "",
  status: "open",
  priority: "medium",
  dueDate: "",
  project: "",
};

const statusLabels = {
  open: "Open",
  "in-progress": "In Progress",
  resolved: "Resolved",
  closed: "Closed",
};

const formatDate = (dateValue) => {
  if (!dateValue) return "No due date";

  const date = new Date(dateValue);

  if (Number.isNaN(date.getTime())) {
    return "No due date";
  }

  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const isOverdue = (dateValue, status) => {
  if (!dateValue || status === "resolved" || status === "closed") {
    return false;
  }

  const dueDate = new Date(dateValue);

  if (Number.isNaN(dueDate.getTime())) {
    return false;
  }

  dueDate.setHours(23, 59, 59, 999);

  return dueDate < new Date();
};

function Issues() {
  const [issues, setIssues] = useState([]);
  const [projects, setProjects] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [projectFilter, setProjectFilter] = useState("");

  const [refreshKey, setRefreshKey] = useState(0);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingIssue, setEditingIssue] = useState(null);
  const [form, setForm] = useState(initialForm);
  const [formError, setFormError] = useState("");

  const [deletingId, setDeletingId] = useState(null);

  // Fetch issues when filters or refresh key change.
  useEffect(() => {
    let cancelled = false;

    const fetchIssues = async () => {
      try {
        const filters = {};

        if (search.trim()) {
          filters.search = search.trim();
        }

        if (statusFilter) {
          filters.status = statusFilter;
        }

        if (priorityFilter) {
          filters.priority = priorityFilter;
        }

        if (projectFilter) {
          filters.project = projectFilter;
        }

        const response = await issueService.getIssues(filters);

        if (!cancelled) {
          setIssues(response.issues || []);
          setError("");
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err.response?.data?.message ||
              "Unable to load issues. Please try again.",
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    fetchIssues();

    return () => {
      cancelled = true;
    };
  }, [search, statusFilter, priorityFilter, projectFilter, refreshKey]);

  // Fetch projects for issue creation and filtering.
  useEffect(() => {
    let cancelled = false;

    const fetchProjects = async () => {
      try {
        const response = await projectService.getProjects();

        if (!cancelled) {
          setProjects(response.projects || []);
        }
      } catch {
        if (!cancelled) {
          setProjects([]);
        }
      }
    };

    fetchProjects();

    return () => {
      cancelled = true;
    };
  }, []);

  // Refresh issues.
  const handleRefresh = () => {
    setLoading(true);
    setError("");
    setRefreshKey((current) => current + 1);
  };

  // Open create modal.
  const openCreateModal = () => {
    setEditingIssue(null);

    setForm({
      ...initialForm,
      project: projects[0]?._id || "",
    });

    setFormError("");
    setModalOpen(true);
  };

  // Open edit modal.
  const openEditModal = (issue) => {
    const projectId =
      typeof issue.project === "object" ? issue.project?._id : issue.project;

    setEditingIssue(issue);

    setForm({
      title: issue.title || "",
      description: issue.description || "",
      status: issue.status || "open",
      priority: issue.priority || "medium",
      dueDate: issue.dueDate
        ? new Date(issue.dueDate).toISOString().slice(0, 10)
        : "",
      project: projectId || "",
    });

    setFormError("");
    setModalOpen(true);
  };

  // Close modal.
  const closeModal = () => {
    if (saving) return;

    setModalOpen(false);
    setEditingIssue(null);
    setForm(initialForm);
    setFormError("");
  };

  // Handle form changes.
  const handleFormChange = (event) => {
    const { name, value } = event.target;

    setForm((current) => ({
      ...current,
      [name]: value,
    }));
  };

  // Create or update issue.
  const handleSubmit = async (event) => {
    event.preventDefault();

    setFormError("");

    if (form.title.trim().length < 3) {
      setFormError("Issue title must contain at least 3 characters.");
      return;
    }

    if (!form.project) {
      setFormError("Please select a project.");
      return;
    }

    const issueData = {
      title: form.title.trim(),
      description: form.description.trim(),
      status: form.status,
      priority: form.priority,
      dueDate: form.dueDate || null,
      project: form.project,
    };

    setSaving(true);

    try {
      if (editingIssue) {
        await issueService.updateIssue(editingIssue._id, issueData);
      } else {
        await issueService.createIssue(issueData);
      }

      setModalOpen(false);
      setEditingIssue(null);
      setForm(initialForm);
      setFormError("");

      // Trigger one fresh request.
      setLoading(true);
      setError("");
      setRefreshKey((current) => current + 1);
    } catch (err) {
      setFormError(
        err.response?.data?.message ||
          err.response?.data?.errors?.map((item) => item.message).join(", ") ||
          "Unable to save the issue. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  };

  // Delete issue.
  const handleDelete = async (issue) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${issue.title}"?`,
    );

    if (!confirmed) return;

    setDeletingId(issue._id);
    setError("");

    try {
      await issueService.deleteIssue(issue._id);

      setIssues((current) => current.filter((item) => item._id !== issue._id));
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to delete the issue. Please try again.",
      );
    } finally {
      setDeletingId(null);
    }
  };

  // Resolve project name.
  const getProjectName = (issue) => {
    if (issue.project && typeof issue.project === "object") {
      return issue.project.title || "Unknown project";
    }

    const matchingProject = projects.find(
      (project) => project._id === issue.project,
    );

    return matchingProject?.title || "Unknown project";
  };

  // Issue statistics.
  const openCount = issues.filter((issue) => issue.status === "open").length;

  const inProgressCount = issues.filter(
    (issue) => issue.status === "in-progress",
  ).length;

  const resolvedCount = issues.filter(
    (issue) => issue.status === "resolved" || issue.status === "closed",
  ).length;

  return (
    <>
      <section className="dashboard-content tasks-content">
        {/* Page heading */}
        <div className="tasks-heading">
          <div>
            <div className="tasks-eyebrow">PROJECT WORKSPACE</div>

            <h1>Issues</h1>

            <p className="tasks-subtitle">
              Track, prioritize, and resolve project issues.
            </p>
          </div>

          <button
            className="tasks-primary-button"
            onClick={openCreateModal}
            disabled={projects.length === 0}
            title={
              projects.length === 0
                ? "Create a project before adding issues"
                : "Create a new issue"
            }
            type="button"
          >
            <Plus size={18} />
            <span>New Issue</span>
          </button>
        </div>

        {/* Issue statistics */}
        <div className="tasks-stats">
          <div className="tasks-stat-card">
            <div className="tasks-stat-icon">
              <Bug size={20} />
            </div>

            <div>
              <span>Total Issues</span>
              <strong>{issues.length}</strong>
            </div>
          </div>

          <div className="tasks-stat-card">
            <div className="tasks-stat-icon issue-stat-open">
              <CircleAlert size={20} />
            </div>

            <div>
              <span>Open</span>
              <strong>{openCount}</strong>
            </div>
          </div>

          <div className="tasks-stat-card">
            <div className="tasks-stat-icon issue-stat-progress">
              <Clock3 size={20} />
            </div>

            <div>
              <span>In Progress</span>
              <strong>{inProgressCount}</strong>
            </div>
          </div>

          <div className="tasks-stat-card">
            <div className="tasks-stat-icon issue-stat-resolved">
              <CircleCheck size={20} />
            </div>

            <div>
              <span>Resolved</span>
              <strong>{resolvedCount}</strong>
            </div>
          </div>
        </div>

        {/* Search and filters */}
        <div className="tasks-toolbar">
          <div className="tasks-search">
            <Search size={18} />

            <input
              type="search"
              placeholder="Search issues..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              aria-label="Search issues"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            aria-label="Filter by status"
          >
            <option value="">All statuses</option>
            <option value="open">Open</option>
            <option value="in-progress">In Progress</option>
            <option value="resolved">Resolved</option>
            <option value="closed">Closed</option>
          </select>

          <select
            value={priorityFilter}
            onChange={(event) => setPriorityFilter(event.target.value)}
            aria-label="Filter by priority"
          >
            <option value="">All priorities</option>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="critical">Critical</option>
          </select>

          <select
            value={projectFilter}
            onChange={(event) => setProjectFilter(event.target.value)}
            aria-label="Filter by project"
          >
            <option value="">All projects</option>

            {projects.map((project) => (
              <option key={project._id} value={project._id}>
                {project.title}
              </option>
            ))}
          </select>

          <button
            className="task-action-button"
            type="button"
            onClick={handleRefresh}
            title="Refresh issues"
            aria-label="Refresh issues"
            disabled={loading}
          >
            <RefreshCw size={17} />
          </button>
        </div>

        {/* Error message */}
        {error && (
          <div className="tasks-error" role="alert">
            <span>{error}</span>

            <button type="button" onClick={handleRefresh} disabled={loading}>
              <RefreshCw size={15} />
              Retry
            </button>
          </div>
        )}

        {/* Issue list */}
        {loading ? (
          <div className="tasks-loading">
            <LoaderCircle size={28} className="projects-loader" />
            <p>Loading issues...</p>
          </div>
        ) : issues.length === 0 ? (
          <div className="tasks-empty">
            <div className="tasks-empty-icon">
              <Bug size={30} />
            </div>

            <h3>No issues found</h3>

            <p>
              {projects.length === 0
                ? "Create a project first, then you can start tracking issues."
                : search || statusFilter || priorityFilter || projectFilter
                  ? "Try changing your search or filters."
                  : "Create your first issue to start tracking project problems."}
            </p>

            {projects.length > 0 &&
              !search &&
              !statusFilter &&
              !priorityFilter &&
              !projectFilter && (
                <button
                  className="tasks-primary-button"
                  onClick={openCreateModal}
                  type="button"
                >
                  <Plus size={18} />
                  Create Issue
                </button>
              )}
          </div>
        ) : (
          <div className="tasks-list">
            {issues.map((issue) => {
              const overdue = isOverdue(issue.dueDate, issue.status);

              return (
                <article className="task-card" key={issue._id}>
                  <div className="task-card-main">
                    <div className="task-card-title-row">
                      <h3>{issue.title}</h3>

                      <span className={`task-status status-${issue.status}`}>
                        {statusLabels[issue.status] || issue.status}
                      </span>
                    </div>

                    {issue.description && (
                      <p className="task-description">{issue.description}</p>
                    )}

                    <div className="task-metadata">
                      <span className="task-project">
                        <FolderKanban size={15} />
                        {getProjectName(issue)}
                      </span>

                      <span
                        className={`task-priority priority-${issue.priority}`}
                      >
                        <Circle size={9} />

                        {issue.priority === "critical"
                          ? "Critical"
                          : issue.priority
                            ? issue.priority.charAt(0).toUpperCase() +
                              issue.priority.slice(1)
                            : "Medium"}
                      </span>

                      <span
                        className={`task-due-date ${overdue ? "overdue" : ""}`}
                      >
                        <CalendarDays size={15} />

                        {overdue ? "Overdue: " : ""}
                        {formatDate(issue.dueDate)}
                      </span>
                    </div>
                  </div>

                  <div className="task-card-actions">
                    <button
                      className="task-action-button"
                      type="button"
                      onClick={() => openEditModal(issue)}
                      title="Edit issue"
                      aria-label={`Edit ${issue.title}`}
                    >
                      <Pencil size={16} />
                    </button>

                    <button
                      className="task-action-button delete"
                      type="button"
                      onClick={() => handleDelete(issue)}
                      title="Delete issue"
                      aria-label={`Delete ${issue.title}`}
                      disabled={deletingId === issue._id}
                    >
                      {deletingId === issue._id ? (
                        <LoaderCircle size={16} className="projects-loader" />
                      ) : (
                        <Trash2 size={16} />
                      )}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Create / Edit issue modal */}
      {modalOpen && (
        <div
          className="tasks-modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeModal();
            }
          }}
        >
          <div
            className="tasks-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="issue-modal-title"
          >
            <div className="tasks-modal-header">
              <div>
                <h2 id="issue-modal-title">
                  {editingIssue ? "Edit Issue" : "Create New Issue"}
                </h2>

                <p>
                  {editingIssue
                    ? "Update the issue details."
                    : "Add an issue to one of your projects."}
                </p>
              </div>

              <button
                className="tasks-modal-close"
                type="button"
                onClick={closeModal}
                disabled={saving}
                aria-label="Close dialog"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="tasks-form-group">
                <label htmlFor="issue-title">Issue title *</label>

                <input
                  id="issue-title"
                  name="title"
                  type="text"
                  placeholder="e.g. Login validation is failing"
                  value={form.title}
                  onChange={handleFormChange}
                  minLength={3}
                  maxLength={100}
                  required
                />
              </div>

              <div className="tasks-form-group">
                <label htmlFor="issue-description">Description</label>

                <textarea
                  id="issue-description"
                  name="description"
                  placeholder="Describe the issue and its expected behavior..."
                  value={form.description}
                  onChange={handleFormChange}
                  rows={4}
                  maxLength={2000}
                />
              </div>

              <div className="tasks-form-group">
                <label htmlFor="issue-project">Project *</label>

                <select
                  id="issue-project"
                  name="project"
                  value={form.project}
                  onChange={handleFormChange}
                  required
                >
                  <option value="">Select a project</option>

                  {projects.map((project) => (
                    <option key={project._id} value={project._id}>
                      {project.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="tasks-form-row">
                <div className="tasks-form-group">
                  <label htmlFor="issue-status">Status</label>

                  <select
                    id="issue-status"
                    name="status"
                    value={form.status}
                    onChange={handleFormChange}
                  >
                    <option value="open">Open</option>
                    <option value="in-progress">In Progress</option>
                    <option value="resolved">Resolved</option>
                    <option value="closed">Closed</option>
                  </select>
                </div>

                <div className="tasks-form-group">
                  <label htmlFor="issue-priority">Priority</label>

                  <select
                    id="issue-priority"
                    name="priority"
                    value={form.priority}
                    onChange={handleFormChange}
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="critical">Critical</option>
                  </select>
                </div>
              </div>

              <div className="tasks-form-group">
                <label htmlFor="issue-due-date">Due date</label>

                <input
                  id="issue-due-date"
                  name="dueDate"
                  type="date"
                  value={form.dueDate}
                  onChange={handleFormChange}
                />
              </div>

              {formError && (
                <div className="tasks-form-error" role="alert">
                  {formError}
                </div>
              )}

              <div className="tasks-modal-actions">
                <button
                  type="button"
                  className="tasks-cancel-button"
                  onClick={closeModal}
                  disabled={saving}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="tasks-primary-button"
                  disabled={saving}
                >
                  {saving ? (
                    <>
                      <LoaderCircle size={17} className="projects-loader" />
                      Saving...
                    </>
                  ) : editingIssue ? (
                    "Save Changes"
                  ) : (
                    "Create Issue"
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

export default Issues;
