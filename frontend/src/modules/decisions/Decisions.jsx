import React, { useContext, useState, useEffect } from "react";
import { ProjectContext } from "../../context/ProjectContext";
import { AuthContext } from "../../context/AuthContext";
import apiClient from "../../api/client";
import "./Decisions.css";

const Decisions = () => {
  const { activeProject } = useContext(ProjectContext);
  const { user } = useContext(AuthContext);

  const [decisions, setDecisions] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterType, setFilterType] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Form State
  const [title, setTitle] = useState("");
  const [type, setType] = useState("design_change");
  const [approvedBy, setApprovedBy] = useState("");
  const [costDelta, setCostDelta] = useState(0);
  const [timelineDelta, setTimelineDelta] = useState(0);
  const [phasesAffected, setPhasesAffected] = useState("");
  const [tags, setTags] = useState("");
  const [description, setDescription] = useState("");
  const [formMsg, setFormMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const fetchDecisions = async () => {
    if (!activeProject) {
      setDecisions([]);
      setLoading(false);
      return;
    }
    try {
      let endpoint = `/decisions/${activeProject._id}`;
      if (searchQuery) {
        endpoint = `/decisions/${activeProject._id}/search?q=${encodeURIComponent(searchQuery)}`;
      }
      
      const response = await apiClient.get(endpoint);
      
      // Filter by type client-side if searching (search endpoint doesn't support type filters directly)
      let list = response.data;
      if (filterType !== "all") {
        list = list.filter(d => d.type === filterType);
      }
      
      setDecisions(list);
      setError(null);
    } catch (err) {
      console.error(err);
      setError("Failed to query decision logs.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    fetchDecisions();
  }, [activeProject, searchQuery, filterType]);

  const handleDecisionSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setFormMsg("");

    try {
      await apiClient.post(`/decisions/${activeProject._id}`, {
        type,
        title,
        description,
        impact: {
          cost_delta: parseFloat(costDelta),
          timeline_delta_days: parseInt(timelineDelta),
          phases_affected: phasesAffected ? phasesAffected.split(",").map(i => i.trim()) : []
        },
        approved_by: approvedBy,
        attachments: [],
        tags: tags ? tags.split(",").map(i => i.trim()) : [],
      });
      setFormMsg("Decision logged successfully!");
      setTitle("");
      setApprovedBy("");
      setCostDelta(0);
      setTimelineDelta(0);
      setPhasesAffected("");
      setTags("");
      setDescription("");
      fetchDecisions();
    } catch (err) {
      console.error(err);
      setFormMsg("Error creating decision log.");
    } finally {
      setSubmitting(false);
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

  if (loading && decisions.length === 0) {
    return <div className="decisions-loading"><div className="spinner" /><span>Searching memory index...</span></div>;
  }

  return (
    <div className="decisions-view animate-fade-in">
      
      {/* Top search bar & filter tabs */}
      <div className="decisions-controls-row">
        <div className="scip-card search-card">
          <div className="search-bar-wrapper">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="var(--color-text-secondary)" strokeWidth="2.5" className="search-icon">
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              type="text"
              className="scip-input search-input"
              placeholder="Search decisions (e.g. 'Why was Phase 2 delayed?')"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          
          <div className="filter-tabs">
            <button onClick={() => setFilterType("all")} className={`filter-tab ${filterType === "all" ? "filter-tab--active" : ""}`}>
              All Decisions
            </button>
            <button onClick={() => setFilterType("design_change")} className={`filter-tab ${filterType === "design_change" ? "filter-tab--active" : ""}`}>
              Design Changes
            </button>
            <button onClick={() => setFilterType("budget_approval")} className={`filter-tab ${filterType === "budget_approval" ? "filter-tab--active" : ""}`}>
              Budget Approvals
            </button>
            <button onClick={() => setFilterType("contractor_change")} className={`filter-tab ${filterType === "contractor_change" ? "filter-tab--active" : ""}`}>
              Contractor Changes
            </button>
            <button onClick={() => setFilterType("delay_mitigation")} className={`filter-tab ${filterType === "delay_mitigation" ? "filter-tab--active" : ""}`}>
              Delay Mitigation
            </button>
          </div>
        </div>
      </div>

      <div className="decisions-layout-grid">
        
        {/* Left Side: Timeline Feed */}
        <div className="decisions-left-column">
          
          <div className="scip-card timeline-card">
            <span className="section-header">Decision Timeline Memory</span>
            <div className="decisions-vertical-timeline">
              {decisions.length > 0 ? (
                decisions.map((dec) => {
                  const hasCost = dec.impact.cost_delta !== 0;
                  const hasTime = dec.impact.timeline_delta_days !== 0;

                  return (
                    <div key={dec._id} className="decision-timeline-item">
                      <div className="decision-marker" />
                      <div className="decision-bubble animate-slide-up">
                        
                        <div className="decision-bubble-header">
                          <span className="decision-date font-mono">{dec.date}</span>
                          <span className="scip-badge scip-badge--info">{dec.type.replace("_", " ")}</span>
                        </div>

                        <h3 className="decision-title">{dec.title}</h3>
                        <p className="decision-description">{dec.description}</p>

                        {/* Impact Block */}
                        <div className="decision-impact-block">
                          <div className="impact-indicator">
                            <span>Cost Delta</span>
                            <strong className={dec.impact.cost_delta > 0 ? "text-danger" : dec.impact.cost_delta < 0 ? "text-success" : ""}>
                              {dec.impact.cost_delta > 0 ? "+" : ""}
                              {dec.impact.cost_delta.toLocaleString()} INR
                            </strong>
                          </div>
                          <div className="impact-indicator">
                            <span>Timeline Shift</span>
                            <strong className={dec.impact.timeline_delta_days > 0 ? "text-danger" : dec.impact.timeline_delta_days < 0 ? "text-success" : ""}>
                              {dec.impact.timeline_delta_days > 0 ? "+" : ""}
                              {dec.impact.timeline_delta_days} Days
                            </strong>
                          </div>
                          {dec.impact.phases_affected.length > 0 && (
                            <div className="impact-indicator full-width">
                              <span>Phases Affected</span>
                              <div className="phase-tags-row">
                                {dec.impact.phases_affected.map((p, pIdx) => (
                                  <span key={pIdx} className="phase-tag">{p}</span>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>

                        <div className="decision-bubble-footer">
                          <span>Approved by: <strong>{dec.approved_by}</strong></span>
                          <span>Logged by: @{dec.created_by}</span>
                          {dec.tags.length > 0 && (
                            <div className="decision-tags">
                              {dec.tags.map((t, idx) => (
                                <span key={idx} className="dec-tag">#{t}</span>
                              ))}
                            </div>
                          )}
                        </div>

                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="empty-widget-state">
                  <span>No matching decisions in platform memory.</span>
                </div>
              )}
            </div>
          </div>

        </div>

        {/* Right Side: Log Decision */}
        <div className="decisions-right-column">
          {(user.role === "admin" || user.role === "project_manager") && (
            <div className="scip-card decision-form-card">
              <span className="section-header">Log Executive Site Decision</span>
              <form onSubmit={handleDecisionSubmit} className="decision-form">
                {formMsg && <div className="tx-msg-banner">{formMsg}</div>}
                
                <div className="scip-input-group">
                  <label className="scip-label">Decision Type</label>
                  <select
                    className="scip-select"
                    value={type}
                    onChange={(e) => setType(e.target.value)}
                  >
                    <option value="design_change">Design/Structural Change</option>
                    <option value="budget_approval">Budget Allocation Approval</option>
                    <option value="contractor_change">Subcontractor/Labor Change</option>
                    <option value="delay_mitigation">Delay Mitigation/Timeline Adjustment</option>
                    <option value="other">Other Site Event</option>
                  </select>
                </div>

                <div className="scip-input-group">
                  <label className="scip-label">Decision Title</label>
                  <input
                    type="text"
                    required
                    className="scip-input"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Brief headline summarizing change..."
                  />
                </div>

                <div className="scip-input-group">
                  <label className="scip-label">Approving Authority</label>
                  <input
                    type="text"
                    required
                    className="scip-input"
                    value={approvedBy}
                    onChange={(e) => setApprovedBy(e.target.value)}
                    placeholder="Client name, municipal body, etc."
                  />
                </div>

                <div className="decisions-form-row">
                  <div className="scip-input-group flex-1">
                    <label className="scip-label">Cost Impact (INR)</label>
                    <input
                      type="number"
                      className="scip-input"
                      value={costDelta}
                      onChange={(e) => setCostDelta(e.target.value)}
                    />
                  </div>
                  <div className="scip-input-group flex-1">
                    <label className="scip-label">Timeline Delta (Days)</label>
                    <input
                      type="number"
                      className="scip-input"
                      value={timelineDelta}
                      onChange={(e) => setTimelineDelta(e.target.value)}
                    />
                  </div>
                </div>

                <div className="scip-input-group">
                  <label className="scip-label">Phases Affected (Comma-separated)</label>
                  <input
                    type="text"
                    className="scip-input"
                    value={phasesAffected}
                    onChange={(e) => setPhasesAffected(e.target.value)}
                    placeholder="phase-structure, phase-finishing"
                  />
                </div>

                <div className="scip-input-group">
                  <label className="scip-label">Search tags (Comma-separated)</label>
                  <input
                    type="text"
                    className="scip-input"
                    value={tags}
                    onChange={(e) => setTags(e.target.value)}
                    placeholder="structural, slab, steel"
                  />
                </div>

                <div className="scip-input-group">
                  <label className="scip-label">Detailed Description & Context</label>
                  <textarea
                    required
                    rows="3"
                    className="scip-textarea"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Provide context on why this decision was made and what specific options were assessed..."
                  />
                </div>

                <button type="submit" disabled={submitting} className="scip-btn scip-btn--primary">
                  {submitting ? "Logging decision..." : "Publish Decision Log"}
                </button>
              </form>
            </div>
          )}
        </div>

      </div>
    </div>
  );
};

export default Decisions;
