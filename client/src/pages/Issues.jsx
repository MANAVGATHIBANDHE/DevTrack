import { useCallback, useEffect, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  FolderKanban,
  Bug,
  Settings,
  Plus,
  Search,
  Pencil,
  Trash2,
  CalendarDays,
  X,
  RefreshCw,
  LogOut,
  CircleAlert,
  CircleCheck,
  Clock3,
  Circle,
} from "lucide-react";

import { useAuth } from "../context/AuthContext";
import issueService from "../services/issueService";
import projectService from "../services/projectService";
import NotificationBell from "../components/NotificationBell";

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

  if (Number.isNaN(date.getTime())) return "No due date";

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
  dueDate.setHours(23, 59, 59, 999);

  return dueDate < new Date();
};

function Issues() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const [issues, setIssues] = useState([]);
  const [projects, setProjects] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [projectFilter, setProjectFilter] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingIssue, setEditingIssue] = useState(null);
  const [form, setForm] = useState(initialForm);
  const [formError, setFormError] = useState("");

  const loadIssues = useCallback(async () => {
    try {

      const filters = {};

      if (search.trim()) filters.search = search.trim();
      if (statusFilter) filters.status = statusFilter;
      if (priorityFilter) filters.priority = priorityFilter;
      if (projectFilter) filters.project = projectFilter;

      const response = await issueService.getIssues(filters);
      setIssues(response.issues || []);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to load issues. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, priorityFilter, projectFilter]);

  useEffect(() => {
    let cancelled = false;

    projectService
      .getProjects()
      .then((response) => {
        if (!cancelled) {
          setProjects(response.projects || []);
        }
      })
      .catch((err) => {
        console.error("Unable to load projects:", err);

        if (!cancelled) {
          setProjects([]);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    const filters = {};

    if (search.trim()) filters.search = search.trim();
    if (statusFilter) filters.status = statusFilter;
    if (priorityFilter) filters.priority = priorityFilter;
    if (projectFilter) filters.project = projectFilter;

    issueService
      .getIssues(filters)
      .then((response) => {
        if (!cancelled) {
          setIssues(response.issues || []);
          setError("");
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err.response?.data?.message ||
              "Unable to load issues. Please try again.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [search, statusFilter, priorityFilter, projectFilter]);

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const openCreateModal = () => {
    setEditingIssue(null);
    setForm({
      ...initialForm,
      project: projects[0]?._id || "",
    });
    setFormError("");
    setModalOpen(true);
  };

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

  const closeModal = () => {
    if (saving) return;

    setModalOpen(false);
    setEditingIssue(null);
    setForm(initialForm);
    setFormError("");
  };

  const handleFormChange = (event) => {
    const { name, value } = event.target;

    setForm((current) => ({
      ...current,
      [name]: value,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError("");

    if (!form.title.trim()) {
      setFormError("Issue title is required.");
      return;
    }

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

    try {
      setSaving(true);

      if (editingIssue) {
        await issueService.updateIssue(editingIssue._id, issueData);
      } else {
        await issueService.createIssue(issueData);
      }

      setModalOpen(false);
      setEditingIssue(null);
      setForm(initialForm);

      await loadIssues();
    } catch (err) {
      setFormError(
        err.response?.data?.message ||
          "Unable to save the issue. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (issue) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${issue.title}"?`,
    );

    if (!confirmed) return;

    try {
      setError("");
      await issueService.deleteIssue(issue._id);
      await loadIssues();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to delete the issue. Please try again.",
      );
    }
  };

  const getProjectName = (issue) => {
    if (issue.project && typeof issue.project === "object") {
      return issue.project.title || "Unknown project";
    }

    const matchingProject = projects.find(
      (project) => project._id === issue.project,
    );

    return matchingProject?.title || "Unknown project";
  };

  const getUserInitial = () => {
    return user?.name?.charAt(0)?.toUpperCase() || "U";
  };

  const openCount = issues.filter((issue) => issue.status === "open").length;

  const inProgressCount = issues.filter(
    (issue) => issue.status === "in-progress",
  ).length;

  const resolvedCount = issues.filter(
    (issue) => issue.status === "resolved" || issue.status === "closed",
  ).length;

  return (
    <div className="dashboard-layout">
      <aside className="dashboard-sidebar">
        <div className="dashboard-logo">
          <div className="brand-mark">D</div>
          <span>DevTrack</span>
        </div>

        <div className="sidebar-section-label">WORKSPACE</div>

        <nav className="dashboard-nav">
          <NavLink
            to="/dashboard"
            className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}
          >
            <LayoutDashboard size={19} />
            <span>Overview</span>
          </NavLink>

          <NavLink
            to="/projects"
            className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}
          >
            <FolderKanban size={19} />
            <span>Projects</span>
          </NavLink>

          <NavLink
            to="/tasks"
            className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}
          >
            <CircleCheck size={19} />
            <span>Tasks</span>
          </NavLink>

          <NavLink
            to="/issues"
            className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}
          >
            <Bug size={19} />
            <span>Issues</span>
          </NavLink>
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-section-label">PREFERENCES</div>

          <NavLink
            to="/settings"
            className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}
          >
            <Settings size={19} />
            <span>Settings</span>
          </NavLink>

          <button className="logout-button" onClick={handleLogout}>
            <LogOut size={19} />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      <main className="dashboard-main">
        <header className="dashboard-header">
          <div>
            <span className="dashboard-breadcrumb">WORKSPACE / ISSUES</span>
            <h1>Issues</h1>
          </div>

          <div className="dashboard-header-actions">
            <NotificationBell />

            <NavLink
              to="/profile"
              className="header-profile-link"
              aria-label="Open your profile"
              title="Open profile"
            >
              <div className="user-avatar">{getUserInitial()}</div>

              <div className="header-user-info">
                <strong>{user?.name || "Developer"}</strong>
                <span>{user?.role || "user"}</span>
              </div>
            </NavLink>
          </div>
        </header>

        <section className="dashboard-content tasks-content">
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
            >
              <Plus size={18} />
              <span>New Issue</span>
            </button>
          </div>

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

          <div className="tasks-toolbar">
            <div className="tasks-search">
              <Search size={18} />
              <input
                type="text"
                placeholder="Search issues..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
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
              onClick={loadIssues}
              title="Refresh issues"
              aria-label="Refresh issues"
            >
              <RefreshCw size={17} />
            </button>
          </div>

          {error && (
            <div className="tasks-error">
              <span>{error}</span>
              <button type="button" onClick={loadIssues}>
                Retry
              </button>
            </div>
          )}

          {loading ? (
            <div className="tasks-loading">
              <div className="tasks-spinner" />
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

              {projects.length > 0 && (
                <button
                  className="tasks-primary-button"
                  onClick={openCreateModal}
                >
                  <Plus size={18} />
                  Create Issue
                </button>
              )}
            </div>
          ) : (
            <div className="tasks-list">
              {issues.map((issue) => (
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
                          : issue.priority?.charAt(0).toUpperCase() +
                            issue.priority?.slice(1)}
                      </span>

                      <span
                        className={`task-due-date ${
                          isOverdue(issue.dueDate, issue.status)
                            ? "overdue"
                            : ""
                        }`}
                      >
                        <CalendarDays size={15} />
                        {isOverdue(issue.dueDate, issue.status)
                          ? "Overdue: "
                          : ""}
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
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>

      {modalOpen && (
        <div
          className="tasks-modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeModal();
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

              {formError && <div className="tasks-form-error">{formError}</div>}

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
                  {saving
                    ? "Saving..."
                    : editingIssue
                      ? "Save Changes"
                      : "Create Issue"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default Issues;
