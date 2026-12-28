/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useEffect, useState } from "react";

import api from "../services/api";

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Apply the user's saved appearance preference across the application.
  useEffect(() => {
    const theme = user?.preferences?.theme || "system";
    document.documentElement.dataset.theme = theme;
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
        // eslint-disable-next-line no-unused-vars
      } catch (error) {
        localStorage.removeItem("devtrack_token");
        setUser(null);
      } finally {
        setLoading(false);
      }
    };

    restoreSession();
  }, []);

  // Apply the user's saved appearance preference across the application.
  useEffect(() => {
    const theme = user?.preferences?.theme || "system";
    document.documentElement.dataset.theme = theme;
  }, [user?.preferences?.theme]);

  // Register a new account.
  const register = async (userData) => {
    const response = await api.post("/auth/register", userData);

    localStorage.setItem("devtrack_token", response.data.token);
    setUser(response.data.user);

    return response.data;
  };

  // Authenticate an existing account.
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
};;;

// Custom hook for accessing authentication state.
export const useAuth = () => {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }

  return context;
};
