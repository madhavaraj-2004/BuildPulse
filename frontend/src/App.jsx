import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { ProjectProvider } from "./context/ProjectContext";
import PageWrapper from "./components/layout/PageWrapper";

// Import Pages
import Login from "./modules/auth/Login";
import Register from "./modules/auth/Register";
import Dashboard from "./modules/dashboard/Dashboard";
import Progress from "./modules/progress/Progress";
import Delay from "./modules/delay/Delay";
import Materials from "./modules/materials/Materials";
import Labor from "./modules/labor/Labor";
import Equipment from "./modules/equipment/Equipment";
import Budget from "./modules/budget/Budget";
import Safety from "./modules/safety/Safety";
import Decisions from "./modules/decisions/Decisions";

// CSS Imports
import "./styles/global.css";

const App = () => {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ProjectProvider>
          <Routes>
            {/* Public Auth Routes */}
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />

            {/* Protected Workspace Layout Routes */}
            <Route
              path="/"
              element={
                <PageWrapper>
                  <Dashboard />
                </PageWrapper>
              }
            />
            <Route
              path="/progress"
              element={
                <PageWrapper>
                  <Progress />
                </PageWrapper>
              }
            />
            <Route
              path="/delay"
              element={
                <PageWrapper>
                  <Delay />
                </PageWrapper>
              }
            />
            <Route
              path="/materials"
              element={
                <PageWrapper>
                  <Materials />
                </PageWrapper>
              }
            />
            <Route
              path="/labor"
              element={
                <PageWrapper>
                  <Labor />
                </PageWrapper>
              }
            />
            <Route
              path="/equipment"
              element={
                <PageWrapper>
                  <Equipment />
                </PageWrapper>
              }
            />
            <Route
              path="/budget"
              element={
                <PageWrapper>
                  <Budget />
                </PageWrapper>
              }
            />
            <Route
              path="/safety"
              element={
                <PageWrapper>
                  <Safety />
                </PageWrapper>
              }
            />
            <Route
              path="/decisions"
              element={
                <PageWrapper>
                  <Decisions />
                </PageWrapper>
              }
            />

            {/* Redirect Fallbacks */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </ProjectProvider>
      </AuthProvider>
    </BrowserRouter>
  );
};

export default App;
