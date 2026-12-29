import { useState } from "react";
import { useNavigate } from "react-router-dom";

import {
  Bell,
  Sun,
  Moon,
  Monitor,
  ShieldCheck,
  Save,
  Check,
  RefreshCw,
} from "lucide-react";

import { useAuth } from "../context/AuthContext";
import preferencesService from "../services/preferencesService";

import "./Settings.css";

const defaultPreferences = {
  theme: "system",
  notifications: {
    enabled: true,
    projects: true,
    tasks: true,
    issues: true,
  },
};

const Settings = () => {
  const { user, updateUser } = useAuth();
  const navigate = useNavigate();

  const [preferences, setPreferences] = useState(() => ({
    ...defaultPreferences,
    ...(user?.preferences || {}),
    notifications: {
      ...defaultPreferences.notifications,
      ...(user?.preferences?.notifications || {}),
    },
  }));

  const [savingTheme, setSavingTheme] = useState(false);
  const [savingNotification, setSavingNotification] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const handleThemeChange = async (theme) => {
    if (savingTheme || preferences.theme === theme) return;

    const previousTheme = preferences.theme;

    setPreferences((current) => ({
      ...current,
      theme,
    }));

    setMessage("");
    setError("");
    setSavingTheme(true);

    try {
      const response = await preferencesService.updatePreferences({ theme });

      const savedTheme = response.preferences?.theme || theme;

      localStorage.setItem("devtrack_theme", savedTheme);

      setPreferences((current) => ({
        ...current,
        theme: savedTheme,
      }));

      updateUser({
        preferences: {
          ...user?.preferences,
          ...response.preferences,
          theme: savedTheme,
        },
      });

      setMessage("Appearance preference saved.");
    } catch (err) {
      setPreferences((current) => ({
        ...current,
        theme: previousTheme,
      }));

      setError(
        err.response?.data?.message ||
          "Unable to save your appearance preference.",
      );
    } finally {
      setSavingTheme(false);
    }
  };

  const handleNotificationChange = async (key, checked) => {
    if (savingNotification) return;

    const previousValue = preferences.notifications[key];

    setPreferences((current) => ({
      ...current,
      notifications: {
        ...current.notifications,
        [key]: checked,
      },
    }));

    setMessage("");
    setError("");
    setSavingNotification(key);

    try {
      const response = await preferencesService.updatePreferences({
        notifications: {
          [key]: checked,
        },
      });

      const savedNotifications = {
        ...preferences.notifications,
        ...response.preferences?.notifications,
        [key]: checked,
      };

      setPreferences((current) => ({
        ...current,
        notifications: {
          ...current.notifications,
          ...savedNotifications,
        },
      }));

      updateUser({
        preferences: {
          ...user?.preferences,
          ...response.preferences,
          notifications: {
            ...user?.preferences?.notifications,
            ...response.preferences?.notifications,
            [key]: checked,
          },
        },
      });

      setMessage("Notification preference saved.");
    } catch (err) {
      setPreferences((current) => ({
        ...current,
        notifications: {
          ...current.notifications,
          [key]: previousValue,
        },
      }));

      setError(
        err.response?.data?.message ||
          "Unable to save your notification preference.",
      );
    } finally {
      setSavingNotification("");
    }
  };

  const themeOptions = [
    {
      value: "light",
      label: "Light",
      description: "A bright appearance for your workspace.",
      Icon: Sun,
    },
    {
      value: "dark",
      label: "Dark",
      description: "A darker appearance for low-light environments.",
      Icon: Moon,
    },
    {
      value: "system",
      label: "System",
      description: "Follow your device's appearance preference.",
      Icon: Monitor,
    },
  ];

  return (
    <section className="dashboard-content settings-content">
      <div className="settings-heading">
        <span className="settings-eyebrow">PERSONALIZATION</span>
        <h2>Workspace preferences</h2>
        <p>
          Customize how DevTrack looks and how you receive activity
          notifications.
        </p>
      </div>

      {message && (
        <div className="settings-alert success" role="status">
          <Check size={17} />
          <span>{message}</span>
        </div>
      )}

      {error && (
        <div className="settings-alert error" role="alert">
          <span>{error}</span>
          <button type="button" onClick={() => setError("")}>
            Dismiss
          </button>
        </div>
      )}

      <section className="settings-card">
        <div className="settings-card-heading">
          <div className="settings-card-icon appearance">
            <Sun size={20} />
          </div>
          <div>
            <h3>Appearance</h3>
            <p>Choose how DevTrack looks on this device.</p>
          </div>
        </div>

        <div className="settings-theme-options">
          {themeOptions.map(({ value, label, description, Icon }) => (
            <button
              type="button"
              key={value}
              className={`settings-theme-option ${
                preferences.theme === value ? "selected" : ""
              }`}
              onClick={() => handleThemeChange(value)}
              disabled={savingTheme}
              aria-pressed={preferences.theme === value}
            >
              <span className="settings-theme-icon">
                <Icon size={21} />
              </span>

              <span className="settings-theme-copy">
                <strong>{label}</strong>
                <small>{description}</small>
              </span>

              <span className="settings-theme-radio">
                {preferences.theme === value && <span />}
              </span>
            </button>
          ))}
        </div>

        {savingTheme && (
          <p className="settings-saving">
            <RefreshCw size={14} />
            Saving appearance...
          </p>
        )}
      </section>

      <section className="settings-card">
        <div className="settings-card-heading">
          <div className="settings-card-icon notifications">
            <Bell size={20} />
          </div>
          <div>
            <h3>Notification preferences</h3>
            <p>Control which workspace activities can notify you.</p>
          </div>
        </div>

        <div className="settings-toggle-list">
          <div className="settings-toggle-row">
            <div>
              <strong>Enable notifications</strong>
              <p>Turn all DevTrack activity notifications on or off.</p>
            </div>

            <label className="settings-switch">
              <input
                type="checkbox"
                checked={preferences.notifications.enabled}
                onChange={(event) =>
                  handleNotificationChange("enabled", event.target.checked)
                }
                disabled={Boolean(savingNotification)}
              />
              <span className="settings-switch-slider" />
            </label>
          </div>

          <div className="settings-toggle-row">
            <div>
              <strong>Project activity</strong>
              <p>Updates when projects are created, edited, or deleted.</p>
            </div>

            <label className="settings-switch">
              <input
                type="checkbox"
                checked={preferences.notifications.projects}
                onChange={(event) =>
                  handleNotificationChange("projects", event.target.checked)
                }
                disabled={
                  !preferences.notifications.enabled ||
                  Boolean(savingNotification)
                }
              />
              <span className="settings-switch-slider" />
            </label>
          </div>

          <div className="settings-toggle-row">
            <div>
              <strong>Task activity</strong>
              <p>Updates when tasks are created, changed, or completed.</p>
            </div>

            <label className="settings-switch">
              <input
                type="checkbox"
                checked={preferences.notifications.tasks}
                onChange={(event) =>
                  handleNotificationChange("tasks", event.target.checked)
                }
                disabled={
                  !preferences.notifications.enabled ||
                  Boolean(savingNotification)
                }
              />
              <span className="settings-switch-slider" />
            </label>
          </div>

          <div className="settings-toggle-row">
            <div>
              <strong>Issue activity</strong>
              <p>Updates when issues are created, resolved, or changed.</p>
            </div>

            <label className="settings-switch">
              <input
                type="checkbox"
                checked={preferences.notifications.issues}
                onChange={(event) =>
                  handleNotificationChange("issues", event.target.checked)
                }
                disabled={
                  !preferences.notifications.enabled ||
                  Boolean(savingNotification)
                }
              />
              <span className="settings-switch-slider" />
            </label>
          </div>
        </div>

        {savingNotification && (
          <p className="settings-saving">
            <RefreshCw size={14} />
            Saving notification preference...
          </p>
        )}
      </section>

      <section className="settings-card settings-security-card">
        <div className="settings-card-heading">
          <div className="settings-card-icon security">
            <ShieldCheck size={20} />
          </div>
          <div>
            <h3>Account security</h3>
            <p>Manage your personal information and password.</p>
          </div>
        </div>

        <div className="settings-security-row">
          <div>
            <strong>Profile and password</strong>
            <p>Update your name, email address, or account password.</p>
          </div>

          <button
            type="button"
            onClick={() => navigate("/profile")}
            className="settings-secondary-button"
          >
            Manage profile
          </button>
        </div>
      </section>

      <div className="settings-footer-note">
        <Save size={15} />
        <span>Your preferences are saved automatically to your account.</span>
      </div>
    </section>
  );
};

export default Settings;
