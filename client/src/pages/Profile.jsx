import { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";

import {
  LayoutDashboard,
  FolderKanban,
  CircleCheck,
  Bug,
  Settings,
  LogOut,
  UserRound,
  ShieldCheck,
  Save,
  LockKeyhole,
  Eye,
  EyeOff,
} from "lucide-react";

import { useAuth } from "../context/AuthContext";
import profileService from "../services/profileService";
import NotificationBell from "../components/NotificationBell";

import "./Profile.css";

const getErrorMessage = (error, fallback) =>
  error.response?.data?.message || fallback;

const Profile = () => {
  const { user, updateUser, logout } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState(user?.name || "");
  const [email, setEmail] = useState(user?.email || "");

  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [profileSuccess, setProfileSuccess] = useState("");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  const handleProfileSubmit = async (event) => {
    event.preventDefault();

    setProfileError("");
    setProfileSuccess("");

    const trimmedName = name.trim();
    const trimmedEmail = email.trim().toLowerCase();

    if (!trimmedName || !trimmedEmail) {
      setProfileError("Name and email are required.");
      return;
    }

    const updates = {};

    if (trimmedName !== user?.name) {
      updates.name = trimmedName;
    }

    if (trimmedEmail !== user?.email) {
      updates.email = trimmedEmail;
    }

    if (Object.keys(updates).length === 0) {
      setProfileSuccess("Your profile is already up to date.");
      return;
    }

    try {
      setProfileLoading(true);

      const response = await profileService.updateProfile(updates);

      updateUser(response.user);

      setName(response.user.name);
      setEmail(response.user.email);
      setProfileSuccess(response.message || "Profile updated successfully.");
    } catch (error) {
      setProfileError(getErrorMessage(error, "Unable to update your profile."));
    } finally {
      setProfileLoading(false);
    }
  };

  const handlePasswordSubmit = async (event) => {
    event.preventDefault();

    setPasswordError("");

    if (!currentPassword || !newPassword || !confirmPassword) {
      setPasswordError("Please complete all password fields.");
      return;
    }

    if (newPassword.length < 8) {
      setPasswordError("Your new password must contain at least 8 characters.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError("New password and confirmation do not match.");
      return;
    }

    if (currentPassword === newPassword) {
      setPasswordError(
        "Your new password must be different from your current password.",
      );
      return;
    }

    try {
      setPasswordLoading(true);

      const response = await profileService.changePassword({
        currentPassword,
        newPassword,
      });

      window.alert(
        response.message ||
          "Password changed successfully. Please sign in again.",
      );

      logout();
      navigate("/login", { replace: true });
    } catch (error) {
      setPasswordError(
        getErrorMessage(error, "Unable to change your password."),
      );
    } finally {
      setPasswordLoading(false);
    }
  };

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
          </NavLink> */}
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-section-label">PREFERENCES</div>

          {/* <NavLink
            to="/profile"
            className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}
          >
            <UserRound size={19} />
            <span>Profile</span>
          </NavLink> */}

          <NavLink
            to="/settings"
            className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}
          >
            <Settings size={19} />
            <span>Settings</span>
          </NavLink>

          <button
            type="button"
            className="logout-button"
            onClick={handleLogout}
          >
            <LogOut size={19} />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      <main className="dashboard-main">
        <header className="dashboard-header">
          <div>
            <span className="dashboard-breadcrumb">ACCOUNT / PROFILE</span>
            <h1>My Profile</h1>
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

        <section className="dashboard-content profile-content">
          <div className="profile-heading">
            <div>
              <p className="profile-eyebrow">ACCOUNT MANAGEMENT</p>
              <h2>Profile and security</h2>
              <p>
                Manage your personal information and keep your account secure.
              </p>
            </div>
          </div>

          <div className="profile-overview-card">
            <div className="profile-avatar">
              {user?.name?.charAt(0)?.toUpperCase() || "D"}
            </div>

            <div className="profile-overview-info">
              <h3>{user?.name || "Developer"}</h3>
              <p>{user?.email || "No email available"}</p>
              <span className="profile-role">{user?.role || "user"}</span>
            </div>
          </div>

          <div className="profile-sections">
            <section className="profile-card">
              <div className="profile-card-heading">
                <div className="profile-card-icon">
                  <UserRound size={20} />
                </div>

                <div>
                  <h3>Personal information</h3>
                  <p>Update your name and email address.</p>
                </div>
              </div>

              <form onSubmit={handleProfileSubmit}>
                {profileError && (
                  <div className="profile-message error" role="alert">
                    {profileError}
                  </div>
                )}

                {profileSuccess && (
                  <div className="profile-message success" role="status">
                    {profileSuccess}
                  </div>
                )}

                <div className="profile-form-group">
                  <label htmlFor="profile-name">Full name</label>
                  <input
                    id="profile-name"
                    type="text"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="Enter your full name"
                    maxLength={80}
                    required
                  />
                </div>

                <div className="profile-form-group">
                  <label htmlFor="profile-email">Email address</label>
                  <input
                    id="profile-email"
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="Enter your email address"
                    required
                  />
                </div>

                <div className="profile-form-group">
                  <label htmlFor="profile-role">Account role</label>
                  <input
                    id="profile-role"
                    type="text"
                    value={user?.role || "user"}
                    disabled
                    readOnly
                  />
                  <small>Your account role cannot be changed here.</small>
                </div>

                <div className="profile-form-actions">
                  <button
                    type="submit"
                    className="profile-save-button"
                    disabled={profileLoading}
                  >
                    <Save size={16} />
                    {profileLoading ? "Saving..." : "Save changes"}
                  </button>
                </div>
              </form>
            </section>

            <section className="profile-card">
              <div className="profile-card-heading">
                <div className="profile-card-icon security">
                  <ShieldCheck size={20} />
                </div>

                <div>
                  <h3>Password and security</h3>
                  <p>Change your password to protect your DevTrack account.</p>
                </div>
              </div>

              <form onSubmit={handlePasswordSubmit}>
                {passwordError && (
                  <div className="profile-message error" role="alert">
                    {passwordError}
                  </div>
                )}

                <div className="profile-form-group">
                  <label htmlFor="current-password">Current password</label>

                  <div className="profile-password-input">
                    <input
                      id="current-password"
                      type={showCurrentPassword ? "text" : "password"}
                      value={currentPassword}
                      onChange={(event) =>
                        setCurrentPassword(event.target.value)
                      }
                      placeholder="Enter current password"
                      autoComplete="current-password"
                      required
                    />

                    <button
                      type="button"
                      onClick={() =>
                        setShowCurrentPassword((current) => !current)
                      }
                      aria-label={
                        showCurrentPassword
                          ? "Hide current password"
                          : "Show current password"
                      }
                    >
                      {showCurrentPassword ? (
                        <EyeOff size={17} />
                      ) : (
                        <Eye size={17} />
                      )}
                    </button>
                  </div>
                </div>

                <div className="profile-form-group">
                  <label htmlFor="new-password">New password</label>

                  <div className="profile-password-input">
                    <input
                      id="new-password"
                      type={showNewPassword ? "text" : "password"}
                      value={newPassword}
                      onChange={(event) => setNewPassword(event.target.value)}
                      placeholder="Enter new password"
                      autoComplete="new-password"
                      minLength={8}
                      maxLength={72}
                      required
                    />

                    <button
                      type="button"
                      onClick={() => setShowNewPassword((current) => !current)}
                      aria-label={
                        showNewPassword
                          ? "Hide new password"
                          : "Show new password"
                      }
                    >
                      {showNewPassword ? (
                        <EyeOff size={17} />
                      ) : (
                        <Eye size={17} />
                      )}
                    </button>
                  </div>

                  <small>Use at least 8 characters.</small>
                </div>

                <div className="profile-form-group">
                  <label htmlFor="confirm-password">Confirm new password</label>

                  <div className="profile-password-input">
                    <input
                      id="confirm-password"
                      type={showConfirmPassword ? "text" : "password"}
                      value={confirmPassword}
                      onChange={(event) =>
                        setConfirmPassword(event.target.value)
                      }
                      placeholder="Confirm new password"
                      autoComplete="new-password"
                      minLength={8}
                      maxLength={72}
                      required
                    />

                    <button
                      type="button"
                      onClick={() =>
                        setShowConfirmPassword((current) => !current)
                      }
                      aria-label={
                        showConfirmPassword
                          ? "Hide password confirmation"
                          : "Show password confirmation"
                      }
                    >
                      {showConfirmPassword ? (
                        <EyeOff size={17} />
                      ) : (
                        <Eye size={17} />
                      )}
                    </button>
                  </div>
                </div>

                <div className="profile-security-note">
                  <LockKeyhole size={16} />
                  <span>
                    You will be signed out after changing your password. Sign in
                    again using your new password.
                  </span>
                </div>

                <div className="profile-form-actions">
                  <button
                    type="submit"
                    className="profile-save-button"
                    disabled={passwordLoading}
                  >
                    <ShieldCheck size={16} />
                    {passwordLoading
                      ? "Updating password..."
                      : "Update password"}
                  </button>
                </div>
              </form>
            </section>
          </div>
        </section>
      </main>
    </div>
  );
};

export default Profile;
