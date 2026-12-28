import { useCallback, useEffect, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";

import {
  LayoutDashboard,
  FolderKanban,
  CircleCheck,
  Bug,
  Settings,
  LogOut,
  Bell,
  Check,
  CheckCheck,
  Trash2,
  RefreshCw,
  Inbox,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

import { useAuth } from "../context/AuthContext";
import notificationService from "../services/notificationService";
import NotificationBell from "../components/NotificationBell";

import "./Notifications.css";

const PAGE_SIZE = 20;

const formatDate = (date) => {
  if (!date) return "";

  return new Date(date).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
};

const getNotificationIcon = (resourceType) => {
  switch (resourceType) {
    case "project":
      return FolderKanban;
    case "task":
      return CircleCheck;
    case "issue":
      return Bug;
    default:
      return Bell;
  }
};

const Notifications = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [notifications, setNotifications] = useState([]);
  const [filter, setFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: PAGE_SIZE,
    total: 0,
    totalPages: 0,
  });

  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState("");
  const [error, setError] = useState("");

  const fetchNotifications = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const filters = {
        page,
        limit: PAGE_SIZE,
      };

      if (filter === "unread") {
        filters.unreadOnly = true;
      }

      const [notificationResponse, countResponse] = await Promise.all([
        notificationService.getNotifications(filters),
        notificationService.getUnreadCount(),
      ]);

      setNotifications(notificationResponse.notifications || []);
      setPagination(
        notificationResponse.pagination || {
          page,
          limit: PAGE_SIZE,
          total: 0,
          totalPages: 0,
        },
      );
      setUnreadCount(countResponse.unreadCount ?? 0);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to load notifications. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }, [page, filter]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      fetchNotifications();
    }, 0);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [fetchNotifications]);

  const refreshBellCount = () => {
    window.dispatchEvent(new Event("devtrack:notifications-updated"));
  };

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  const handleFilterChange = (nextFilter) => {
    setFilter(nextFilter);
    setPage(1);
  };

  const handleMarkAsRead = async (notificationId) => {
    try {
      setActionLoading(notificationId);

      await notificationService.markAsRead(notificationId);

      if (filter === "unread") {
        setNotifications((current) =>
          current.filter((notification) => notification._id !== notificationId),
        );

        setPagination((current) => ({
          ...current,
          total: Math.max(0, current.total - 1),
        }));
      } else {
        setNotifications((current) =>
          current.map((notification) =>
            notification._id === notificationId
              ? { ...notification, isRead: true }
              : notification,
          ),
        );
      }

      setUnreadCount((current) => Math.max(0, current - 1));
      refreshBellCount();
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to mark notification as read.",
      );
    } finally {
      setActionLoading("");
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      setActionLoading("all");

      await notificationService.markAllAsRead();

      setNotifications((current) =>
        current.map((notification) => ({
          ...notification,
          isRead: true,
        })),
      );

      setUnreadCount(0);
      refreshBellCount();
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to mark notifications as read.",
      );
    } finally {
      setActionLoading("");
    }
  };

  const handleDelete = async (notificationId) => {
    const notification = notifications.find(
      (item) => item._id === notificationId,
    );

    try {
      setActionLoading(notificationId);

      await notificationService.deleteNotification(notificationId);

      setNotifications((current) =>
        current.filter((item) => item._id !== notificationId),
      );

      setPagination((current) => ({
        ...current,
        total: Math.max(0, current.total - 1),
      }));

      if (notification && !notification.isRead) {
        setUnreadCount((current) => Math.max(0, current - 1));
      }

      refreshBellCount();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to delete notification.");
    } finally {
      setActionLoading("");
    }
  };

  const handleDeleteAll = async () => {
    if (notifications.length === 0 && pagination.total === 0) return;

    const confirmed = window.confirm(
      "Are you sure you want to delete all your notifications? This cannot be undone.",
    );

    if (!confirmed) return;

    try {
      setActionLoading("delete-all");

      await notificationService.deleteAllNotifications();

      setNotifications([]);
      setUnreadCount(0);
      setPagination((current) => ({
        ...current,
        total: 0,
        totalPages: 0,
      }));
      setPage(1);

      refreshBellCount();
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to delete notifications.",
      );
    } finally {
      setActionLoading("");
    }
  };

  const handleOpenRelated = (resourceType) => {
    const routes = {
      project: "/projects",
      task: "/tasks",
      issue: "/issues",
    };

    navigate(routes[resourceType] || "/dashboard");
  };

  const totalPages = pagination.totalPages || 1;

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

          {/* <NavLink
            to="/notifications"
            className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}
          >
            <Bell size={19} />
            <span>Notifications</span>
            {unreadCount > 0 && (
              <small>{unreadCount > 99 ? "99+" : unreadCount}</small>
            )}
          </NavLink> */}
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
            <span className="dashboard-breadcrumb">
              WORKSPACE / NOTIFICATIONS
            </span>
            <h1>Notifications</h1>
          </div>

          <div className="dashboard-header-actions">
            <NotificationBell />

            <NavLink
              to="/profile"
              className="header-profile-link"
              aria-label="Open your profile"
              title="Open profile"
            >
              <div className="user-avatar">
                {user?.name?.charAt(0)?.toUpperCase() || "D"}
              </div>

              <div className="header-user-info">
                <strong>{user?.name || "Developer"}</strong>
                <span>{user?.role || "user"}</span>
              </div>
            </NavLink>
          </div>
        </header>

        <section className="dashboard-content notifications-content">
          <div className="notifications-heading">
            <div>
              <span className="notifications-eyebrow">WORKSPACE ACTIVITY</span>
              <h2>Your notifications</h2>
              <p>
                Keep track of updates across your projects, tasks, and issues.
              </p>
            </div>

            <button
              type="button"
              className="notifications-refresh-button"
              onClick={fetchNotifications}
              disabled={loading}
            >
              <RefreshCw size={16} />
              Refresh
            </button>
          </div>

          <div className="notifications-summary">
            <div className="notifications-summary-icon">
              <Bell size={21} />
            </div>
            <div>
              <strong>{unreadCount}</strong>
              <span>Unread notifications</span>
            </div>
          </div>

          <div className="notifications-toolbar">
            <div className="notifications-filters">
              <button
                type="button"
                className={filter === "all" ? "active" : ""}
                onClick={() => handleFilterChange("all")}
              >
                All
              </button>

              <button
                type="button"
                className={filter === "unread" ? "active" : ""}
                onClick={() => handleFilterChange("unread")}
              >
                Unread
                {unreadCount > 0 && <span>{unreadCount}</span>}
              </button>
            </div>

            <div className="notifications-toolbar-actions">
              <button
                type="button"
                onClick={handleMarkAllAsRead}
                disabled={unreadCount === 0 || Boolean(actionLoading)}
              >
                <CheckCheck size={15} />
                Mark all read
              </button>

              <button
                type="button"
                className="notifications-delete-all"
                onClick={handleDeleteAll}
                disabled={pagination.total === 0 || Boolean(actionLoading)}
              >
                <Trash2 size={15} />
                Clear all
              </button>
            </div>
          </div>

          {error && (
            <div className="notifications-error" role="alert">
              <span>{error}</span>
              <button type="button" onClick={() => setError("")}>
                Dismiss
              </button>
            </div>
          )}

          {loading ? (
            <div className="notifications-state">
              <div className="loading-spinner"></div>
              <p>Loading notifications...</p>
            </div>
          ) : notifications.length === 0 ? (
            <div className="notifications-empty">
              <div className="notifications-empty-icon">
                <Inbox size={32} />
              </div>

              <h3>
                {filter === "unread"
                  ? "You're all caught up!"
                  : "No notifications yet"}
              </h3>

              <p>
                {filter === "unread"
                  ? "You have no unread notifications."
                  : "Activity from your projects, tasks, and issues will appear here."}
              </p>

              {filter === "unread" && (
                <button type="button" onClick={() => handleFilterChange("all")}>
                  View all notifications
                </button>
              )}
            </div>
          ) : (
            <div className="notifications-list">
              {notifications.map((notification) => {
                const Icon = getNotificationIcon(notification.resourceType);

                return (
                  <article
                    key={notification._id}
                    className={`notification-card ${
                      notification.isRead ? "read" : "unread"
                    }`}
                  >
                    <div className="notification-card-icon">
                      <Icon size={20} />
                    </div>

                    <div className="notification-card-body">
                      <div className="notification-card-title-row">
                        <h3>{notification.title}</h3>
                        {!notification.isRead && (
                          <span className="notification-unread-dot"></span>
                        )}
                      </div>

                      <p>{notification.message}</p>

                      <div className="notification-card-meta">
                        <span>{notification.resourceType || "Activity"}</span>
                        <span>{formatDate(notification.createdAt)}</span>
                      </div>

                      <div className="notification-card-actions">
                        {notification.resourceType && (
                          <button
                            type="button"
                            className="notification-open-button"
                            onClick={() =>
                              handleOpenRelated(notification.resourceType)
                            }
                          >
                            View related
                            <ArrowRight size={14} />
                          </button>
                        )}

                        {!notification.isRead && (
                          <button
                            type="button"
                            onClick={() => handleMarkAsRead(notification._id)}
                            disabled={Boolean(actionLoading)}
                          >
                            <Check size={14} />
                            Mark as read
                          </button>
                        )}

                        <button
                          type="button"
                          className="notification-delete-button"
                          onClick={() => handleDelete(notification._id)}
                          disabled={Boolean(actionLoading)}
                        >
                          <Trash2 size={14} />
                          Delete
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {!loading && pagination.total > 0 && (
            <div className="notifications-pagination">
              <span>
                Showing {Math.min((page - 1) * PAGE_SIZE + 1, pagination.total)}
                {" - "}
                {Math.min(page * PAGE_SIZE, pagination.total)} of{" "}
                {pagination.total}
              </span>

              <div>
                <button
                  type="button"
                  onClick={() => setPage((current) => current - 1)}
                  disabled={page <= 1}
                  aria-label="Previous page"
                >
                  <ChevronLeft size={17} />
                </button>

                <span>
                  Page {page} of {totalPages}
                </span>

                <button
                  type="button"
                  onClick={() => setPage((current) => current + 1)}
                  disabled={page >= totalPages}
                  aria-label="Next page"
                >
                  <ChevronRight size={17} />
                </button>
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
};

export default Notifications;
