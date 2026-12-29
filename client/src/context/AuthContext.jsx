/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useEffect, useState } from "react";

import api from "../services/api";

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Apply the account theme, or the locally saved theme when logged out.
  useEffect(() => {
    const accountTheme = user?.preferences?.theme;
    const preference =
      accountTheme || localStorage.getItem("devtrack_theme") || "system";

    // Keep the local preference synchronized with the account preference.
    if (accountTheme) {
      localStorage.setItem("devtrack_theme", accountTheme);
    }

    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");

    const applyTheme = () => {
      const effectiveTheme =
        preference === "system"
          ? mediaQuery.matches
            ? "dark"
            : "light"
          : preference;

      document.documentElement.dataset.theme = effectiveTheme;
      document.documentElement.dataset.themePreference = preference;
    };

    applyTheme();

    if (preference === "system") {
      mediaQuery.addEventListener("change", applyTheme);
    }

    return () => {
      mediaQuery.removeEventListener("change", applyTheme);
    };
  }, [user?.preferences?.theme]);

  // Restore the authenticated session when the app loads.
  useEffect(() => {
    const restoreSession = async () => {
      const token = localStorage.getItem("devtrack_token");

      if (!token) {
        setLoading(false);
        return;
      }

      try {
        const response = await api.get("/auth/me");
        setUser(response.data.user);
      } catch {
        localStorage.removeItem("devtrack_token");
        setUser(null);
      } finally {
        setLoading(false);
      }
    };

    restoreSession();
  }, []);

  // Register a new account.
  const register = async (userData) => {
    const response = await api.post("/auth/register", userData);

    localStorage.setItem("devtrack_token", response.data.token);
    setUser(response.data.user);

    return response.data;
  };

  // Authenticate an existing user.
  const login = async (credentials) => {
    const response = await api.post("/auth/login", credentials);

    localStorage.setItem("devtrack_token", response.data.token);
    setUser(response.data.user);

    return response.data;
  };

  // Clear the current authentication session.
  const logout = () => {
    localStorage.removeItem("devtrack_token");
    setUser(null);
  };

  // Update the authenticated user's information across the application.
  const updateUser = (updatedUser) => {
    setUser((currentUser) => ({
      ...currentUser,
      ...updatedUser,
    }));
  };

  const value = {
    user,
    loading,
    register,
    login,
    logout,
    updateUser,
    isAuthenticated: Boolean(user),
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

// Custom hook for accessing authentication state.
export const useAuth = () => {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }

  return context;
};
