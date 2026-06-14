import React, { useContext, useState } from "react";
import { ProjectContext } from "../../context/ProjectContext";
import { AuthContext } from "../../context/AuthContext";
import apiClient from "../../api/client";
import "./Progress.css";

const Progress = () => {
  const { activeProject, refreshActiveProject } = useContext(ProjectContext);
  const { user } = useContext(AuthContext);

  const [workDone, setWorkDone] = useState("");
  const [delta, setDelta] = useState(1.0);
  const [photoUrl, setPhotoUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState("");

  if (!activeProject) {
    return <div>Select a project workspace.</div>;
  }

  // Days Remaining Countdown
  const today = new Date();
  const plannedEnd = new Date(activeProject.planned_end_date);
  const diffTime = plannedEnd - today;
  const daysRemaining = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

  let countdownColorClass = "countdown--green";
  if (daysRemaining <= 15) {
    countdownColorClass = "countdown--red";
  } else if (daysRemaining <= 45) {
    countdownColorClass = "countdown--yellow";
  }

  const handleLogSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setMsg("");

    try {
      await apiClient.post(`/projects/${activeProject._id}/daily-log`, {
        work_done: workDone,
        completion_delta: parseFloat(delta),
        photos: photoUrl ? [photoUrl] : []
      });
      setWorkDone("");
      setDelta(1.0);
      setPhotoUrl("");
      setMsg("Daily log submitted successfully!");
      refreshActiveProject();
    } catch (err) {
      console.error(err);
      setMsg("Error submitting daily log.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleMilestoneToggle = async (milestoneId, currentStatus) => {
    if (user.role !== "admin" && user.role !== "project_manager") return;
    
    const nextStatus = currentStatus === "completed" ? "pending" : "completed";
    const actualDate = nextStatus === "completed" ? new Date().toISOString().split("T")[0] : null;

    try {
      await apiClient.put(`/projects/${activeProject._id}/milestones/${milestoneId}`, {
        status: nextStatus,
        actual_date: actualDate
      });
      refreshActiveProject();
    } catch (err) {
      console.error(err);
    }
  };

  const sortedLogs = [...activeProject.daily_logs].reverse();

  return (
    <div className="progress-view animate-fade-in">
      
      {/* Days remaining banner */}
      <div className={`countdown-banner ${countdownColorClass}`}>
        <div className="countdown-info">
          <span className="countdown-days">{daysRemaining > 0 ? daysRemaining : 0}</span>
          <div className="countdown-texts">
            <span className="countdown-title">Days Remaining</span>
            <span className="countdown-desc">until planned deadline ({activeProject.planned_end_date})</span>
          </div>
        </div>
        <div className="countdown-progress">
          <span>Overall Project: <strong>{activeProject.overall_completion}% Complete</strong></span>
        </div>
      </div>

      <div className="progress-layout">
        
        {/* Left Side: Submit logs and timeline */}
        <div className="progress-left-column">
          
          {/* Form to submit daily log (site engineer, PM, admin) */}
          {(user.role === "admin" || user.role === "project_manager" || user.role === "site_engineer") && (
            <div className="scip-card progress-form-card">
              <span className="section-header">Submit Daily Progress Log</span>
              <form onSubmit={handleLogSubmit} className="progress-form">
                {msg && <div className="form-info-banner">{msg}</div>}
                
                <div className="scip-input-group">
                  <label className="scip-label">Work Completed Today</label>
                  <textarea
                    required
                    className="scip-textarea"
                    rows="3"
                    value={workDone}
                    onChange={(e) => setWorkDone(e.target.value)}
                    placeholder="Describe specific structures casted, excavations finished, or tasks logged..."
                  />
                </div>

                <div className="progress-form-row">
                  <div className="scip-input-group flex-1">
                    <label className="scip-label">Completion Delta (% increase)</label>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      max="10"
                      className="scip-input"
                      value={delta}
                      onChange={(e) => setDelta(e.target.value)}
                    />
                  </div>
                  <div className="scip-input-group flex-1">
                    <label className="scip-label">Photo Attachment (URL)</label>
                    <input
                      type="text"
                      className="scip-input"
                      value={photoUrl}
                      onChange={(e) => setPhotoUrl(e.target.value)}
                      placeholder="http://..."
                    />
                  </div>
                </div>

                <button type="submit" disabled={submitting} className="scip-btn scip-btn--primary">
                  {submitting ? "Submitting..." : "Publish Log Entry"}
                </button>
              </form>
            </div>
          )}

          {/* Daily Logs Timeline Feed */}
          <div className="scip-card progress-feed-card">
            <span className="section-header">Daily Progress logs feed</span>
            <div className="logs-feed-list">
              {sortedLogs.length > 0 ? (
                sortedLogs.map((log, idx) => (
                  <div key={idx} className="log-feed-item">
                    <div className="log-feed-bullet" />
                    <div className="log-feed-content">
                      <div className="log-feed-header">
                        <span className="log-feed-date">{log.date}</span>
                        <span className="scip-badge scip-badge--success">+{log.completion_delta}% delta</span>
                      </div>
                      <p className="log-feed-work">{log.work_done}</p>
                      {log.photos && log.photos.length > 0 && (
                        <div className="log-feed-photos">
                          {log.photos.map((ph, pIdx) => (
                            <img key={pIdx} src={ph} alt="Site" className="log-photo-thumbnail" />
                          ))}
                        </div>
                      )}
                      <span className="log-feed-reporter">Logged by: @{log.reported_by}</span>
                    </div>
                  </div>
                ))
              ) : (
                <div className="empty-widget-state">
                  <span>No daily logs found.</span>
                </div>
              )}
            </div>
          </div>

        </div>

        {/* Right Side: Milestones */}
        <div className="progress-right-column scip-card">
          <span className="section-header">Milestones Timeline</span>
          <div className="milestones-vertical-list">
            {activeProject.milestones.map((ms) => {
              const isCompleted = ms.status === "completed";
              const isDelayed = ms.status === "delayed";
              
              let msClass = "milestone-item--pending";
              if (isCompleted) msClass = "milestone-item--completed";
              if (isDelayed) msClass = "milestone-item--delayed";

              return (
                <div key={ms.id} className={`milestone-item ${msClass}`}>
                  <div 
                    className="milestone-checkbox" 
                    onClick={() => handleMilestoneToggle(ms.id, ms.status)}
                    style={{ cursor: (user.role === "admin" || user.role === "project_manager") ? "pointer" : "default" }}
                  >
                    {isCompleted && (
                      <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="3">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    )}
                  </div>
                  <div className="milestone-details">
                    <span className="milestone-name">{ms.name}</span>
                    <div className="milestone-dates">
                      <span>Target: {ms.planned_date}</span>
                      {ms.actual_date && <span className="actual-done">Done: {ms.actual_date}</span>}
                    </div>
                  </div>
                  <span className={`scip-badge scip-badge--${
                    isCompleted ? "success" : isDelayed ? "danger" : "muted"
                  }`}>
                    {ms.status}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

      </div>
    </div>
  );
};

export default Progress;
