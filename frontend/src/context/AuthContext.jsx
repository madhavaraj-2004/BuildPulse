import React, { createContext, useState, useEffect } from "react";
import apiClient from "../api/client";

export const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const savedToken = localStorage.getItem("scip_token");
    const savedUser = localStorage.getItem("scip_user");
    if (savedToken && savedUser) {
      setToken(savedToken);
      setUser(JSON.parse(savedUser));
    }
    setLoading(false);
  }, []);

  const login = async (username, password) => {
    try {
      const response = await apiClient.post("/auth/login", { username, password });
      const { access_token, role, full_name } = response.data;
      
      const userData = { username, role, full_name };
      localStorage.setItem("scip_token", access_token);
      localStorage.setItem("scip_user", JSON.stringify(userData));
      
      setToken(access_token);
      setUser(userData);
      return { success: true };
    } catch (error) {
      const errorMsg = error.response?.data?.detail || "Authentication failed";
      return { success: false, error: errorMsg };
    }
  };

  const register = async (username, password, full_name, role) => {
    try {
      await apiClient.post("/auth/register", { username, password, full_name, role });
      return { success: true };
    } catch (error) {
      const errorMsg = error.response?.data?.detail || "Registration failed";
      return { success: false, error: errorMsg };
    }
  };

  const logout = () => {
    localStorage.removeItem("scip_token");
    localStorage.removeItem("scip_user");
    setToken(null);
    setUser(null);
  };

  const hasRole = (allowedRoles) => {
    return user && allowedRoles.includes(user.role);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: !!token,
        loading,
        login,
        register,
        logout,
        hasRole
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
