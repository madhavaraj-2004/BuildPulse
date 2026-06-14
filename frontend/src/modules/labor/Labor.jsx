import React, { useContext, useState, useEffect } from "react";
import { ProjectContext } from "../../context/ProjectContext";
import { AuthContext } from "../../context/AuthContext";
import apiClient from "../../api/client";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import "./Labor.css";

const Labor = () => {
  const { activeProject } = useContext(ProjectContext);
  const { user } = useContext(AuthContext);

  const [summary, setSummary] = useState(null);
  const [leaderboardData, setLeaderboardData] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [trends, setTrends] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Form states for attendance submission
  const [formMsg, setFormMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);
  
  // Custom manual team inputs
  const [teamsInputs, setTeamsInputs] = useState([]);

  const fetchLaborData = async () => {
    if (!activeProject) {
      setLoading(false);
      setSummary(null);
      setLeaderboardData([]);
      setAlerts([]);
      setTrends([]);
      return;
    }
    try {
      const [resSummary, resTeams, resTrends] = await Promise.all([
        apiClient.get(`/labor/${activeProject._id}/summary`),
        apiClient.get(`/labor/${activeProject._id}/teams`),
        apiClient.get(`/labor/${activeProject._id}/trends`)
      ]);
      setSummary(resSummary.data);
      setLeaderboardData(resTeams.data.leaderboard);
      setAlerts(resTeams.data.alerts);
      setTrends(resTrends.data);
      setError(null);
    } catch (err) {
      console.error(err);
      setError("Failed to load labor metrics.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    fetchLaborData();
  }, [activeProject]);

  const handleInputChange = (idx, field, val) => {
    const updated = [...teamsInputs];
    updated[idx][field] = val;
    setTeamsInputs(updated);
  };

  const handleAddTeamInput = () => {
    setTeamsInputs([
      ...teamsInputs,
      {
        team_id: `team-${Date.now()}`,
        team_name: "",
        supervisor: "",
        planned_headcount: 10,
        present_headcount: 0,
        tasks: "",
        overtime: 0
      }
    ]);
  };

  const handleRemoveTeamInput = (idx) => {
    const updated = [...teamsInputs];
    updated.splice(idx, 1);
    setTeamsInputs(updated);
  };

  const handleAttendanceSubmit = async (e) => {
    e.preventDefault();
    if (teamsInputs.length === 0) {
      setFormMsg("Please add at least one labor team row before submitting.");
      return;
    }
    setSubmitting(true);
    setFormMsg("");

    try {
      const formattedTeams = teamsInputs.map(t => ({
        team_id: t.team_id,
        team_name: t.team_name,
        supervisor: t.supervisor,
        planned_headcount: parseInt(t.planned_headcount),
        present_headcount: parseInt(t.present_headcount),
        attendance_rate: 0, 
        productivity_score: 0, 
        tasks_completed: t.tasks ? t.tasks.split(",").map(i => i.trim()) : [],
        overtime_hours: parseFloat(t.overtime || 0)
      }));

      await apiClient.post(`/labor/${activeProject._id}/attendance`, {
        teams: formattedTeams
      });

      setFormMsg("Attendance logs submitted successfully!");
      setTeamsInputs([]); // clear form
      fetchLaborData();
    } catch (err) {
      console.error(err);
      setFormMsg("Failed to upload attendance records.");
    } finally {
      setSubmitting(false);
    }
  };

  if (!activeProject) {
    return (
      <div className="labor-error" style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: "50vh" }}>
        <svg viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="var(--color-warning)" strokeWidth="2" style={{ marginBottom: "15px" }}>
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="8" x2="12" y2="12" />
          <line x1="12" y1="16" x2="12.01" y2="16" />
        </svg>
        <p>No active project selected. Please create or select a project in the sidebar.</p>
      </div>
    );
  }

  if (loading) {
    return <div className="labor-loading"><div className="spinner" /><span>Assembling labor analytics...</span></div>;
  }

  if (error || !summary) {
    return <div className="labor-error">{error || "Loading..."}</div>;
  }

  // Heatmap helper calculations
  const heatmapDays = [];
  const totalTrendRecords = trends.length;
  for (let i = 0; i < 28; i++) {
    if (i < totalTrendRecords) {
      const record = trends[totalTrendRecords - 1 - i];
      heatmapDays.push({
        date: record.date,
        rate: record.attendance_rate,
        active: true
      });
    } else {
      heatmapDays.push({
        date: `Day -${i}`,
        rate: 0.0,
        active: false
      });
    }
  }
  heatmapDays.reverse();

  const getHeatmapColor = (day) => {
    if (!day.active) return "var(--color-surface-2)";
    const rate = day.rate;
    if (rate >= 0.9) return "#2ea44f"; 
    if (rate >= 0.8) return "#3FB950"; 
    if (rate >= 0.7) return "#E3B341"; 
    return "#F85149"; 
  };

  return (
    <div className="labor-view animate-fade-in">
      
      {/* Metrics Row */}
      <div className="labor-summary-header">
        <div className="scip-card labor-metric-card">
          <span>Overall Attendance (Latest)</span>
          <strong className="metric-number">{Math.round((summary.attendance_rate || 0) * 100)}%</strong>
          <span className="metric-subtext">Present: {summary.total_present} / {summary.total_planned} workers</span>
        </div>
        <div className="scip-card labor-metric-card">
          <span>Average Productivity Index</span>
          <strong className="metric-number text-success">{summary.average_productivity}</strong>
          <span className="metric-subtext">Calculated from task weights</span>
        </div>
        <div className="scip-card labor-metric-card">
          <span>Overtime Hours Today</span>
          <strong className="metric-number text-warning">{summary.total_overtime}h</strong>
          <span className="metric-subtext">Across active subcontractor shifts</span>
        </div>
      </div>

      <div className="labor-layout-grid">
        
        {/* Left column: Heatmap, charts, and form */}
        <div className="labor-left-column">
          
          {/* Heatmap calendar */}
          <div className="scip-card heatmap-card">
            <span className="section-header">Attendance Heatmap Calendar (Last 28 Days)</span>
            <div className="heatmap-grid">
              {heatmapDays.map((day, idx) => (
                <div 
                  key={idx} 
                  className="heatmap-block"
                  style={{ backgroundColor: getHeatmapColor(day) }}
                  title={day.active ? `${day.date} - Attendance: ${Math.round(day.rate * 100)}%` : "No records recorded"}
                />
              ))}
            </div>
            <div className="heatmap-legend">
              <span>Low (&lt;70%)</span>
              <div className="legend-blocks">
                <span className="legend-block" style={{ backgroundColor: "#F85149" }} />
                <span className="legend-block" style={{ backgroundColor: "#E3B341" }} />
                <span className="legend-block" style={{ backgroundColor: "#3FB950" }} />
                <span className="legend-block" style={{ backgroundColor: "#2ea44f" }} />
              </div>
              <span>Sufficient (&gt;90%)</span>
            </div>
          </div>

          {/* Line chart: Productivity Trend */}
          <div className="scip-card labor-chart-card">
            <span className="section-header">30-Day Productivity & Attendance trends</span>
            {trends.length === 0 ? (
              <div className="empty-widget-state" style={{ height: 200, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <span>No logs submitted yet. Chart will populate once shift records are published.</span>
              </div>
            ) : (
              <div style={{ width: "100%", height: 200 }}>
                <ResponsiveContainer>
                  <LineChart data={trends}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                    <XAxis dataKey="date" tick={{ fill: "#8B949E", fontSize: 10 }} />
                    <YAxis tick={{ fill: "#8B949E", fontSize: 10 }} domain={[0, 1.2]} />
                    <Tooltip 
                      contentStyle={{ backgroundColor: "#161B22", borderColor: "#30363D", borderRadius: "8px" }}
                      labelStyle={{ color: "#E6EDF3" }}
                    />
                    <Line type="monotone" dataKey="productivity_score" stroke="var(--color-success)" strokeWidth={2.5} name="Productivity Score" />
                    <Line type="monotone" dataKey="attendance_rate" stroke="var(--color-info)" strokeWidth={2} strokeDasharray="3 3" name="Attendance Rate" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* Form to submit daily attendance (site engineer and above) */}
          {(user.role === "admin" || user.role === "project_manager" || user.role === "site_engineer") && (
            <div className="scip-card attendance-form-card">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "15px" }}>
                <span className="section-header" style={{ marginBottom: 0 }}>Record Today's Attendance Logs</span>
                <button type="button" onClick={handleAddTeamInput} className="scip-btn scip-btn--secondary" style={{ padding: "6px 12px", fontSize: "0.8rem" }}>
                  + Add Team Row
                </button>
              </div>

              <form onSubmit={handleAttendanceSubmit} className="attendance-form">
                {formMsg && <div className="form-info-banner" style={{ marginBottom: "15px" }}>{formMsg}</div>}
                
                {teamsInputs.length === 0 ? (
                  <div className="empty-widget-state" style={{ padding: "30px 10px", marginBottom: "15px" }}>
                    <span>No subcontractor logs added. Click "+ Add Team Row" to start.</span>
                  </div>
                ) : (
                  <table className="attendance-table" style={{ width: "100%", marginBottom: "15px" }}>
                    <thead>
                      <tr>
                        <th>Team Name</th>
                        <th>Supervisor</th>
                        <th>Planned</th>
                        <th>Present</th>
                        <th>Overtime (Hrs)</th>
                        <th>Tasks</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {teamsInputs.map((team, idx) => (
                        <tr key={team.team_id}>
                          <td>
                            <input
                              type="text"
                              required
                              className="scip-input table-input"
                              placeholder="e.g. Masonry Team"
                              value={team.team_name}
                              onChange={(e) => handleInputChange(idx, "team_name", e.target.value)}
                            />
                          </td>
                          <td>
                            <input
                              type="text"
                              required
                              className="scip-input table-input"
                              placeholder="e.g. Rajesh K."
                              value={team.supervisor}
                              onChange={(e) => handleInputChange(idx, "supervisor", e.target.value)}
                            />
                          </td>
                          <td>
                            <input
                              type="number"
                              min="1"
                              required
                              className="scip-input table-input"
                              style={{ width: "65px" }}
                              value={team.planned_headcount}
                              onChange={(e) => handleInputChange(idx, "planned_headcount", e.target.value)}
                            />
                          </td>
                          <td>
                            <input
                              type="number"
                              min="0"
                              required
                              className="scip-input table-input"
                              style={{ width: "65px" }}
                              value={team.present_headcount}
                              onChange={(e) => handleInputChange(idx, "present_headcount", e.target.value)}
                            />
                          </td>
                          <td>
                            <input
                              type="number"
                              step="0.5"
                              min="0"
                              className="scip-input table-input"
                              style={{ width: "65px" }}
                              value={team.overtime}
                              onChange={(e) => handleInputChange(idx, "overtime", e.target.value)}
                            />
                          </td>
                          <td>
                            <input
                              type="text"
                              className="scip-input"
                              value={team.tasks}
                              onChange={(e) => handleInputChange(idx, "tasks", e.target.value)}
                              placeholder="e.g. Slab casting, binding"
                            />
                          </td>
                          <td>
                            <button
                              type="button"
                              className="scip-btn scip-btn--danger"
                              style={{ padding: "4px 8px", fontSize: "0.75rem" }}
                              onClick={() => handleRemoveTeamInput(idx)}
                            >
                              Delete
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}

                <button type="submit" disabled={submitting || teamsInputs.length === 0} className="scip-btn scip-btn--primary submit-att-btn" style={{ width: "100%" }}>
                  {submitting ? "Logging attendance..." : "Publish Shift Records"}
                </button>
              </form>
            </div>
          )}

        </div>

        {/* Right column: Leaderboards and Alerts */}
        <div className="labor-right-column">
          
          {/* Alerts panel */}
          {alerts.length > 0 && (
            <div className="scip-card labor-alerts-card">
              <span className="section-header text-danger">Consecutive Absences Alerts</span>
              <div className="alerts-feed">
                {alerts.map((al, idx) => (
                  <div key={idx} className="labor-alert-strip">
                    <div className="alert-bullet" />
                    <div className="alert-meta">
                      <strong>{al.team_name}</strong>
                      <span>Supervisor: {al.supervisor}</span>
                      <p className="alert-reason">{al.alert}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Leaderboard panel */}
          <div className="scip-card labor-leaderboard-card">
            <span className="section-header">Subcontractor Productivity Leaderboard</span>
            <div className="leaderboard-feed">
              {leaderboardData.length === 0 ? (
                <div className="empty-widget-state" style={{ padding: "20px 0" }}>
                  <span>No subcontractor records logged yet.</span>
                </div>
              ) : (
                leaderboardData.map((team, idx) => (
                  <div key={idx} className="leaderboard-item">
                    <div className="leaderboard-header">
                      <div className="leaderboard-rank">#{idx + 1}</div>
                      <div className="leaderboard-info">
                        <span className="team-name">{team.team_name}</span>
                        <span className="team-sup">Sup: {team.supervisor}</span>
                      </div>
                      <span className="team-score">{team.avg_productivity_score}</span>
                    </div>
                    <div className="leaderboard-bar-track">
                      <div 
                        className="leaderboard-bar-fill"
                        style={{ 
                          width: `${Math.min(100, (team.avg_productivity_score || 0) * 100)}%`,
                          backgroundColor: team.avg_productivity_score > 0.8 ? "var(--color-success)" : team.avg_productivity_score > 0.5 ? "var(--color-warning)" : "var(--color-danger)"
                        }}
                      />
                    </div>
                    <div className="leaderboard-footer">
                      <span>Attendance: {Math.round((team.avg_attendance_rate || 0) * 100)}%</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

        </div>

      </div>
    </div>
  );
};

export default Labor;
