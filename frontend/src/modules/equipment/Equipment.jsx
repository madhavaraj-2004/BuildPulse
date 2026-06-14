import React, { useContext, useState, useEffect } from "react";
import { ProjectContext } from "../../context/ProjectContext";
import { AuthContext } from "../../context/AuthContext";
import apiClient from "../../api/client";
import "./Equipment.css";

const Equipment = () => {
  const { activeProject } = useContext(ProjectContext);
  const { user } = useContext(AuthContext);

  const [equipmentList, setEquipmentList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Daily log form state
  const [selectedEqId, setSelectedEqId] = useState("");
  const [hoursUsed, setHoursUsed] = useState(8);
  const [operator, setOperator] = useState("");
  const [notes, setNotes] = useState("");
  const [status, setStatus] = useState("operational");
  const [formMsg, setFormMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Add Equipment Form State
  const [showAddModal, setShowAddModal] = useState(false);
  const [eqId, setEqId] = useState("");
  const [eqName, setEqName] = useState("");
  const [eqType, setEqType] = useState("crane");
  const [eqHours, setEqHours] = useState(0);
  const [eqInterval, setEqInterval] = useState(100);
  const [eqLastService, setEqLastService] = useState(new Date().toISOString().split("T")[0]);
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState("");

  const fetchEquipment = async () => {
    if (!activeProject) {
      setLoading(false);
      setEquipmentList([]);
      return;
    }
    try {
      const response = await apiClient.get(`/equipment/${activeProject._id}`);
      setEquipmentList(response.data);
      if (response.data.length > 0) {
        setSelectedEqId(response.data[0]._id);
      } else {
        setSelectedEqId("");
      }
      setError(null);
    } catch (err) {
      console.error(err);
      setError("Failed to fetch machinery listings.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    fetchEquipment();
  }, [activeProject]);

  const handleLogSubmit = async (e) => {
    e.preventDefault();
    if (!selectedEqId) return;
    setSubmitting(true);
    setFormMsg("");

    try {
      await apiClient.post(`/equipment/${selectedEqId}/log`, {
        hours_used: parseFloat(hoursUsed),
        operator,
        notes,
        status
      });
      setFormMsg("Machine operation log recorded!");
      setHoursUsed(8);
      setOperator("");
      setNotes("");
      fetchEquipment();
    } catch (err) {
      console.error(err);
      setFormMsg("Error logging machine usage.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddEquipment = async (e) => {
    e.preventDefault();
    setAdding(true);
    setAddError("");

    try {
      const payload = {
        project_id: activeProject._id,
        equipment_id: eqId,
        name: eqName,
        type: eqType,
        engine_hours_total: parseFloat(eqHours),
        engine_hours_since_service: 0.0,
        service_interval_hours: parseFloat(eqInterval),
        last_service_date: eqLastService,
        status: "operational",
        daily_logs: [],
        maintenance_alerts: []
      };

      await apiClient.post(`/equipment/${activeProject._id}`, payload);
      await fetchEquipment();
      
      // Reset form
      setEqId("");
      setEqName("");
      setEqHours(0);
      setShowAddModal(false);
    } catch (err) {
      console.error(err);
      setAddError(err.response?.data?.detail || "Failed to register equipment.");
    } finally {
      setAdding(false);
    }
  };

  const handleServiceReset = async (id) => {
    if (user.role !== "admin" && user.role !== "project_manager") return;
    if (!window.confirm("Confirm machine service completed? This resets the hours-since-service meter to 0.0.")) return;
    
    try {
      await apiClient.post(`/equipment/${id}/service`);
      fetchEquipment();
    } catch (err) {
      console.error(err);
    }
  };

  if (!activeProject) {
    return (
      <div className="equipment-error" style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: "50vh" }}>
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
    return <div className="equipment-loading"><div className="spinner" /><span>Polling heavy machinery meters...</span></div>;
  }

  if (error) {
    return <div className="equipment-error">{error}</div>;
  }

  const getStatusBadge = (status) => {
    if (status === "operational") return "scip-badge--success";
    if (status === "in_repair") return "scip-badge--danger";
    return "scip-badge--warning";
  };

  return (
    <div className="equipment-view animate-fade-in">
      
      {/* Header operations row */}
      <div className="equipment-header-actions" style={{ display: "flex", gap: "20px", marginBottom: "20px" }}>
        {/* Logger Form */}
        {(user.role === "admin" || user.role === "project_manager" || user.role === "site_engineer") && (
          <div className="scip-card eq-logger-card" style={{ flex: 2 }}>
            <span className="section-header">Record Daily Machinery Usage Log</span>
            <form onSubmit={handleLogSubmit} className="eq-form">
              {formMsg && <div className="eq-msg-banner">{formMsg}</div>}
              
              <div className="eq-form-grid">
                <div className="scip-input-group">
                  <label className="scip-label">Select Machinery Unit</label>
                  <select
                    className="scip-select"
                    value={selectedEqId}
                    onChange={(e) => setSelectedEqId(e.target.value)}
                    disabled={equipmentList.length === 0}
                  >
                    {equipmentList.length === 0 ? (
                      <option value="">No machinery registered</option>
                    ) : (
                      equipmentList.map((e) => (
                        <option key={e._id} value={e._id}>
                          {e.name} ({e.status})
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div className="scip-input-group">
                  <label className="scip-label">Active Engine Hours</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0.1"
                    max="24"
                    required
                    className="scip-input"
                    value={hoursUsed}
                    onChange={(e) => setHoursUsed(e.target.value)}
                  />
                </div>

                <div className="scip-input-group">
                  <label className="scip-label">Operator Name</label>
                  <input
                    type="text"
                    required
                    className="scip-input"
                    value={operator}
                    onChange={(e) => setOperator(e.target.value)}
                    placeholder="e.g. Mohan Singh"
                  />
                </div>

                <div className="scip-input-group">
                  <label className="scip-label">Operating Status</label>
                  <select
                    className="scip-select"
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                  >
                    <option value="operational">Operational</option>
                    <option value="idle">Idle / Standby</option>
                    <option value="in_repair">In Repair / Broken</option>
                  </select>
                </div>
              </div>

              <div className="scip-input-group">
                <label className="scip-label">Operator Notes / Health Flags</label>
                <input
                  type="text"
                  className="scip-input"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Describe any oil leaks, valve sticking, or hydraulic issues..."
                />
              </div>

              <button type="submit" disabled={submitting || equipmentList.length === 0} className="scip-btn scip-btn--primary">
                {submitting ? "Saving log..." : "Commit Log Entry"}
              </button>
            </form>
          </div>
        )}

        {/* Add Equipment Button Card */}
        {(user.role === "admin" || user.role === "project_manager") && (
          <div className="scip-card eq-operations-card" style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center" }}>
            <span className="section-header">Fleet Control</span>
            <button onClick={() => setShowAddModal(true)} className="scip-btn scip-btn--primary" style={{ width: "100%", height: "45px" }}>
              + Register Machinery
            </button>
          </div>
        )}
      </div>

      {/* Machinery Grid Cards */}
      <span className="section-header">Active machinery fleet</span>
      {equipmentList.length === 0 ? (
        <div className="empty-widget-state" style={{ padding: "40px 20px" }}>
          <span>No machinery units registered for this project yet. Use the 'Register Machinery' button above to add one.</span>
        </div>
      ) : (
        <div className="equipment-grid">
          {equipmentList.map((eq) => {
            const serviceDue = eq.service_interval_hours - eq.engine_hours_since_service;
            const servicePercentage = (eq.engine_hours_since_service / eq.service_interval_hours) * 100;
            const isServiceOverdue = serviceDue <= 5;

            return (
              <div key={eq._id} className="scip-card equipment-card">
                <div className="eq-card-header">
                  <div>
                    <h3 className="eq-name">{eq.name}</h3>
                    <span className="eq-id">ID: {eq.equipment_id.toUpperCase()}</span>
                  </div>
                  <span className={`scip-badge ${getStatusBadge(eq.status)}`}>
                    {eq.status.replace("_", " ")}
                  </span>
                </div>

                <div className="eq-card-body">
                  <div className="eq-meters">
                    <div className="meter-col">
                      <span>Total Engine Hours</span>
                      <strong className="font-mono">{eq.engine_hours_total} hrs</strong>
                    </div>
                    <div className="meter-col">
                      <span>Hours Since Service</span>
                      <strong className="font-mono">{eq.engine_hours_since_service} / {eq.service_interval_hours} hrs</strong>
                    </div>
                  </div>

                  {/* Progress bar of service limit */}
                  <div className="service-progress-container">
                    <div className="service-progress-header">
                      <span>Service Countdown</span>
                      <span className={isServiceOverdue ? "text-danger" : "text-secondary"}>
                        {serviceDue > 0 ? `${serviceDue.toFixed(1)} hrs left` : "OVERDUE"}
                      </span>
                    </div>
                    <div className="service-progress-track">
                      <div 
                        className={`service-progress-fill ${isServiceOverdue ? "service-progress-fill--danger" : ""}`}
                        style={{ width: `${Math.min(100, servicePercentage)}%` }}
                      />
                    </div>
                  </div>

                  {/* Weekly logs visualization */}
                  <div className="eq-logs-history">
                    <span>Usage logs feed (Latest first)</span>
                    <div className="eq-logs-scroll-box">
                      {eq.daily_logs && eq.daily_logs.length > 0 ? (
                        [...eq.daily_logs].reverse().map((log, idx) => (
                          <div key={idx} className="eq-log-row">
                            <span className="eq-log-date">{log.date}</span>
                            <span className="eq-log-hours font-mono">{log.hours_used} hrs</span>
                            <span className="eq-log-operator">@{log.operator}</span>
                            {log.notes && <p className="eq-log-notes">Note: {log.notes}</p>}
                          </div>
                        ))
                      ) : (
                        <span className="eq-log-empty">No usage logs recorded.</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="eq-card-footer">
                  {eq.maintenance_alerts && eq.maintenance_alerts.length > 0 && (
                    <div className="eq-alerts-strip">
                      {eq.maintenance_alerts.map((al, idx) => (
                        <span key={idx} className="scip-badge scip-badge--danger eq-alert-badge">
                          {al.replace("_", " ")}
                        </span>
                      ))}
                    </div>
                  )}
                  {(user.role === "admin" || user.role === "project_manager") && (
                    <button 
                      onClick={() => handleServiceReset(eq._id)}
                      className="scip-btn scip-btn--secondary eq-service-btn"
                    >
                      Reset Service Meter
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Equipment Modal */}
      {showAddModal && (
        <div className="scip-modal-overlay">
          <div className="scip-modal-content">
            <div className="scip-modal-header">
              <span className="scip-modal-title">Register Fleet Machinery</span>
              <button className="scip-modal-close-btn" onClick={() => setShowAddModal(false)}>
                &times;
              </button>
            </div>
            
            <form onSubmit={handleAddEquipment}>
              {addError && <div className="scip-badge scip-badge--danger" style={{ width: "100%", marginBottom: "15px", textTransform: "none" }}>{addError}</div>}
              
              <div className="scip-input-group">
                <label className="scip-label">Machinery ID / Asset Code</label>
                <input
                  type="text"
                  required
                  className="scip-input"
                  value={eqId}
                  onChange={(e) => setEqId(e.target.value)}
                  placeholder="e.g. crane-01, excavator-05"
                />
              </div>

              <div className="scip-input-group">
                <label className="scip-label">Machinery Name</label>
                <input
                  type="text"
                  required
                  className="scip-input"
                  value={eqName}
                  onChange={(e) => setEqName(e.target.value)}
                  placeholder="e.g. Tower Crane TC-01"
                />
              </div>

              <div className="scip-input-group">
                <label className="scip-label">Machinery Type</label>
                <select
                  className="scip-select"
                  value={eqType}
                  onChange={(e) => setEqType(e.target.value)}
                >
                  <option value="crane">Crane</option>
                  <option value="excavator">Excavator</option>
                  <option value="mixer">Concrete Mixer</option>
                  <option value="dumper">Dumper / Truck</option>
                  <option value="loader">Loader</option>
                  <option value="other">Other</option>
                </select>
              </div>

              <div className="scip-input-group">
                <label className="scip-label">Current Total Engine Hours</label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  required
                  className="scip-input"
                  value={eqHours}
                  onChange={(e) => setEqHours(e.target.value)}
                />
              </div>

              <div className="scip-input-group">
                <label className="scip-label">Service Interval (Engine Hours)</label>
                <input
                  type="number"
                  min="10"
                  required
                  className="scip-input"
                  value={eqInterval}
                  onChange={(e) => setEqInterval(e.target.value)}
                />
              </div>

              <div className="scip-input-group">
                <label className="scip-label">Last Service Date</label>
                <input
                  type="date"
                  required
                  className="scip-input"
                  value={eqLastService}
                  onChange={(e) => setEqLastService(e.target.value)}
                />
              </div>

              <div className="scip-modal-footer">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="scip-btn scip-btn--secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={adding}
                  className="scip-btn scip-btn--primary"
                >
                  {adding ? "Registering..." : "Register Machine"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Equipment;
