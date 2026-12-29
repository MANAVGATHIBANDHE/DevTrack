import { Outlet, useLocation } from "react-router-dom";

import Sidebar from "./Sidebar";
import Header from "./Header";

const pageMetadata = {
  "/dashboard": {
    breadcrumb: "WORKSPACE / OVERVIEW",
    title: "Overview",
  },
  "/projects": {
    breadcrumb: "WORKSPACE / PROJECTS",
    title: "Projects",
  },
  "/tasks": {
    breadcrumb: "WORKSPACE / TASKS",
    title: "Tasks",
  },
  "/issues": {
    breadcrumb: "WORKSPACE / ISSUES",
    title: "Issues",
  },
  "/notifications": {
    breadcrumb: "PERSONAL / NOTIFICATIONS",
    title: "Notifications",
  },
  "/profile": {
    breadcrumb: "PERSONAL / PROFILE",
    title: "My Profile",
  },
  "/settings": {
    breadcrumb: "PERSONAL / PREFERENCES",
    title: "Settings",
  },
};

const AppLayout = () => {
  const location = useLocation();

  const currentPage = pageMetadata[location.pathname] || {
    breadcrumb: "WORKSPACE",
    title: "DevTrack",
  };

  return (
    <div className="dashboard-layout">
      <Sidebar />

      <main className="dashboard-main">
        <Header breadcrumb={currentPage.breadcrumb} title={currentPage.title} />

        <Outlet />
      </main>
    </div>
  );
};

export default AppLayout;
