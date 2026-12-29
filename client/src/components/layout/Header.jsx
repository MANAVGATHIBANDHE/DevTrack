import { NavLink } from "react-router-dom";

import { Search } from "lucide-react";

import { useAuth } from "../../context/AuthContext";
import NotificationBell from "../NotificationBell";

const Header = ({ breadcrumb, title }) => {
  const { user } = useAuth();

  const avatarLetter = user?.name?.trim()?.charAt(0)?.toUpperCase() || "D";

  const displayName = user?.name?.trim() || "Developer";

  const displayRole = user?.role || "User";

  return (
    <header className="dashboard-header">
      {/* Page information */}
      <div className="dashboard-header-title">
        <span className="dashboard-breadcrumb">
          {breadcrumb || "WORKSPACE"}
        </span>

        <h1>{title || "DevTrack"}</h1>
      </div>

      {/* Header actions */}
      <div className="dashboard-header-actions">
        {/* Search - visual placeholder for future global search */}
        <button
          type="button"
          className="header-search-button"
          aria-label="Global search coming soon"
          title="Global search coming soon"
          disabled
        >
          <Search size={18} strokeWidth={1.9} />
          <span>Search</span>
          <kbd>⌘ K</kbd>
        </button>

        {/* Notifications */}
        <NotificationBell />

        {/* User profile */}
        <NavLink
          to="/profile"
          className="header-profile-link"
          aria-label="Open your profile"
          title="Open profile"
        >
          <div className="user-avatar" aria-hidden="true">
            {avatarLetter}
          </div>

          <div className="header-user-info">
            <strong>{displayName}</strong>
            <span>{displayRole}</span>
          </div>
        </NavLink>
      </div>
    </header>
  );
};

export default Header;
