import React, { useContext, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { AuthContext } from "../../context/AuthContext";
import { ProjectContext } from "../../context/ProjectContext";
import apiClient from "../../api/client";
import "./Sidebar.css";

const Sidebar = ({ isCollapsed, onToggle }) => {
  const location = useLocation();
  const { user, logout } = useContext(AuthContext);
  const { projects, activeProject, selectProject, refreshProjects } = useContext(ProjectContext);

  // Project Creation Modal State
  const [showModal, setShowModal] = useState(false);
  const [projName, setProjName] = useState("");
  const [clientName, setClientName] = useState("");
  const [startDate, setStartDate] = useState(new Date().toISOString().split("T")[0]);
  const [endDate, setEndDate] = useState(
    new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString().split("T")[0]
  );
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const handleCreateProject = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg("");

    try {
      const sDate = new Date(startDate);
      const eDate = new Date(endDate);
      if (eDate <= sDate) {
        throw new Error("Planned end date must be after start date.");
      }

      const diffTime = Math.abs(eDate - sDate);
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      const oneThirdDays = Math.floor(diffDays / 3);
      const twoThirdsDays = Math.floor((diffDays * 2) / 3);

      const addDays = (date, days) => {
        const result = new Date(date);
        result.setDate(result.getDate() + days);
        return result.toISOString().split("T")[0];
      };

      const phase1End = addDays(sDate, oneThirdDays);
      const phase2End = addDays(sDate, twoThirdsDays);

      const payload = {
        name: projName,
        client: clientName,
        start_date: startDate,
        planned_end_date: endDate,
        status: "active",
        overall_completion: 0,
        phases: [
          {
            id: "phase-foundation",
            name: "Foundation Slab",
            completion: 0,
            planned_end: phase1End,
            status: "pending"
          },
          {
            id: "phase-structure",
            name: "Superstructure RCC",
            completion: 0,
            planned_end: phase2End,
            status: "pending"
          },
          {
            id: "phase-finishing",
            name: "Finishing & Electricals",
            completion: 0,
            planned_end: endDate,
            status: "pending"
          }
        ],
        milestones: [
          {
            id: "m1-fnd",
            name: "Foundation Concrete Poured",
            planned_date: phase1End,
            status: "pending"
          },
          {
            id: "m1-str",
            name: "RCC Structure Finished",
            planned_date: phase2End,
            status: "pending"
          },
          {
            id: "m1-cmp",
            name: "Client Handover",
            planned_date: endDate,
            status: "pending"
          }
        ]
      };

      const response = await apiClient.post("/projects", payload);
      await refreshProjects();
      
      // Auto-select the newly created project
      if (response.data && response.data._id) {
        selectProject(response.data._id);
      }

      // Reset form
      setProjName("");
      setClientName("");
      setShowModal(false);
    } catch (err) {
      console.error(err);
      setErrorMsg(err.message || err.response?.data?.detail || "Failed to create project.");
    } finally {
      setSubmitting(false);
    }
  };

  const navItems = [
    {
      path: "/",
      label: "Digital Twin",
      icon: (
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="3" y="3" width="7" height="9" rx="1" />
          <rect x="14" y="3" width="7" height="5" rx="1" />
          <rect x="14" y="12" width="7" height="9" rx="1" />
          <rect x="3" y="16" width="7" height="5" rx="1" />
        </svg>
      )
    },
    {
      path: "/progress",
      label: "Progress Logs",
      icon: (
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M9 11l3 3L22 4" />
          <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
        </svg>
      )
    },
    {
      path: "/delay",
      label: "Delay Predictor",
      icon: (
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="12" r="10" />
          <polyline points="12 6 12 12 16 14" />
        </svg>
      )
    },
    {
      path: "/materials",
      label: "Materials",
      icon: (
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
          <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
          <line x1="12" y1="22.08" x2="12" y2="12" />
        </svg>
      )
    },
    {
      path: "/labor",
      label: "Labor",
      icon: (
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      )
    },
    {
      path: "/equipment",
      label: "Equipment",
      icon: (
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
        </svg>
      )
    },
    {
      path: "/budget",
      label: "Budget & Costs",
      icon: (
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
          <line x1="12" y1="1" x2="12" y2="23" />
          <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
        </svg>
      )
    },
    {
      path: "/safety",
      label: "Safety",
      icon: (
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        </svg>
      )
    },
    {
      path: "/decisions",
      label: "Decisions Log",
      icon: (
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
          <line x1="16" y1="13" x2="8" y2="13" />
          <line x1="16" y1="17" x2="8" y2="17" />
          <polyline points="10 9 9 9 8 9" />
        </svg>
      )
    }
  ];

  return (
    <aside className={`scip-sidebar ${isCollapsed ? "scip-sidebar--collapsed" : ""}`}>
      {/* Sidebar Toggle Button */}
      <button 
        onClick={onToggle} 
        className={`scip-sidebar__toggle ${isCollapsed ? "scip-sidebar__toggle--collapsed" : ""}`}
        aria-label="Toggle Sidebar"
      >
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.5" className="toggle-arrow-svg">
          <polyline points="15 18 9 12 15 6" />
        </svg>
      </button>

      <div className="scip-sidebar__brand">
        <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="var(--color-accent)" strokeWidth="2.5" className="logo-icon">
          <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
        </svg>
        <span className="logo-text">SCIP Platform</span>
      </div>

      <div className="scip-sidebar__project-selector">
        <label className="scip-label">Workspace Project</label>
        <select
          className="scip-select"
          value={activeProject?._id || ""}
          onChange={(e) => selectProject(e.target.value)}
        >
          <option value="" disabled>-- Select Project --</option>
          {projects.map((p) => (
            <option key={p._id} value={p._id}>
              {p.name}
            </option>
          ))}
        </select>
        
        {/* Create Project Button (visible only to admin and pm_user) */}
        {(user?.role === "admin" || user?.role === "project_manager") && (
          <button
            onClick={() => setShowModal(true)}
            className="scip-btn scip-btn--secondary"
            style={{ width: "100%", marginTop: "10px", fontSize: "0.8rem", padding: "6px 12px" }}
          >
            + New Project
          </button>
        )}
      </div>

      <nav className="scip-sidebar__nav">
        {navItems.map((item) => {
          const isActive = location.pathname === item.path;
          return (
            <Link
              key={item.path}
              to={item.path}
              className={`scip-sidebar__nav-item ${isActive ? "scip-sidebar__nav-item--active" : ""}`}
            >
              <span className="scip-sidebar__nav-icon">{item.icon}</span>
              <span className="scip-sidebar__nav-label">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="scip-sidebar__footer">
        <div className="user-info">
          <span className="user-name">{user?.full_name}</span>
          <span className="user-role">{user?.role?.toUpperCase().replace("_", " ")}</span>
        </div>
        <button onClick={logout} className="scip-btn scip-btn--secondary logout-btn">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
            <polyline points="16 17 21 12 16 7" />
            <line x1="21" y1="12" x2="9" y2="12" />
          </svg>
          <span>Sign Out</span>
        </button>
      </div>

      {/* Project Creation Modal */}
      {showModal && (
        <div className="scip-modal-overlay">
          <div className="scip-modal-content">
            <div className="scip-modal-header">
              <span className="scip-modal-title">Create New Project</span>
              <button className="scip-modal-close-btn" onClick={() => setShowModal(false)}>
                &times;
              </button>
            </div>
            
            <form onSubmit={handleCreateProject}>
              {errorMsg && <div className="scip-badge scip-badge--danger" style={{ width: "100%", marginBottom: "15px", textTransform: "none" }}>{errorMsg}</div>}
              
              <div className="scip-input-group">
                <label className="scip-label">Project Name</label>
                <input
                  type="text"
                  required
                  className="scip-input"
                  value={projName}
                  onChange={(e) => setProjName(e.target.value)}
                  placeholder="e.g. Tower C - Phase 1"
                />
              </div>

              <div className="scip-input-group">
                <label className="scip-label">Client Name</label>
                <input
                  type="text"
                  required
                  className="scip-input"
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="e.g. Sunrise Builders Ltd"
                />
              </div>

              <div className="scip-input-group">
                <label className="scip-label">Start Date</label>
                <input
                  type="date"
                  required
                  className="scip-input"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </div>

              <div className="scip-input-group">
                <label className="scip-label">Planned End Date</label>
                <input
                  type="date"
                  required
                  className="scip-input"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </div>

              <div className="scip-modal-footer">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="scip-btn scip-btn--secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="scip-btn scip-btn--primary"
                >
                  {submitting ? "Creating..." : "Create Project"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </aside>
  );
};

export default Sidebar;
