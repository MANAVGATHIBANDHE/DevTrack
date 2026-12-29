import { NavLink, useNavigate } from "react-router-dom";

import {
  LayoutDashboard,
  FolderKanban,
  CircleCheck,
  Bug,
  Bell,
  UserRound,
  Settings,
  LogOut,
} from "lucide-react";

import { useAuth } from "../../context/AuthContext";

const workspaceNavigation = [
  {
    label: "Overview",
    path: "/dashboard",
    icon: LayoutDashboard,
  },
  {
    label: "Projects",
    path: "/projects",
    icon: FolderKanban,
  },
  {
    label: "Tasks",
    path: "/tasks",
    icon: CircleCheck,
  },
  {
    label: "Issues",
    path: "/issues",
    icon: Bug,
  },
];

const personalNavigation = [
  {
    label: "Notifications",
    path: "/notifications",
    icon: Bell,
  },
  {
    label: "My Profile",
    path: "/profile",
    icon: UserRound,
  },
  {
    label: "Settings",
    path: "/settings",
    icon: Settings,
  },
];

const Sidebar = () => {
  const { logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  const renderNavigationItem = (item) => {
    const Icon = item.icon;

    return (
      <NavLink
        key={item.path}
        to={item.path}
        end={item.path === "/dashboard"}
        className={({ isActive }) => `nav-item${isActive ? " active" : ""}`}
      >
        <Icon size={19} strokeWidth={1.9} />
        <span>{item.label}</span>
      </NavLink>
    );
  };

  return (
    <aside className="dashboard-sidebar" aria-label="Main sidebar">
      {/* Brand */}
      <div className="dashboard-logo">
        <div className="brand-mark" aria-hidden="true">
          D
        </div>

        <span>DevTrack</span>
      </div>

      {/* Workspace navigation */}
      <div className="sidebar-section">
        <div className="sidebar-section-label">WORKSPACE</div>

        <nav className="dashboard-nav" aria-label="Workspace navigation">
          {workspaceNavigation.map(renderNavigationItem)}
        </nav>
      </div>

      {/* Personal navigation and account actions */}
      <div className="sidebar-bottom">
        <div className="sidebar-section-label">PERSONAL</div>

        <nav className="dashboard-nav" aria-label="Personal navigation">
          {personalNavigation.map(renderNavigationItem)}
        </nav>

        <div className="sidebar-divider" />

        <button type="button" className="logout-button" onClick={handleLogout}>
          <LogOut size={19} strokeWidth={1.9} />
          <span>Sign out</span>
        </button>
      </div>
    </aside>
  );
};

export default Sidebar;
