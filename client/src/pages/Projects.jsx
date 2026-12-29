import { useEffect, useState } from "react";

import {
  FolderKanban,
  Plus,
  Search,
  Pencil,
  Trash2,
  CalendarDays,
  X,
  ArrowUpRight,
  LoaderCircle,
} from "lucide-react";

import { useAuth } from "../context/AuthContext";
import projectService from "../services/projectService";
import "./Projects.css";

const initialForm = {
  title: "",
  description: "",
  status: "planning",
  priority: "medium",
  dueDate: "",
};

const statusLabels = {
  planning: "Planning",
  active: "Active",
  "on-hold": "On Hold",
  completed: "Completed",
};

const Projects = () => {
  const { user } = useAuth();

  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");

  const [refreshKey, setRefreshKey] = useState(0);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState(null);
  const [form, setForm] = useState(initialForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const [deletingId, setDeletingId] = useState(null);

  const firstName = user?.name?.trim()?.split(/\s+/)[0] || "Developer";

  // Fetch projects when filters or refresh key change.
  useEffect(() => {
    let cancelled = false;

    const fetchProjects = async () => {
      try {
        setError("");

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

        const response = await projectService.getProjects(filters);

        if (!cancelled) {
          setProjects(response.projects || []);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err.response?.data?.message ||
              "Unable to load projects. Please try again.",
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    fetchProjects();

    return () => {
      cancelled = true;
    };
  }, [search, statusFilter, priorityFilter, refreshKey]);

  // Retry loading projects.
  const handleRefresh = () => {
    setLoading(true);
    setRefreshKey((current) => current + 1);
  };

  // Open create dialog.
  const openCreateModal = () => {
    setEditingProject(null);
    setForm(initialForm);
    setFormError("");
    setModalOpen(true);
  };

  // Open edit dialog.
  const openEditModal = (project) => {
    setEditingProject(project);

    setForm({
      title: project.title || "",
      description: project.description || "",
      status: project.status || "planning",
      priority: project.priority || "medium",
      dueDate: project.dueDate
        ? new Date(project.dueDate).toISOString().slice(0, 10)
        : "",
    });

    setFormError("");
    setModalOpen(true);
  };

  // Close dialog.
  const closeModal = () => {
    if (saving) return;

    setModalOpen(false);
    setEditingProject(null);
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

  // Create or update project.
  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError("");

    if (form.title.trim().length < 3) {
      setFormError("Project title must contain at least 3 characters.");
      return;
    }

    const projectData = {
      title: form.title.trim(),
      description: form.description.trim(),
      status: form.status,
      priority: form.priority,
      dueDate: form.dueDate || null,
    };

    setSaving(true);

    try {
      if (editingProject) {
        await projectService.updateProject(editingProject._id, projectData);
      } else {
        await projectService.createProject(projectData);
      }

      setModalOpen(false);
      setEditingProject(null);
      setForm(initialForm);
      setFormError("");

      // Trigger a fresh project request.
      setLoading(true);
      setRefreshKey((current) => current + 1);
    } catch (err) {
      setFormError(
        err.response?.data?.message ||
          err.response?.data?.errors?.map((item) => item.message).join(", ") ||
          "Unable to save project. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  };

  // Delete project.
  const handleDelete = async (projectId) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this project? This action cannot be undone.",
    );

    if (!confirmed) return;

    setDeletingId(projectId);
    setError("");

    try {
      await projectService.deleteProject(projectId);

      setProjects((current) =>
        current.filter((project) => project._id !== projectId),
      );
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to delete project. Please try again.",
      );
    } finally {
      setDeletingId(null);
    }
  };

  // Format date.
  const formatDate = (date) => {
    if (!date) return "No due date";

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
      return "Date unavailable";
    }

    return parsedDate.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  const getPriorityClass = (priority) => {
    return `priority-${priority || "medium"}`;
  };

  return (
    <>
      <section className="dashboard-content projects-content">
        {/* Welcome section */}
        <div className="projects-welcome">
          <div>
            <span className="welcome-eyebrow">YOUR WORKSPACE</span>

            <h2>Manage your projects, {firstName}.</h2>

            <p>Organize development work and keep track of project progress.</p>
          </div>

          <FolderKanban size={65} strokeWidth={1.2} />
        </div>

        {/* Projects heading */}
        <div className="projects-toolbar">
          <div>
            <h2>All projects</h2>

            <p>
              {projects.length} {projects.length === 1 ? "project" : "projects"}{" "}
              found
            </p>
          </div>

          <button
            className="project-primary-button"
            onClick={openCreateModal}
            type="button"
          >
            <Plus size={18} />
            New project
          </button>
        </div>

        {/* Search and filters */}
        <div className="projects-filters">
          <div className="project-search">
            <Search size={18} />

            <input
              type="search"
              placeholder="Search projects..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              aria-label="Search projects"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            aria-label="Filter by status"
          >
            <option value="">All statuses</option>
            <option value="planning">Planning</option>
            <option value="active">Active</option>
            <option value="on-hold">On Hold</option>
            <option value="completed">Completed</option>
          </select>

          <select
            value={priorityFilter}
            onChange={(event) => setPriorityFilter(event.target.value)}
            aria-label="Filter by priority"
          >
            <option value="">All priorities</option>
            <option value="low">Low priority</option>
            <option value="medium">Medium priority</option>
            <option value="high">High priority</option>
          </select>
        </div>

        {/* Error message */}
        {error && (
          <div className="projects-error" role="alert">
            {error}

            <button
              type="button"
              onClick={handleRefresh}
              aria-label="Retry loading projects"
            >
              Retry
            </button>
          </div>
        )}

        {/* Project content */}
        {loading ? (
          <div className="projects-state">
            <LoaderCircle className="projects-loader" size={30} />

            <p>Loading your projects...</p>
          </div>
        ) : projects.length === 0 ? (
          <div className="projects-empty">
            <div className="projects-empty-icon">
              <FolderKanban size={30} />
            </div>

            <h3>No projects found</h3>

            <p>
              {search || statusFilter || priorityFilter
                ? "Try changing your search or filters."
                : "Create your first project to get started."}
            </p>

            {!search && !statusFilter && !priorityFilter && (
              <button
                className="project-primary-button"
                onClick={openCreateModal}
                type="button"
              >
                <Plus size={17} />
                Create project
              </button>
            )}
          </div>
        ) : (
          <div className="projects-grid">
            {projects.map((project) => (
              <article className="project-card" key={project._id}>
                <div className="project-card-top">
                  <div className="project-card-icon">
                    <FolderKanban size={21} />
                  </div>

                  <div className="project-card-actions">
                    <button
                      type="button"
                      onClick={() => openEditModal(project)}
                      aria-label={`Edit ${project.title}`}
                      title="Edit project"
                    >
                      <Pencil size={16} />
                    </button>

                    <button
                      type="button"
                      className="project-delete-button"
                      onClick={() => handleDelete(project._id)}
                      disabled={deletingId === project._id}
                      aria-label={`Delete ${project.title}`}
                      title="Delete project"
                    >
                      {deletingId === project._id ? (
                        <LoaderCircle size={16} className="projects-loader" />
                      ) : (
                        <Trash2 size={16} />
                      )}
                    </button>
                  </div>
                </div>

                <h3>{project.title}</h3>

                <p className="project-description">
                  {project.description || "No description provided."}
                </p>

                <div className="project-badges">
                  <span className={`project-status status-${project.status}`}>
                    {statusLabels[project.status] || project.status}
                  </span>

                  <span
                    className={`project-priority ${getPriorityClass(
                      project.priority,
                    )}`}
                  >
                    {project.priority || "medium"} priority
                  </span>
                </div>

                <div className="project-card-footer">
                  <span>
                    <CalendarDays size={15} />
                    {formatDate(project.dueDate)}
                  </span>

                  <ArrowUpRight size={17} />
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Create / Edit project modal */}
      {modalOpen && (
        <div
          className="project-modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeModal();
            }
          }}
        >
          <section
            className="project-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="project-modal-title"
          >
            <div className="project-modal-header">
              <div>
                <span className="project-modal-eyebrow">PROJECT DETAILS</span>

                <h2 id="project-modal-title">
                  {editingProject ? "Edit project" : "Create project"}
                </h2>
              </div>

              <button
                type="button"
                className="project-modal-close"
                onClick={closeModal}
                disabled={saving}
                aria-label="Close dialog"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="project-form-field">
                <label htmlFor="project-title">Project title *</label>

                <input
                  id="project-title"
                  name="title"
                  type="text"
                  value={form.title}
                  onChange={handleFormChange}
                  placeholder="e.g. Developer Portfolio"
                  minLength={3}
                  maxLength={100}
                  required
                />
              </div>

              <div className="project-form-field">
                <label htmlFor="project-description">Description</label>

                <textarea
                  id="project-description"
                  name="description"
                  value={form.description}
                  onChange={handleFormChange}
                  placeholder="Describe your project..."
                  maxLength={2000}
                  rows={4}
                />
              </div>

              <div className="project-form-row">
                <div className="project-form-field">
                  <label htmlFor="project-status">Status</label>

                  <select
                    id="project-status"
                    name="status"
                    value={form.status}
                    onChange={handleFormChange}
                  >
                    <option value="planning">Planning</option>
                    <option value="active">Active</option>
                    <option value="on-hold">On Hold</option>
                    <option value="completed">Completed</option>
                  </select>
                </div>

                <div className="project-form-field">
                  <label htmlFor="project-priority">Priority</label>

                  <select
                    id="project-priority"
                    name="priority"
                    value={form.priority}
                    onChange={handleFormChange}
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </select>
                </div>
              </div>

              <div className="project-form-field">
                <label htmlFor="project-due-date">Due date</label>

                <input
                  id="project-due-date"
                  name="dueDate"
                  type="date"
                  value={form.dueDate}
                  onChange={handleFormChange}
                />
              </div>

              {formError && (
                <div className="projects-error" role="alert">
                  {formError}
                </div>
              )}

              <div className="project-modal-actions">
                <button
                  type="button"
                  className="project-cancel-button"
                  onClick={closeModal}
                  disabled={saving}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="project-primary-button"
                  disabled={saving}
                >
                  {saving ? (
                    <>
                      <LoaderCircle size={17} className="projects-loader" />
                      Saving...
                    </>
                  ) : editingProject ? (
                    "Save changes"
                  ) : (
                    "Create project"
                  )}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </>
  );
};

export default Projects;
