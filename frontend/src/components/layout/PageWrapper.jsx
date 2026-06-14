import React, { useContext, useState } from "react";
import { Navigate } from "react-router-dom";
import { AuthContext } from "../../context/AuthContext";
import Sidebar from "./Sidebar";
import TopBar from "./TopBar";
import AdvisorChat from "../../modules/advisor/AdvisorChat";

const PageWrapper = ({ children }) => {
  const { isAuthenticated, loading } = useContext(AuthContext);
  const [isCollapsed, setIsCollapsed] = useState(false);

  if (loading) {
    return (
      <div style={{
        display: "flex",
        height: "100vh",
        width: "100vw",
        backgroundColor: "var(--color-bg)",
        alignItems: "center",
        justifyContent: "center",
        color: "var(--color-text-secondary)"
      }}>
        <div style={{
          width: "40px",
          height: "40px",
          border: "3px solid var(--color-border)",
          borderTopColor: "var(--color-accent)",
          borderRadius: "50%",
          animation: "spin 1s linear infinite"
        }} />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="app-container">
      <Sidebar isCollapsed={isCollapsed} onToggle={() => setIsCollapsed(!isCollapsed)} />
      <div 
        className={`main-layout ${isCollapsed ? "main-layout--collapsed" : ""}`} 
        style={{ 
          flex: 1, 
          display: "flex", 
          flexDirection: "column", 
          transition: "margin-left 0.3s ease", 
          marginLeft: isCollapsed ? "68px" : "240px" 
        }}
      >
        <TopBar />
        <main className="main-content" style={{ flex: 1, padding: "var(--space-5)", minWidth: 0 }}>
          {children}
        </main>
      </div>
      {/* Floating AI advisor hard-hat button */}
      <AdvisorChat />
    </div>
  );
};

export default PageWrapper;
