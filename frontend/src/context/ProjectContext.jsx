import React, { createContext, useState, useEffect, useContext } from "react";
import apiClient from "../api/client";
import { AuthContext } from "./AuthContext";

export const ProjectContext = createContext();

export const ProjectProvider = ({ children }) => {
  const { isAuthenticated } = useContext(AuthContext);
  const [projects, setProjects] = useState([]);
  const [activeProject, setActiveProject] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const fetchProjects = async () => {
    if (!isAuthenticated) return;
    setLoading(true);
    setError(null);
    try {
      const response = await apiClient.get("/projects");
      setProjects(response.data);
      if (response.data.length > 0) {
        // Retrieve last active project or default to the first one
        const lastActiveId = localStorage.getItem("scip_active_project_id");
        const found = response.data.find(p => p._id === lastActiveId);
        if (found) {
          setActiveProject(found);
        } else {
          setActiveProject(response.data[0]);
          localStorage.setItem("scip_active_project_id", response.data[0]._id);
        }
      } else {
        setActiveProject(null);
      }
    } catch (err) {
      console.error("Error fetching projects:", err);
      setError("Failed to load projects");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated) {
      fetchProjects();
    } else {
      setProjects([]);
      setActiveProject(null);
    }
  }, [isAuthenticated]);

  const selectProject = (projectId) => {
    const found = projects.find(p => p._id === projectId);
    if (found) {
      setActiveProject(found);
      localStorage.setItem("scip_active_project_id", projectId);
    }
  };

  const refreshActiveProject = async () => {
    if (!activeProject) return;
    try {
      const response = await apiClient.get(`/projects/${activeProject._id}`);
      setActiveProject(response.data);
      // update projects list too
      setProjects(prev => prev.map(p => p._id === response.data._id ? response.data : p));
    } catch (err) {
      console.error("Error refreshing active project:", err);
    }
  };

  return (
    <ProjectContext.Provider
      value={{
        projects,
        activeProject,
        loading,
        error,
        selectProject,
        refreshProjects: fetchProjects,
        refreshActiveProject
      }}
    >
      {children}
    </ProjectContext.Provider>
  );
};
