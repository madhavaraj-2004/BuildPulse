import React, { useContext, useState, useEffect } from "react";
import { ProjectContext } from "../../context/ProjectContext";
import { AuthContext } from "../../context/AuthContext";
import apiClient from "../../api/client";
import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from "recharts";
import "./Safety.css";

const Safety = () => {
  const { activeProject } = useContext(ProjectContext);
  const { user } = useContext(AuthContext);

  const [incidents, setIncidents] = useState([]);
  const [safetyScoreData, setSafetyScoreData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filters
  const [filterSeverity, setFilterSeverity] = useState("");
  const [filterStatus, setFilterStatus] = useState("");

  // Report Form State
  const [type, setType] = useState("ppe_violation");
  const [severity, setSeverity] = useState("low");
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [formMsg, setFormMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Resolution Form State
  const [resolvingId, setResolvingId] = useState(null);
  const [correctiveAction, setCorrectiveAction] = useState("");
  const [resolvingSubmit, setResolvingSubmit] = useState(false);

  const fetchSafetyData = async () => {
    if (!activeProject) {
      setIncidents([]);
      setSafetyScoreData(null);
      setLoading(false);
      return;
    }
    try {
      const qParams = [];
      if (filterSeverity) qParams.push(`severity=${filterSeverity}`);
      if (filterStatus) qParams.push(`status=${filterStatus}`);
      const qStr = qParams.length > 0 ? `?${qParams.join("&")}` : "";

      const [resScore, resIncidents] = await Promise.all([
        apiClient.get(`/safety/${activeProject._id}/score`),
        apiClient.get(`/safety/${activeProject._id}/incidents${qStr}`)
      ]);
      setSafetyScoreData(resScore.data);
      setIncidents(resIncidents.data);
      setError(null);
    } catch (err) {
      console.error(err);
      setError("Failed to fetch safety records.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    fetchSafetyData();
  }, [activeProject, filterSeverity, filterStatus]);

  const handleIncidentSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setFormMsg("");

    try {
      await apiClient.post(`/safety/${activeProject._id}/incident`, {
        type,
        severity,
        location,
        description,
        photo_urls: photoUrl ? [photoUrl] : []
      });
      setFormMsg("Incident reported successfully!");
      setLocation("");
      setDescription("");
      setPhotoUrl("");
      fetchSafetyData();
    } catch (err) {
      console.error(err);
      setFormMsg("Error logging incident.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleResolveSubmit = async (e) => {
    e.preventDefault();
    setResolvingSubmit(true);

    try {
      await apiClient.put(`/safety/incidents/${resolvingId}/resolve`, {
        corrective_action: correctiveAction
      });
      setResolvingId(null);
      setCorrectiveAction("");
      fetchSafetyData();
    } catch (err) {
      console.error(err);
    } finally {
      setResolvingSubmit(false);
    }
  };

  if (!activeProject) {
    return (
      <div className="scip-card empty-project-placeholder" style={{ padding: "var(--space-6)", textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: "350px", margin: "var(--space-5) auto", maxWidth: "600px", borderRadius: "12px", border: "1px solid var(--color-border)", background: "var(--color-surface)" }}>
        <svg viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="var(--color-warning)" strokeWidth="1.5" style={{ marginBottom: "var(--space-4)", opacity: 0.8 }}>
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="8" x2="12" y2="12" />
          <line x1="12" y1="16" x2="12.01" y2="16" />
        </svg>
        <h3 style={{ color: "var(--color-text-primary)", marginBottom: "var(--space-2)" }}>No Active Project Workspace</h3>
        <p style={{ color: "var(--color-text-secondary)", fontSize: "0.9rem", maxWidth: "420px", margin: "0 auto var(--space-4)", lineHeight: "1.5" }}>
          Please select a project from the workspace selector in the sidebar, or create a new project if none exists.
        </p>
      </div>
    );
  }

  if (loading) {
    return <div className="safety-loading"><div className="spinner" /><span>Computing safety parameters...</span></div>;
  }

  if (error || !safetyScoreData) {
    return <div className="safety-error">{error || "Select a project workspace."}</div>;
  }

  const { safety_score, safety_streak_days } = safetyScoreData;

  // Donut chart: open vs resolved
  const openCount = incidents.filter(i => i.status === "open").length;
  const resolvedCount = incidents.filter(i => i.status === "resolved").length;
  const pieData = [
    { name: "Open Violations", value: openCount },
    { name: "Resolved Risks", value: resolvedCount }
  ];
  const COLORS = ["var(--color-danger)", "var(--color-success)"];

  const getSeverityBadgeClass = (sev) => {
    if (sev === "critical" || sev === "high") return "scip-badge--danger";
    if (sev === "medium") return "scip-badge--warning";
    return "scip-badge--muted";
  };

  return (
    <div className="safety-view animate-fade-in">
      
      {/* Top row: Score, Streak, Donut */}
      <div className="safety-summary-row">
        
        {/* Score Card */}
        <div className="scip-card safety-metric-box">
          <span className="section-header">Safety Health Index</span>
          <div className="safety-dial-wrapper">
            <span className="metric-number" style={{ color: safety_score >= 80 ? "var(--color-success)" : safety_score >= 60 ? "var(--color-warning)" : "var(--color-danger)" }}>
              {safety_score}
            </span>
            <span className="dial-caption">Scale: 0 - 100</span>
          </div>
        </div>

        {/* Streak Card */}
        <div className="scip-card safety-metric-box">
          <span className="section-header">Safety Streak Counter</span>
          <div className="safety-streak-wrapper">
            <span className="metric-number text-success">{safety_streak_days}</span>
            <span className="dial-caption">Days without critical event</span>
          </div>
        </div>

        {/* Donut Card */}
        <div className="scip-card safety-metric-box flex-row align-center justify-space-between">
          <span className="section-header">Risk Resolution Ratio</span>
          <div style={{ width: 140, height: 110 }}>
            <ResponsiveContainer>
              <PieChart>
                <Pie data={pieData} innerRadius={30} outerRadius={45} paddingAngle={2} dataKey="value">
                  {pieData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ backgroundColor: "#161B22", borderColor: "#30363D", fontSize: 10 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="pie-legends-text">
            <span className="legend-label text-danger">● Open: {openCount}</span>
            <span className="legend-label text-success">● Done: {resolvedCount}</span>
          </div>
        </div>

      </div>

      {/* Main layout */}
      <div className="safety-layout-grid">
        
        {/* Left Side: Incident lists with filters */}
        <div className="safety-left-column">
          
          <div className="scip-card safety-feed-card">
            <div className="feed-header-filters">
              <span className="section-header">Safety incidents feed</span>
              <div className="filters-group">
                <select 
                  className="scip-select select-sm" 
                  value={filterSeverity} 
                  onChange={(e) => setFilterSeverity(e.target.value)}
                >
                  <option value="">All Severities</option>
                  <option value="critical">Critical</option>
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>

                <select 
                  className="scip-select select-sm" 
                  value={filterStatus} 
                  onChange={(e) => setFilterStatus(e.target.value)}
                >
                  <option value="">All Statuses</option>
                  <option value="open">Open</option>
                  <option value="resolved">Resolved</option>
                </select>
              </div>
            </div>

            <div className="incidents-scroll-list">
              {incidents.length > 0 ? (
                incidents.map((inc) => (
                  <div key={inc._id} className={`incident-strip incident-strip--${inc.status}`}>
                    <div className="incident-strip-header">
                      <div className="incident-title-meta">
                        <span className="incident-type">{inc.type.replace("_", " ").toUpperCase()}</span>
                        <span className="incident-loc">@{inc.location}</span>
                      </div>
                      <div className="incident-badges">
                        <span className={`scip-badge ${getSeverityBadgeClass(inc.severity)}`}>
                          {inc.severity}
                        </span>
                        <span className={`scip-badge ${inc.status === "open" ? "scip-badge--danger" : "scip-badge--success"}`}>
                          {inc.status}
                        </span>
                      </div>
                    </div>
                    
                    <p className="incident-description">{inc.description}</p>
                    
                    {inc.photo_urls && inc.photo_urls.length > 0 && (
                      <div className="incident-photos">
                        {inc.photo_urls.map((ph, pIdx) => (
                          <img key={pIdx} src={ph} alt="Hazard" className="incident-photo" />
                        ))}
                      </div>
                    )}

                    {inc.status === "resolved" ? (
                      <div className="incident-corrective-box">
                        <strong>Corrective Action:</strong> {inc.corrective_action}
                        <span className="resolved-date">Closed on: {inc.resolved_at}</span>
                      </div>
                    ) : (
                      (user.role === "admin" || user.role === "safety_officer" || user.role === "project_manager") && (
                        <div className="incident-action-row">
                          {resolvingId === inc._id ? (
                            <form onSubmit={handleResolveSubmit} className="resolve-form">
                              <input
                                type="text"
                                required
                                className="scip-input input-sm"
                                placeholder="Enter corrective action details..."
                                value={correctiveAction}
                                onChange={(e) => setCorrectiveAction(e.target.value)}
                              />
                              <button type="submit" disabled={resolvingSubmit} className="scip-btn scip-btn--primary btn-sm">
                                Submit Closeout
                              </button>
                              <button type="button" onClick={() => setResolvingId(null)} className="scip-btn scip-btn--secondary btn-sm">
                                Cancel
                              </button>
                            </form>
                          ) : (
                            <button onClick={() => setResolvingId(inc._id)} className="scip-btn scip-btn--secondary btn-sm">
                              Resolve Incident
                            </button>
                          )}
                        </div>
                      )
                    )}
                    
                    <span className="incident-reported-by">Reported by: @{inc.reported_by} on {inc.date}</span>
                  </div>
                ))
              ) : (
                <div className="empty-widget-state">
                  <span>No safety incidents logged matching filters.</span>
                </div>
              )}
            </div>
          </div>

        </div>

        {/* Right Side: Log Incident */}
        <div className="safety-right-column">
          {(user.role === "admin" || user.role === "safety_officer" || user.role === "site_engineer") && (
            <div className="scip-card incident-form-card">
              <span className="section-header">Report Safety Event / Hazard</span>
              <form onSubmit={handleIncidentSubmit} className="incident-form">
                {formMsg && <div className="tx-msg-banner">{formMsg}</div>}
                
                <div className="scip-input-group">
                  <label className="scip-label">Hazard Type</label>
                  <select
                    className="scip-select"
                    value={type}
                    onChange={(e) => setType(e.target.value)}
                  >
                    <option value="ppe_violation">PPE Violation</option>
                    <option value="slip_trip">Slip or Trip Hazard</option>
                    <option value="equipment_hazard">Equipment/Machinery Hazard</option>
                    <option value="near_miss">Near Miss Event</option>
                    <option value="injury">Physical Injury</option>
                    <option value="other">Other Incident</option>
                  </select>
                </div>

                <div className="scip-input-group">
                  <label className="scip-label">Severity Level</label>
                  <select
                    className="scip-select"
                    value={severity}
                    onChange={(e) => setSeverity(e.target.value)}
                  >
                    <option value="low">Low Risk (Informational)</option>
                    <option value="medium">Medium Risk (Needs Check)</option>
                    <option value="high">High Risk (Needs Stop)</option>
                    <option value="critical">Critical (Site Shutdown)</option>
                  </select>
                </div>

                <div className="scip-input-group">
                  <label className="scip-label">Hazard Location</label>
                  <input
                    type="text"
                    required
                    className="scip-input"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="e.g. Tower A - Floor 9 near lift"
                  />
                </div>

                <div className="scip-input-group">
                  <label className="scip-label">Attachment Image URL</label>
                  <input
                    type="text"
                    className="scip-input"
                    value={photoUrl}
                    onChange={(e) => setPhotoUrl(e.target.value)}
                    placeholder="http://..."
                  />
                </div>

                <div className="scip-input-group">
                  <label className="scip-label">Incident Description</label>
                  <textarea
                    required
                    rows="3"
                    className="scip-textarea"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Provide specific details about workers observed, machinery settings, or structural hazards..."
                  />
                </div>

                <button type="submit" disabled={submitting} className="scip-btn scip-btn--primary">
                  {submitting ? "Logging event..." : "Publish Safety Incident"}
                </button>
              </form>
            </div>
          )}
        </div>

      </div>
    </div>
  );
};

export default Safety;
