import { useCallback, useEffect, useState } from "react";
import { Bell } from "lucide-react";
import { useNavigate } from "react-router-dom";

import "./NotificationBell.css";

import notificationService from "../services/notificationService";

const NotificationBell = () => {
  const navigate = useNavigate();
  const [unreadCount, setUnreadCount] = useState(0);

  const fetchUnreadCount = useCallback(async () => {
    try {
      const response = await notificationService.getUnreadCount();

      setUnreadCount(response.unreadCount ?? 0);
    } catch {
      // Keep the existing count if the request temporarily fails.
    }
  }, []);

  useEffect(() => {
    const initialTimeoutId = window.setTimeout(() => {
      fetchUnreadCount();
    }, 0);

    const intervalId = window.setInterval(fetchUnreadCount, 60000);

    const handleNotificationsUpdated = () => {
      fetchUnreadCount();
    };

    window.addEventListener(
      "devtrack:notifications-updated",
      handleNotificationsUpdated,
    );

    return () => {
      window.clearTimeout(initialTimeoutId);
      window.clearInterval(intervalId);

      window.removeEventListener(
        "devtrack:notifications-updated",
        handleNotificationsUpdated,
      );
    };
  }, [fetchUnreadCount]);

  const handleClick = () => {
    navigate("/notifications");
  };

  return (
    <button
      type="button"
      className="notification-button"
      onClick={handleClick}
      aria-label={
        unreadCount > 0
          ? `Notifications, ${unreadCount} unread`
          : "Notifications"
      }
      title="Notifications"
    >
      <Bell size={20} />

      {unreadCount > 0 && (
        <span className="notification-count-badge">
          {unreadCount > 99 ? "99+" : unreadCount}
        </span>
      )}
    </button>
  );
};

export default NotificationBell;
