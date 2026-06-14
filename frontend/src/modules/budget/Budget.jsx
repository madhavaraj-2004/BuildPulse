import React, { useContext, useState, useEffect } from "react";
import { ProjectContext } from "../../context/ProjectContext";
import { AuthContext } from "../../context/AuthContext";
import apiClient from "../../api/client";
import { BarChart, Bar, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer, LineChart, Line, CartesianGrid } from "recharts";
import "./Budget.css";

const Budget = () => {
  const { activeProject } = useContext(ProjectContext);
  const { user } = useContext(AuthContext);

  const [budget, setBudget] = useState(null);
  const [forecast, setForecast] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Cost logger form state
  const [category, setCategory] = useState("Materials");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [invoiceNo, setInvoiceNo] = useState("");
  const [formMsg, setFormMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Budget Edit Form State
  const [showEditModal, setShowEditModal] = useState(false);
  const [editPlannedBudget, setEditPlannedBudget] = useState(0);
  const [editLaborPlanned, setEditLaborPlanned] = useState(0);
  const [editMaterialsPlanned, setEditMaterialsPlanned] = useState(0);
  const [editEquipmentPlanned, setEditEquipmentPlanned] = useState(0);
  const [editSafetyPlanned, setEditSafetyPlanned] = useState(0);
  const [updatingBudget, setUpdatingBudget] = useState(false);
  const [updateError, setUpdateError] = useState("");

  const fetchBudgetData = async () => {
    if (!activeProject) {
      setLoading(false);
      setBudget(null);
      setForecast(null);
      return;
    }
    try {
      const [resBudget, resForecast] = await Promise.all([
        apiClient.get(`/budget/${activeProject._id}`),
        apiClient.get(`/budget/${activeProject._id}/forecast`)
      ]);
      setBudget(resBudget.data);
      setForecast(resForecast.data);
      setError(null);
    } catch (err) {
      console.error(err);
      setError("Failed to fetch budget metrics.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    fetchBudgetData();
  }, [activeProject]);

  const handleCostSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setFormMsg("");

    try {
      await apiClient.post(`/budget/${activeProject._id}/entry`, {
        category,
        description,
        amount: parseFloat(amount),
        invoice_no: invoiceNo
      });
      setFormMsg("Invoice item logged!");
      setDescription("");
      setAmount("");
      setInvoiceNo("");
      fetchBudgetData();
    } catch (err) {
      console.error(err);
      setFormMsg("Failed to record invoice item.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenEditModal = () => {
    if (budget) {
      setEditPlannedBudget(budget.planned_budget);
      const laborCat = budget.categories.find(c => c.name.toLowerCase() === "labor");
      const materialsCat = budget.categories.find(c => c.name.toLowerCase() === "materials");
      const equipmentCat = budget.categories.find(c => c.name.toLowerCase() === "equipment");
      const safetyCat = budget.categories.find(c => c.name.toLowerCase() === "permits & safety");
      
      setEditLaborPlanned(laborCat ? laborCat.planned : 0);
      setEditMaterialsPlanned(materialsCat ? materialsCat.planned : 0);
      setEditEquipmentPlanned(equipmentCat ? equipmentCat.planned : 0);
      setEditSafetyPlanned(safetyCat ? safetyCat.planned : 0);
    }
    setUpdateError("");
    setShowEditModal(true);
  };

  const handleUpdateBudget = async (e) => {
    e.preventDefault();
    setUpdatingBudget(true);
    setUpdateError("");

    try {
      const payload = {
        planned_budget: parseFloat(editPlannedBudget),
        categories: [
          { name: "Labor", planned: parseFloat(editLaborPlanned) },
          { name: "Materials", planned: parseFloat(editMaterialsPlanned) },
          { name: "Equipment", planned: parseFloat(editEquipmentPlanned) },
          { name: "Permits & Safety", planned: parseFloat(editSafetyPlanned) }
        ]
      };

      await apiClient.put(`/budget/${activeProject._id}`, payload);
      await fetchBudgetData();
      setShowEditModal(false);
    } catch (err) {
      console.error(err);
      setUpdateError(err.response?.data?.detail || "Failed to update budget plan.");
    } finally {
      setUpdatingBudget(false);
    }
  };

  if (!activeProject) {
    return (
      <div className="budget-error" style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: "50vh" }}>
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
    return <div className="budget-loading"><div className="spinner" /><span>Computing spend rates & ML models...</span></div>;
  }

  if (error || !budget || !forecast) {
    return <div className="budget-error">{error || "Select a project workspace."}</div>;
  }

  // Format currency
  const formatCurrency = (val) => {
    return `₹${val.toLocaleString()}`;
  };

  // Convert categories for chart
  const barChartData = budget.categories.map((c) => ({
    name: c.name,
    Planned: c.planned,
    Actual: c.actual_to_date,
    Committed: c.committed,
  }));

  // Generate cumulative spend line chart data (Velocity Burn Rate)
  const lineChartData = [];
  let cumulativeActual = 0;
  let cumulativePlanned = 0;
  
  // Distribute planned budget over 10 check points
  const pointsCount = 10;
  const plannedPerPoint = budget.planned_budget / pointsCount;
  
  // Check if cost entries exist, order them by date ascending
  const sortedEntries = budget.cost_entries ? [...budget.cost_entries].sort((a, b) => new Date(a.date) - new Date(b.date)) : [];
  
  // Aggregate actuals over dates
  const dates = Array.from(new Set(sortedEntries.map(e => e.date)));
  
  for (let i = 0; i < Math.max(dates.length, 6); i++) {
    const dStr = dates[i] || `Phase Checkpoint ${i+1}`;
    // Sum entries on this date
    const actualOnDate = sortedEntries.filter(e => e.date === dates[i]).reduce((sum, e) => sum + e.amount, 0);
    cumulativeActual += actualOnDate;
    
    // Distribute cumulative planned
    cumulativePlanned += plannedPerPoint;
    
    lineChartData.push({
      date: dStr,
      "Cumulative Actual": cumulativeActual > 0 ? cumulativeActual : null,
      "Planned Trajectory": Math.min(budget.planned_budget, cumulativePlanned),
      // Project the burn rate forward
      "ML Projected Cost": i >= dates.length - 2 ? cumulativeActual * forecast.scope_change_factor : null
    });
  }

  // If actual spend is more than 90% of planned
  const overallActual = budget.categories.reduce((sum, c) => sum + c.actual_to_date, 0);
  const overrunRatio = overallActual / budget.planned_budget;
  const isOverrunWarning = overrunRatio > 0.9;

  return (
    <div className="budget-view animate-fade-in">
      
      {/* Forecast & Alerts Banner */}
      <div className={`budget-alert-banner ${isOverrunWarning ? "budget-banner--danger" : forecast.is_overrun_risk ? "budget-banner--warning" : "budget-banner--success"}`}>
        <div className="banner-details">
          <h3>ML Cost completion forecast</h3>
          <p>Linear Regression with scope change index ({forecast.scope_change_factor}x) predicts total project completion cost at:</p>
          <strong className="forecast-price">{formatCurrency(forecast.final_project_cost_predicted)}</strong>
        </div>
        <div className="banner-stats">
          <div className="banner-stat-box">
            <span>Forecast Overrun</span>
            <strong className={forecast.is_overrun_risk ? "text-danger" : "text-success"}>
              {forecast.expected_overrun_pct > 0 ? `+${(forecast.expected_overrun_pct * 100).toFixed(1)}%` : "0.0%"}
            </strong>
          </div>
          <div className="banner-stat-box">
            <span>Burn-rate Forecast</span>
            <strong className="text-secondary">{formatCurrency(forecast.burn_rate_cost_forecast)}</strong>
          </div>
        </div>
      </div>

      <div className="budget-layout-grid">
        
        {/* Left main charts & records */}
        <div className="budget-left-column">
          
          {/* Stacked bar Category comparison */}
          <div className="scip-card chart-card-wrapper">
            <span className="section-header">Category Cost Analysis (Planned vs Actual vs Committed)</span>
            <div style={{ width: "100%", height: 260 }}>
              <ResponsiveContainer>
                <BarChart data={barChartData} margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
                  <XAxis dataKey="name" tick={{ fill: "#8B949E", fontSize: 11 }} />
                  <YAxis tick={{ fill: "#8B949E", fontSize: 10 }} tickFormatter={(v) => `${(v/100000).toFixed(0)}L`} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: "#161B22", borderColor: "#30363D", borderRadius: "8px" }}
                    labelStyle={{ color: "#E6EDF3" }}
                  />
                  <Legend tick={{ fill: "#8B949E", fontSize: 10 }} />
                  <Bar dataKey="Planned" fill="var(--color-border)" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Actual" fill="var(--color-info)" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Committed" fill="var(--color-warning)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Burn rate Velocity line chart */}
          <div className="scip-card chart-card-wrapper">
            <span className="section-header">Velocity burn rate (Cumulative Spend Over Time)</span>
            <div style={{ width: "100%", height: 240 }}>
              <ResponsiveContainer>
                <LineChart data={lineChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                  <XAxis dataKey="date" tick={{ fill: "#8B949E", fontSize: 10 }} />
                  <YAxis tick={{ fill: "#8B949E", fontSize: 10 }} tickFormatter={(v) => `${(v/1000000).toFixed(1)}M`} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: "#161B22", borderColor: "#30363D", borderRadius: "8px" }}
                    labelStyle={{ color: "#E6EDF3" }}
                  />
                  <Legend />
                  <Line type="monotone" dataKey="Planned-Trajectory" data={lineChartData.map(d=>({...d,"Planned-Trajectory":d["Planned Trajectory"]}))} stroke="var(--color-border)" strokeWidth={2} strokeDasharray="5 5" name="Planned Trajectory" dot={false} />
                  <Line type="monotone" dataKey="Cumulative Actual" stroke="var(--color-info)" strokeWidth={3} dot={{ r: 4 }} name="Cumulative Actual" />
                  <Line type="monotone" dataKey="ML Projected Cost" stroke="var(--color-danger)" strokeWidth={2.5} name="ML Projected burn" dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Cost Entries Feed */}
          <div className="scip-card cost-entries-card">
            <span className="section-header">Recorded Cost Entries Ledger</span>
            <div className="entries-table-wrapper">
              <table className="budget-table">
                <thead>
                  <tr>
                    <th>Invoice No</th>
                    <th>Date</th>
                    <th>Category</th>
                    <th>Description</th>
                    <th>Approved By</th>
                    <th>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedEntries.length > 0 ? (
                    sortedEntries.reverse().map((entry, idx) => (
                      <tr key={idx}>
                        <td className="font-mono">{entry.invoice_no}</td>
                        <td className="font-mono">{entry.date}</td>
                        <td><span className="category-badge">{entry.category}</span></td>
                        <td>{entry.description}</td>
                        <td>@{entry.approved_by}</td>
                        <td className="font-mono text-primary">{formatCurrency(entry.amount)}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="6" style={{ textAlign: "center", color: "var(--color-text-muted)" }}>
                        No ledger entries found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

        </div>

        {/* Right column: forms */}
        <div className="budget-right-column" style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          {(user.role === "admin" || user.role === "project_manager") && (
            <div className="scip-card cost-form-card">
              <span className="section-header">Record Cost Invoice Entry</span>
              <form onSubmit={handleCostSubmit} className="cost-form">
                {formMsg && <div className="tx-msg-banner">{formMsg}</div>}
                
                <div className="scip-input-group">
                  <label className="scip-label">Budget Category</label>
                  <select
                    className="scip-select"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                  >
                    <option value="Labor">Labor / Contractor</option>
                    <option value="Materials">Materials / Supplier</option>
                    <option value="Equipment">Equipment / Hire</option>
                    <option value="Permits & Safety">Permits & Safety compliance</option>
                  </select>
                </div>

                <div className="scip-input-group">
                  <label className="scip-label">Invoice No</label>
                  <input
                    type="text"
                    required
                    className="scip-input"
                    value={invoiceNo}
                    onChange={(e) => setInvoiceNo(e.target.value)}
                    placeholder="e.g. INV-2026-904"
                  />
                </div>

                <div className="scip-input-group">
                  <label className="scip-label">Line Item Amount (INR)</label>
                  <input
                    type="number"
                    min="1"
                    required
                    className="scip-input"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="e.g. 150000"
                  />
                </div>

                <div className="scip-input-group">
                  <label className="scip-label">Invoice Line Item Description</label>
                  <textarea
                    required
                    rows="3"
                    className="scip-textarea"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Provide details about supplier delivery, contractor payroll, or municipal clearance details..."
                  />
                </div>

                <button type="submit" disabled={submitting} className="scip-btn scip-btn--primary">
                  {submitting ? "Saving invoice line..." : "Publish Cost Record"}
                </button>
              </form>
            </div>
          )}

          {/* Edit Budget Controls Card */}
          {(user.role === "admin" || user.role === "project_manager") && (
            <div className="scip-card edit-budget-card" style={{ display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center" }}>
              <span className="section-header">Budget Planning</span>
              <p style={{ fontSize: "0.85rem", color: "var(--color-text-secondary)", marginBottom: "15px", textAlign: "center" }}>
                Modify the total planned budget and individual category allocations for this project.
              </p>
              <button onClick={handleOpenEditModal} className="scip-btn scip-btn--primary" style={{ width: "100%" }}>
                Edit Budget Plan
              </button>
            </div>
          )}
        </div>

      </div>

      {/* Edit Budget Modal */}
      {showEditModal && (
        <div className="scip-modal-overlay">
          <div className="scip-modal-content">
            <div className="scip-modal-header">
              <span className="scip-modal-title">Edit Budget Allocations</span>
              <button className="scip-modal-close-btn" onClick={() => setShowEditModal(false)}>
                &times;
              </button>
            </div>
            
            <form onSubmit={handleUpdateBudget}>
              {updateError && <div className="scip-badge scip-badge--danger" style={{ width: "100%", marginBottom: "15px", textTransform: "none" }}>{updateError}</div>}
              
              <div className="scip-input-group">
                <label className="scip-label">Total Planned Budget (INR)</label>
                <input
                  type="number"
                  min="0"
                  required
                  className="scip-input"
                  value={editPlannedBudget}
                  onChange={(e) => setEditPlannedBudget(e.target.value)}
                />
              </div>

              <div className="scip-input-group" style={{ borderTop: "1px solid var(--color-border)", paddingTop: "15px", marginTop: "15px" }}>
                <span className="scip-label" style={{ fontSize: "0.8rem", fontWeight: "bold" }}>Category Specific Planned Limits</span>
              </div>

              <div className="scip-input-group">
                <label className="scip-label">Labor / Contractor (INR)</label>
                <input
                  type="number"
                  min="0"
                  required
                  className="scip-input"
                  value={editLaborPlanned}
                  onChange={(e) => setEditLaborPlanned(e.target.value)}
                />
              </div>

              <div className="scip-input-group">
                <label className="scip-label">Materials / Supplier (INR)</label>
                <input
                  type="number"
                  min="0"
                  required
                  className="scip-input"
                  value={editMaterialsPlanned}
                  onChange={(e) => setEditMaterialsPlanned(e.target.value)}
                />
              </div>

              <div className="scip-input-group">
                <label className="scip-label">Equipment / Hire (INR)</label>
                <input
                  type="number"
                  min="0"
                  required
                  className="scip-input"
                  value={editEquipmentPlanned}
                  onChange={(e) => setEditEquipmentPlanned(e.target.value)}
                />
              </div>

              <div className="scip-input-group">
                <label className="scip-label">Permits & Safety compliance (INR)</label>
                <input
                  type="number"
                  min="0"
                  required
                  className="scip-input"
                  value={editSafetyPlanned}
                  onChange={(e) => setEditSafetyPlanned(e.target.value)}
                />
              </div>

              <div className="scip-modal-footer">
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="scip-btn scip-btn--secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updatingBudget}
                  className="scip-btn scip-btn--primary"
                >
                  {updatingBudget ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Budget;
