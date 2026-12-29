import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import {
  FolderKanban,
  CircleCheck,
  Bug,
  Plus,
  ArrowUpRight,
  Clock3,
  AlertCircle,
  RefreshCw,
  Activity,
} from "lucide-react";

import { useAuth } from "../context/AuthContext";
import projectService from "../services/projectService";

const formatDate = (date) => {
  if (!date) return "No update date";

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

const formatStatus = (status) => {
  if (!status) return "Unknown";

  return status
    .replace(/-/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
};

const Dashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [stats, setStats] = useState(null);
  const [recentProjects, setRecentProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    const fetchDashboard = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await projectService.getDashboardStats();

        if (!cancelled) {
          setStats(response?.stats || null);
          setRecentProjects(response?.recentProjects || []);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err.response?.data?.message ||
              "Unable to load dashboard analytics. Please try again.",
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    fetchDashboard();

    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  const firstName = user?.name?.trim()?.split(/\s+/)[0] || "Developer";

  const metricCards = [
    {
      label: "Total Projects",
      value: stats?.totalProjects ?? 0,
      icon: FolderKanban,
      color: "purple",
    },
    {
      label: "Active Projects",
      value: stats?.activeProjects ?? 0,
      icon: Activity,
      color: "blue",
    },
    {
      label: "Completed Projects",
      value: stats?.completedProjects ?? 0,
      icon: CircleCheck,
      color: "green",
    },
    {
      label: "Planning Projects",
      value: stats?.planningProjects ?? 0,
      icon: Clock3,
      color: "orange",
    },
    {
      label: "High Priority",
      value: stats?.highPriorityProjects ?? 0,
      icon: AlertCircle,
      color: "red",
    },
    {
      label: "On Hold",
      value: stats?.onHoldProjects ?? 0,
      icon: Clock3,
      color: "gray",
    },
  ];

  const workspaceTools = [
    {
      title: "Projects",
      description: "Organize your development work into dedicated projects.",
      icon: FolderKanban,
      color: "purple",
      status: "Available now",
      path: "/projects",
    },
    {
      title: "Tasks",
      description: "Create tasks, organize priorities, and track progress.",
      icon: CircleCheck,
      color: "blue",
      status: "Available now",
      path: "/tasks",
    },
    {
      title: "Issue tracking",
      description: "Record bugs, prioritize issues, and manage resolutions.",
      icon: Bug,
      color: "orange",
      status: "Available now",
      path: "/issues",
    },
  ];

  return (
    <section className="dashboard-content">
      {/* Welcome section */}
      <section className="welcome-banner">
        <div>
          <span className="welcome-eyebrow">YOUR WORKSPACE</span>

          <h2>Welcome back, {firstName}!</h2>

          <p>
            Your development workspace is ready. Let's organize your next big
            idea.
          </p>
        </div>

        <div className="welcome-decoration" aria-hidden="true">
          <FolderKanban size={76} strokeWidth={1.2} />
        </div>
      </section>

      {/* Project analytics */}
      <section className="analytics-section">
        <div className="section-heading analytics-heading">
          <div>
            <h2>Project analytics</h2>
            <p>Live overview of your project workspace.</p>
          </div>

          <button
            type="button"
            className="analytics-refresh-button"
            onClick={() => setRefreshKey((current) => current + 1)}
            disabled={loading}
          >
            <RefreshCw size={15} />
            Refresh
          </button>
        </div>

        {error && (
          <div className="dashboard-error" role="alert">
            <AlertCircle size={19} />

            <span>{error}</span>

            <button
              type="button"
              onClick={() => setRefreshKey((current) => current + 1)}
            >
              Retry
            </button>
          </div>
        )}

        <div className="analytics-grid">
          {metricCards.map((metric) => {
            const Icon = metric.icon;

            return (
              <article className="analytics-card" key={metric.label}>
                <div className={`analytics-icon ${metric.color}`}>
                  <Icon size={20} />
                </div>

                <div className="analytics-card-info">
                  <span>{metric.label}</span>

                  <strong>
                    {loading ? (
                      <span
                        className="analytics-skeleton"
                        aria-label="Loading"
                      />
                    ) : error && !stats ? (
                      "—"
                    ) : (
                      metric.value
                    )}
                  </strong>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Recent projects */}
      <section className="recent-projects-section">
        <div className="section-heading recent-projects-heading">
          <div>
            <h2>Recent projects</h2>
            <p>Your latest updated development projects.</p>
          </div>

          <button
            type="button"
            className="view-all-button"
            onClick={() => navigate("/projects")}
          >
            View all projects
            <ArrowUpRight size={16} />
          </button>
        </div>

        <div className="recent-projects-container">
          {loading ? (
            <div className="recent-projects-message">
              Loading recent projects...
            </div>
          ) : error && !stats ? (
            <div className="recent-projects-message">
              Project information is currently unavailable.
            </div>
          ) : recentProjects.length === 0 ? (
            <div className="recent-projects-empty">
              <FolderKanban size={30} />

              <h3>No projects yet</h3>

              <p>Create your first project to see it here.</p>

              <button type="button" onClick={() => navigate("/projects")}>
                Create a project
              </button>
            </div>
          ) : (
            <div className="recent-projects-list">
              {recentProjects.map((project) => (
                <button
                  type="button"
                  className="recent-project-item"
                  key={project._id}
                  onClick={() => navigate("/projects")}
                >
                  <div className="recent-project-icon">
                    <FolderKanban size={19} />
                  </div>

                  <div className="recent-project-info">
                    <strong>{project.title}</strong>

                    <span>Updated {formatDate(project.updatedAt)}</span>
                  </div>

                  <span
                    className={`project-status-badge ${
                      project.status || "unknown"
                    }`}
                  >
                    {formatStatus(project.status)}
                  </span>

                  <ArrowUpRight size={17} className="recent-project-arrow" />
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Workspace tools */}
      <section className="dashboard-tools-section">
        <div className="section-heading">
          <div>
            <h2>Workspace tools</h2>
            <p>Everything you need to manage your development work.</p>
          </div>
        </div>

        <div className="dashboard-feature-grid">
          {workspaceTools.map((tool) => {
            const Icon = tool.icon;

            return (
              <article
                className="dashboard-feature-card"
                key={tool.path}
                onClick={() => navigate(tool.path)}
                role="link"
                tabIndex={0}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    navigate(tool.path);
                  }
                }}
              >
                <div className={`feature-icon ${tool.color}`}>
                  <Icon size={22} />
                </div>

                <h3>{tool.title}</h3>

                <p>{tool.description}</p>

                <span className="feature-status">{tool.status}</span>
              </article>
            );
          })}
        </div>
      </section>

      {/* Next step */}
      <section className="dashboard-next-step">
        <div className="next-step-icon">
          <Plus size={23} />
        </div>

        <div className="next-step-content">
          <h3>Your project workspace is ready.</h3>

          <p>
            Create, organize, update, search, and manage your development
            projects from the Projects workspace.
          </p>
        </div>

        <button
          type="button"
          className="next-step-arrow"
          aria-label="Open projects"
          onClick={() => navigate("/projects")}
        >
          <ArrowUpRight size={21} />
        </button>
      </section>
    </section>
  );
};

export default Dashboard;
