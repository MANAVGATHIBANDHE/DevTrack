import { useEffect, useState } from "react";

import {
  Plus,
  Search,
  ListTodo,
  FolderKanban,
  Pencil,
  Trash2,
  CalendarDays,
  X,
  RefreshCw,
  CheckCircle2,
  Circle,
  Clock3,
  LoaderCircle,
} from "lucide-react";

import taskService from "../services/taskService";
import projectService from "../services/projectService";
import "./Tasks.css";

const initialForm = {
  title: "",
  description: "",
  status: "todo",
  priority: "medium",
  dueDate: "",
  project: "",
};

const statusLabels = {
  todo: "To Do",
  "in-progress": "In Progress",
  done: "Done",
};

const formatDate = (date) => {
  if (!date) return "No due date";

  const [year, month, day] = date.slice(0, 10).split("-").map(Number);

  return new Date(year, month - 1, day).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const isOverdue = (date, status) => {
  if (!date || status === "done") return false;

  const [year, month, day] = date.slice(0, 10).split("-").map(Number);

  const dueDate = new Date(year, month - 1, day);
  const today = new Date();

  today.setHours(0, 0, 0, 0);

  return dueDate < today;
};

function Tasks() {
  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [projectFilter, setProjectFilter] = useState("");

  const [refreshKey, setRefreshKey] = useState(0);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [form, setForm] = useState(initialForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const [deletingId, setDeletingId] = useState(null);

  // Fetch tasks whenever filters or refresh key change.
  useEffect(() => {
    let cancelled = false;

    const fetchTasks = async () => {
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

        const response = await taskService.getTasks(filters);

        if (!cancelled) {
          setTasks(response.tasks || []);
          setError("");
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err.response?.data?.message ||
              "Unable to load tasks. Please try again.",
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    fetchTasks();

    return () => {
      cancelled = true;
    };
  }, [search, statusFilter, priorityFilter, projectFilter, refreshKey]);

  // Fetch projects for task creation and filtering.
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

  // Retry task loading.
  const handleRefresh = () => {
    setLoading(true);
    setError("");
    setRefreshKey((current) => current + 1);
  };

  // Open create task modal.
  const openCreateModal = () => {
    setEditingTask(null);

    setForm({
      ...initialForm,
      project: projects[0]?._id || "",
    });

    setFormError("");
    setModalOpen(true);
  };

  // Open edit task modal.
  const openEditModal = (task) => {
    setEditingTask(task);

    setForm({
      title: task.title || "",
      description: task.description || "",
      status: task.status || "todo",
      priority: task.priority || "medium",
      dueDate: task.dueDate ? task.dueDate.slice(0, 10) : "",
      project:
        typeof task.project === "object"
          ? task.project?._id || ""
          : task.project || "",
    });

    setFormError("");
    setModalOpen(true);
  };

  // Close modal.
  const closeModal = () => {
    if (saving) return;

    setModalOpen(false);
    setEditingTask(null);
    setForm(initialForm);
    setFormError("");
  };

  // Handle form changes.
  const handleChange = (event) => {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  // Create or update task.
  const handleSubmit = async (event) => {
    event.preventDefault();

    setFormError("");

    if (form.title.trim().length < 3) {
      setFormError("Task title must contain at least 3 characters.");
      return;
    }

    if (!form.project) {
      setFormError("Please select a project.");
      return;
    }

    const payload = {
      ...form,
      title: form.title.trim(),
      description: form.description.trim(),
      dueDate: form.dueDate || null,
    };

    setSaving(true);

    try {
      if (editingTask) {
        await taskService.updateTask(editingTask._id, payload);
      } else {
        await taskService.createTask(payload);
      }

      setModalOpen(false);
      setEditingTask(null);
      setForm(initialForm);
      setFormError("");

      // Reload tasks after successful save.
      setLoading(true);
      setError("");
      setRefreshKey((current) => current + 1);
    } catch (err) {
      setFormError(
        err.response?.data?.message ||
          err.response?.data?.errors?.map((item) => item.message).join(", ") ||
          "Unable to save task. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  };

  // Delete task.
  const handleDelete = async (taskId) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this task? This action cannot be undone.",
    );

    if (!confirmed) return;

    setDeletingId(taskId);
    setError("");

    try {
      await taskService.deleteTask(taskId);

      setTasks((previous) => previous.filter((task) => task._id !== taskId));
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to delete task. Please try again.",
      );
    } finally {
      setDeletingId(null);
    }
  };

  // Task statistics.
  const todoCount = tasks.filter((task) => task.status === "todo").length;

  const inProgressCount = tasks.filter(
    (task) => task.status === "in-progress",
  ).length;

  const completedCount = tasks.filter((task) => task.status === "done").length;

  return (
    <>
      <section className="dashboard-content tasks-content">
        {/* Page heading */}
        <div className="tasks-heading">
          <div>
            <p className="tasks-eyebrow">WORKSPACE MANAGEMENT</p>

            <h1>Tasks</h1>

            <p className="tasks-subtitle">
              Organize, track, and complete your project tasks.
            </p>
          </div>

          <button
            className="tasks-primary-button"
            onClick={openCreateModal}
            disabled={projects.length === 0}
            title={
              projects.length === 0
                ? "Create a project first"
                : "Create a new task"
            }
            type="button"
          >
            <Plus size={18} />
            New Task
          </button>
        </div>

        {/* Task statistics */}
        <div className="tasks-stats">
          <div className="tasks-stat-card">
            <div className="tasks-stat-icon total">
              <ListTodo size={20} />
            </div>

            <div>
              <span>Total Tasks</span>
              <strong>{tasks.length}</strong>
            </div>
          </div>

          <div className="tasks-stat-card">
            <div className="tasks-stat-icon todo">
              <Circle size={20} />
            </div>

            <div>
              <span>To Do</span>
              <strong>{todoCount}</strong>
            </div>
          </div>

          <div className="tasks-stat-card">
            <div className="tasks-stat-icon progress">
              <Clock3 size={20} />
            </div>

            <div>
              <span>In Progress</span>
              <strong>{inProgressCount}</strong>
            </div>
          </div>

          <div className="tasks-stat-card">
            <div className="tasks-stat-icon completed">
              <CheckCircle2 size={20} />
            </div>

            <div>
              <span>Completed</span>
              <strong>{completedCount}</strong>
            </div>
          </div>
        </div>

        {/* Search and filters */}
        <div className="tasks-toolbar">
          <div className="tasks-search">
            <Search size={18} />

            <input
              type="search"
              placeholder="Search tasks..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              aria-label="Search tasks"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            aria-label="Filter by status"
          >
            <option value="">All Statuses</option>
            <option value="todo">To Do</option>
            <option value="in-progress">In Progress</option>
            <option value="done">Done</option>
          </select>

          <select
            value={priorityFilter}
            onChange={(event) => setPriorityFilter(event.target.value)}
            aria-label="Filter by priority"
          >
            <option value="">All Priorities</option>
            <option value="low">Low Priority</option>
            <option value="medium">Medium Priority</option>
            <option value="high">High Priority</option>
          </select>

          <select
            value={projectFilter}
            onChange={(event) => setProjectFilter(event.target.value)}
            aria-label="Filter by project"
          >
            <option value="">All Projects</option>

            {projects.map((project) => (
              <option key={project._id} value={project._id}>
                {project.title}
              </option>
            ))}
          </select>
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

        {/* Task list */}
        {loading ? (
          <div className="tasks-loading">
            <LoaderCircle size={28} className="projects-loader" />
            <p>Loading tasks...</p>
          </div>
        ) : tasks.length === 0 ? (
          <div className="tasks-empty">
            <div className="tasks-empty-icon">
              <ListTodo size={30} />
            </div>

            <h3>No tasks found</h3>

            <p>
              {projects.length === 0
                ? "Create a project before adding tasks."
                : search || statusFilter || priorityFilter || projectFilter
                  ? "Try changing your search or filters."
                  : "Create your first task to get started."}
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
                  <Plus size={17} />
                  Create Task
                </button>
              )}
          </div>
        ) : (
          <div className="tasks-list">
            {tasks.map((task) => {
              const overdue = isOverdue(task.dueDate, task.status);

              return (
                <article className="task-card" key={task._id}>
                  <div className="task-card-main">
                    <div className="task-card-title-row">
                      <h3>{task.title}</h3>

                      <span className={`task-status status-${task.status}`}>
                        {statusLabels[task.status] || task.status}
                      </span>
                    </div>

                    {task.description && (
                      <p className="task-description">{task.description}</p>
                    )}

                    <div className="task-metadata">
                      <span className="task-project">
                        <FolderKanban size={15} />
                        {task.project?.title || "Project"}
                      </span>

                      <span
                        className={`task-priority priority-${task.priority}`}
                      >
                        {task.priority || "medium"} priority
                      </span>

                      <span
                        className={`task-due-date ${overdue ? "overdue" : ""}`}
                      >
                        <CalendarDays size={15} />
                        {overdue ? "Overdue: " : ""}
                        {formatDate(task.dueDate)}
                      </span>
                    </div>
                  </div>

                  <div className="task-card-actions">
                    <button
                      className="task-action-button"
                      onClick={() => openEditModal(task)}
                      title="Edit task"
                      aria-label={`Edit ${task.title}`}
                      type="button"
                    >
                      <Pencil size={16} />
                    </button>

                    <button
                      className="task-action-button delete"
                      onClick={() => handleDelete(task._id)}
                      title="Delete task"
                      aria-label={`Delete ${task.title}`}
                      type="button"
                      disabled={deletingId === task._id}
                    >
                      {deletingId === task._id ? (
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

      {/* Create / Edit task modal */}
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
            aria-labelledby="task-modal-title"
          >
            <div className="tasks-modal-header">
              <div>
                <h2 id="task-modal-title">
                  {editingTask ? "Edit Task" : "Create Task"}
                </h2>

                <p>
                  {editingTask
                    ? "Update your task details."
                    : "Add a new task to your project."}
                </p>
              </div>

              <button
                className="tasks-modal-close"
                onClick={closeModal}
                disabled={saving}
                aria-label="Close modal"
                type="button"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="tasks-form-group">
                <label htmlFor="task-title">Task Title *</label>

                <input
                  id="task-title"
                  name="title"
                  type="text"
                  value={form.title}
                  onChange={handleChange}
                  placeholder="Enter task title"
                  minLength={3}
                  maxLength={100}
                  required
                />
              </div>

              <div className="tasks-form-group">
                <label htmlFor="task-description">Description</label>

                <textarea
                  id="task-description"
                  name="description"
                  value={form.description}
                  onChange={handleChange}
                  placeholder="Describe this task..."
                  rows={3}
                  maxLength={2000}
                />
              </div>

              <div className="tasks-form-row">
                <div className="tasks-form-group">
                  <label htmlFor="task-status">Status</label>

                  <select
                    id="task-status"
                    name="status"
                    value={form.status}
                    onChange={handleChange}
                  >
                    <option value="todo">To Do</option>
                    <option value="in-progress">In Progress</option>
                    <option value="done">Done</option>
                  </select>
                </div>

                <div className="tasks-form-group">
                  <label htmlFor="task-priority">Priority</label>

                  <select
                    id="task-priority"
                    name="priority"
                    value={form.priority}
                    onChange={handleChange}
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </select>
                </div>
              </div>

              <div className="tasks-form-group">
                <label htmlFor="task-project">Project *</label>

                <select
                  id="task-project"
                  name="project"
                  value={form.project}
                  onChange={handleChange}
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

              <div className="tasks-form-group">
                <label htmlFor="task-due-date">Due Date</label>

                <input
                  id="task-due-date"
                  type="date"
                  name="dueDate"
                  value={form.dueDate}
                  onChange={handleChange}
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
                  ) : editingTask ? (
                    "Save Changes"
                  ) : (
                    "Create Task"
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

export default Tasks;
