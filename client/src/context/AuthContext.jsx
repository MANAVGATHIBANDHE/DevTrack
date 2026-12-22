import { createContext, useContext, useEffect, useState } from "react";

import api from "../services/api";

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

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
      } catch (error) {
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

  const value = {
    user,
    loading,
    register,
    login,
    logout,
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
