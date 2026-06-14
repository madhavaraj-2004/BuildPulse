import React, { useContext, useState, useEffect } from "react";
import { ProjectContext } from "../../context/ProjectContext";
import apiClient from "../../api/client";
import ProgressRing from "../../components/charts/ProgressRing";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import "./Dashboard.css";

const Dashboard = () => {
  const { activeProject } = useContext(ProjectContext);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const fetchDashboardData = async (showRefreshIndicator = false) => {
    if (!activeProject) {
      setLoading(false);
      setData(null);
      return;
    }
    if (showRefreshIndicator) setIsRefreshing(true);
    try {
      const response = await apiClient.get(`/dashboard/${activeProject._id}/summary`);
      setData(response.data);
      setError(null);
    } catch (err) {
      console.error("Error fetching dashboard summary:", err);
      setError("Failed to fetch digital twin summary");
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    fetchDashboardData();

    // 30 seconds polling
    const interval = setInterval(() => {
      fetchDashboardData(true);
    }, 30000);

    return () => clearInterval(interval);
  }, [activeProject]);

  if (loading) {
    return (
      <div className="dashboard-loading">
        <div className="spinner" />
        <span>Loading Digital Twin blueprint...</span>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="dashboard-error">
        <svg viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="var(--color-danger)" strokeWidth="2">
          <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
          <line x1="12" y1="9" x2="12" y2="13" />
          <line x1="12" y1="17" x2="12.01" y2="17" />
        </svg>
        <p>{error || "No project selected"}</p>
      </div>
    );
  }

  const { project, delay, safety_score, budget, material_alerts, labor_today, recent_activity } = data;

  // Formatter for budget
  const formatCurrency = (val) => {
    if (val >= 10000000) return `₹${(val / 10000000).toFixed(2)} Cr`;
    if (val >= 100000) return `₹${(val / 100000).toFixed(1)} L`;
    return `₹${val.toLocaleString()}`;
  };

  // Convert categories data for BarChart
  const budgetChartData = budget.categories.map((c) => ({
    name: c.name,
    Planned: c.planned,
    Actual: c.actual_to_date,
    Committed: c.committed,
  }));

  // SVG Gauge calculations for Delay
  const delayPercent = delay.delay_probability;
  const gaugeColor =
    delayPercent > 0.6
      ? "var(--color-danger)"
      : delayPercent > 0.35
      ? "var(--color-warning)"
      : "var(--color-success)";

  // Safety score dial calculations
  const safetyVal = safety_score.safety_score;
  const safetyColor =
    safetyVal >= 80
      ? "var(--color-success)"
      : safetyVal >= 60
      ? "var(--color-warning)"
      : "var(--color-danger)";

  return (
    <div className={`dashboard-view ${isRefreshing ? "dashboard-view--refreshing" : ""}`}>
      {/* Pulse Refresh Indicator */}
      {isRefreshing && <div className="refresh-pulse-dot" title="Syncing live telemetry..." />}

      <div className="dashboard-grid-layout">
        
        {/* Left main grids */}
        <div className="dashboard-main-column">
          
          {/* Top Row: Health, Delay, Safety */}
          <div className="dashboard-top-row">
            
            {/* Card 1: Project Health Ring */}
            <div className="scip-card dashboard-widget">
              <span className="section-header">Project Health & Progress</span>
              <div className="widget-content widget-content--center">
                <ProgressRing 
                  percentage={project.overall_completion} 
                  status={project.status} 
                  delayProbability={delayPercent} 
                />
              </div>
            </div>

            {/* Card 2: Delay Risk Gauge */}
            <div className="scip-card dashboard-widget">
              <span className="section-header">ML Delay Prediction</span>
              <div className="widget-content widget-content--center flex-column">
                <div className="gauge-wrapper">
                  <svg viewBox="0 0 100 50" className="gauge-svg">
                    <path
                      d="M 10 50 A 40 40 0 0 1 90 50"
                      fill="none"
                      stroke="var(--color-surface-2)"
                      strokeWidth="10"
                      strokeLinecap="round"
                    />
                    <path
                      d="M 10 50 A 40 40 0 0 1 90 50"
                      fill="none"
                      stroke={gaugeColor}
                      strokeWidth="10"
                      strokeLinecap="round"
                      strokeDasharray="125.6"
                      strokeDashoffset={125.6 - (delayPercent * 125.6)}
                      className="gauge-fill-arc"
                    />
                  </svg>
                  <div className="gauge-value-label">
                    <span className="gauge-value">{Math.round(delayPercent * 100)}%</span>
                    <span className="gauge-caption">Delay Probability</span>
                  </div>
                </div>
                
                <div className="gauge-metrics">
                  <div className="metric-box">
                    <span className="metric-box__title">Predicted Delay</span>
                    <span className="metric-box__val text-danger" style={{ color: gaugeColor }}>
                      +{delay.predicted_delay_days} Days
                    </span>
                  </div>
                  <div className="metric-box">
                    <span className="metric-box__title">Revised End Date</span>
                    <span className="metric-box__val date-val">
                      {delay.revised_completion_date}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Card 3: Safety Score Dial */}
            <div className="scip-card dashboard-widget">
              <span className="section-header">Safety Health Status</span>
              <div className="widget-content widget-content--center flex-column">
                <div className="gauge-wrapper">
                  <svg viewBox="0 0 100 50" className="gauge-svg">
                    <path
                      d="M 10 50 A 40 40 0 0 1 90 50"
                      fill="none"
                      stroke="var(--color-surface-2)"
                      strokeWidth="10"
                      strokeLinecap="round"
                    />
                    <path
                      d="M 10 50 A 40 40 0 0 1 90 50"
                      fill="none"
                      stroke={safetyColor}
                      strokeWidth="10"
                      strokeLinecap="round"
                      strokeDasharray="125.6"
                      strokeDashoffset={125.6 - ((safetyVal / 100) * 125.6)}
                      className="gauge-fill-arc"
                    />
                  </svg>
                  <div className="gauge-value-label">
                    <span className="gauge-value">{safetyVal}</span>
                    <span className="gauge-caption">Safety Score</span>
                  </div>
                </div>

                <div className="gauge-metrics">
                  <div className="metric-box">
                    <span className="metric-box__title">Incidents (30d)</span>
                    <span className="metric-box__val">
                      {safety_score.recent_incidents_count}
                    </span>
                  </div>
                  <div className="metric-box">
                    <span className="metric-box__title">Safety Streak</span>
                    <span className="metric-box__val text-success">
                      {safety_score.safety_streak_days} Days
                    </span>
                  </div>
                </div>
              </div>
            </div>

          </div>

          {/* Middle Row: Budget Status, Material Alerts, Labor Today */}
          <div className="dashboard-mid-row">
            
            {/* Card 4: Budget Status */}
            <div className="scip-card dashboard-widget dashboard-widget--double">
              <span className="section-header">Budget vs Costs Status</span>
              <div className="widget-content">
                <div className="budget-financials">
                  <div className="financial-item">
                    <span>Planned Budget</span>
                    <span className="metric-num-sm">{formatCurrency(budget.planned_budget)}</span>
                  </div>
                  <div className="financial-item">
                    <span>Actual Spend to Date</span>
                    <span className="metric-num-sm text-info">{formatCurrency(budget.actual_spend)}</span>
                  </div>
                  <div className="financial-item">
                    <span>Committed Liabilities</span>
                    <span className="metric-num-sm text-warning">{formatCurrency(budget.committed_spend)}</span>
                  </div>
                </div>
                <div className="budget-chart-container" style={{ width: "100%", height: 160 }}>
                  <ResponsiveContainer>
                    <BarChart data={budgetChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                      <XAxis dataKey="name" tick={{ fill: "#8B949E", fontSize: 11 }} axisLine={false} />
                      <YAxis tick={{ fill: "#8B949E", fontSize: 10 }} axisLine={false} tickFormatter={(v) => `${v/1000000}M`} />
                      <Tooltip 
                        contentStyle={{ backgroundColor: "#161B22", borderColor: "#30363D", borderRadius: "8px" }}
                        labelStyle={{ color: "#E6EDF3", fontWeight: 600 }}
                      />
                      <Bar dataKey="Planned" fill="var(--color-border)" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="Actual" fill="var(--color-info)" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="Committed" fill="var(--color-warning)" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* Card 5: Material Alerts */}
            <div className="scip-card dashboard-widget">
              <span className="section-header">Material Shortage Alerts</span>
              <div className="widget-content">
                {material_alerts.length > 0 ? (
                  <div className="material-alerts-list">
                    {material_alerts.map((alert, idx) => (
                      <div key={idx} className="material-alert-strip">
                        <div className="material-alert-meta">
                          <span className="material-alert-name">{alert.material_name}</span>
                          <span className="material-alert-desc">Stock: {alert.current_stock}</span>
                        </div>
                        <span className={`scip-badge ${
                          alert.flag === "LOW_STOCK" 
                            ? "scip-badge--danger" 
                            : alert.flag === "EXCESS_CONSUMPTION" 
                            ? "scip-badge--warning" 
                            : "scip-badge--info"
                        }`}>
                          {alert.flag.replace("_", " ")}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="empty-widget-state">
                    <svg viewBox="0 0 24 24" width="36" height="36" fill="none" stroke="var(--color-success)" strokeWidth="1.5">
                      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                      <polyline points="22 4 12 14.01 9 11.01" />
                    </svg>
                    <span>All stock levels sufficient.</span>
                  </div>
                )}
              </div>
            </div>

            {/* Card 6: Labor Today */}
            <div className="scip-card dashboard-widget">
              <span className="section-header">Labor Telemetry Today</span>
              <div className="widget-content widget-content--center flex-column justify-center">
                <div className="labor-overall-percentage">
                  <span className="metric-number" style={{ color: labor_today.attendance_rate >= 0.8 ? "var(--color-success)" : "var(--color-warning)" }}>
                    {Math.round(labor_today.attendance_rate * 100)}%
                  </span>
                  <span className="labor-label">Attendance Rate</span>
                </div>
                
                <div className="labor-today-metrics">
                  <div className="labor-metric-row">
                    <span>Present Headcount</span>
                    <span className="font-mono text-primary">{labor_today.total_present} / {labor_today.total_planned}</span>
                  </div>
                  <div className="labor-metric-row">
                    <span>Avg Productivity</span>
                    <span className="font-mono text-success">{labor_today.average_productivity}</span>
                  </div>
                  <div className="labor-metric-row">
                    <span>Overtime Logged</span>
                    <span className="font-mono text-warning">{labor_today.total_overtime} hrs</span>
                  </div>
                </div>
              </div>
            </div>

          </div>

          {/* Full-width Milestone Timeline Gantt Strip */}
          <div className="scip-card timeline-widget">
            <span className="section-header">Project Phase Gantt Timeline</span>
            <div className="timeline-gantt-container">
              <div className="gantt-header-dates">
                <span>Start: {project.start_date}</span>
                <span>Target Deadline: {project.planned_end_date}</span>
              </div>
              <div className="gantt-phases-list">
                {project.phases.map((phase) => (
                  <div key={phase.id} className="gantt-phase-row">
                    <div className="gantt-phase-info">
                      <span className="gantt-phase-name">{phase.name}</span>
                      <span className="gantt-phase-dates">Ends: {phase.planned_end}</span>
                    </div>
                    <div className="gantt-bar-wrapper">
                      <div 
                        className={`gantt-bar-fill gantt-bar-fill--${phase.status}`} 
                        style={{ width: `${phase.completion}%` }}
                      >
                        <span className="gantt-bar-percent">{phase.completion}%</span>
                      </div>
                    </div>
                    <span className={`scip-badge gantt-phase-badge scip-badge--${
                      phase.status.includes("completed") ? "success" : phase.status === "delayed" ? "danger" : "warning"
                    }`}>
                      {phase.status.replace("_", " ")}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

        </div>

        {/* Right activity sidebar */}
        <div className="dashboard-activity-column scip-card">
          <span className="section-header">Live Construction Activity Feed</span>
          <div className="activity-feed-list">
            {recent_activity.length > 0 ? (
              recent_activity.map((act, idx) => (
                <div key={idx} className="activity-feed-item">
                  <div className={`activity-icon activity-icon--${act.type}`} />
                  <div className="activity-details">
                    <span className="activity-title">{act.title}</span>
                    <p className="activity-desc">{act.description}</p>
                    <div className="activity-meta">
                      <span className="activity-user">@{act.user}</span>
                      <span className="activity-date">{act.date}</span>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="empty-widget-state">
                <span>No logs submitted recently.</span>
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
};

export default Dashboard;
