import React, { useContext } from "react";
import { ProjectContext } from "../../context/ProjectContext";
import "./TopBar.css";

const TopBar = () => {
  const { activeProject } = useContext(ProjectContext);
  
  const formattedDate = new Date().toLocaleDateString("en-US", {
    weekday: "short",
    year: "numeric",
    month: "short",
    day: "numeric",
  });

  return (
    <header className="scip-topbar">
      <div className="scip-topbar__project-info">
        {activeProject ? (
          <>
            <h1 className="scip-topbar__title">{activeProject.name}</h1>
            <span className={`scip-badge ${
              activeProject.status === "active" 
                ? "scip-badge--success" 
                : activeProject.status === "completed" 
                ? "scip-badge--info" 
                : "scip-badge--warning"
            }`}>
              {activeProject.status}
            </span>
            <span className="scip-topbar__client">Client: {activeProject.client}</span>
          </>
        ) : (
          <h1 className="scip-topbar__title">Select a Project Workspace</h1>
        )}
      </div>
      <div className="scip-topbar__meta">
        <span className="scip-topbar__date">{formattedDate}</span>
      </div>
    </header>
  );
};

export default TopBar;
