import React, { useContext, useState, useEffect } from "react";
import { ProjectContext } from "../../context/ProjectContext";
import { AuthContext } from "../../context/AuthContext";
import apiClient from "../../api/client";
import { LineChart, Line, ResponsiveContainer } from "recharts";
import "./Materials.css";

const Materials = () => {
  const { activeProject } = useContext(ProjectContext);
  const { user } = useContext(AuthContext);

  const [materials, setMaterials] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Form State for Transactions
  const [selectedMatId, setSelectedMatId] = useState("");
  const [txType, setTxType] = useState("consumed");
  const [txQty, setTxQty] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [formMsg, setFormMsg] = useState("");

  // Form State for Adding Material Type
  const [showAddModal, setShowAddModal] = useState(false);
  const [matName, setMatName] = useState("");
  const [matUnit, setMatUnit] = useState("bags");
  const [matStock, setMatStock] = useState(0);
  const [matThreshold, setMatThreshold] = useState(0);
  const [matDailyAvg, setMatDailyAvg] = useState(0);
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState("");

  const fetchMaterials = async () => {
    if (!activeProject) {
      setLoading(false);
      setMaterials([]);
      return;
    }
    try {
      const response = await apiClient.get(`/materials/${activeProject._id}`);
      setMaterials(response.data);
      if (response.data.length > 0) {
        setSelectedMatId(response.data[0]._id);
      } else {
        setSelectedMatId("");
      }
      setError(null);
    } catch (err) {
      console.error(err);
      setError("Failed to fetch material list.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    fetchMaterials();
  }, [activeProject]);

  const handleTxSubmit = async (e) => {
    e.preventDefault();
    if (!selectedMatId) return;
    setSubmitting(true);
    setFormMsg("");

    try {
      await apiClient.post(`/materials/${selectedMatId}/transaction`, {
        type: txType,
        qty: parseFloat(txQty)
      });
      setFormMsg("Transaction logged successfully!");
      setTxQty(1);
      fetchMaterials();
    } catch (err) {
      console.error(err);
      setFormMsg("Error submitting transaction.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddMaterial = async (e) => {
    e.preventDefault();
    setAdding(true);
    setAddError("");

    try {
      const payload = {
        project_id: activeProject._id,
        name: matName,
        unit: matUnit,
        current_stock: parseFloat(matStock),
        minimum_threshold: parseFloat(matThreshold),
        daily_consumption_avg: parseFloat(matDailyAvg),
        transactions: [],
        anomaly_flags: []
      };

      await apiClient.post(`/materials/${activeProject._id}`, payload);
      await fetchMaterials();
      
      // Reset form
      setMatName("");
      setMatStock(0);
      setMatThreshold(0);
      setMatDailyAvg(0);
      setShowAddModal(false);
    } catch (err) {
      console.error(err);
      setAddError(err.response?.data?.detail || "Failed to add material type.");
    } finally {
      setAdding(false);
    }
  };

  if (!activeProject) {
    return (
      <div className="materials-error" style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: "50vh" }}>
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
    return <div className="materials-loading"><div className="spinner" /><span>Checking warehouse register...</span></div>;
  }

  if (error) {
    return <div className="materials-error">{error}</div>;
  }

  const getStockColorClass = (current, threshold) => {
    if (current <= threshold * 0.5) return "material-card--danger";
    if (current < threshold) return "material-card--warning";
    return "material-card--success";
  };

  return (
    <div className="materials-view animate-fade-in">
      
      <div className="materials-header-actions" style={{ display: "flex", gap: "20px", marginBottom: "20px" }}>
        {/* Transaction Logger (storekeeper, admin role guard) */}
        {(user.role === "admin" || user.role === "storekeeper") && (
          <div className="scip-card tx-logger-card" style={{ flex: 2 }}>
            <span className="section-header">Record Storehouse Transaction</span>
            <form onSubmit={handleTxSubmit} className="tx-form">
              {formMsg && <div className="tx-msg-banner">{formMsg}</div>}
              
              <div className="tx-form-row">
                <div className="scip-input-group flex-1">
                  <label className="scip-label">Material Name</label>
                  <select
                    className="scip-select"
                    value={selectedMatId}
                    onChange={(e) => setSelectedMatId(e.target.value)}
                    disabled={materials.length === 0}
                  >
                    {materials.length === 0 ? (
                      <option value="">No materials available</option>
                    ) : (
                      materials.map((m) => (
                        <option key={m._id} value={m._id}>
                          {m.name} ({m.unit})
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div className="scip-input-group width-120">
                  <label className="scip-label">Transaction Type</label>
                  <select
                    className="scip-select"
                    value={txType}
                    onChange={(e) => setTxType(e.target.value)}
                  >
                    <option value="consumed">Consumed</option>
                    <option value="received">Received</option>
                  </select>
                </div>

                <div className="scip-input-group width-100">
                  <label className="scip-label">Quantity</label>
                  <input
                    type="number"
                    min="0.1"
                    step="any"
                    required
                    className="scip-input"
                    value={txQty}
                    onChange={(e) => setTxQty(e.target.value)}
                  />
                </div>

                <button type="submit" disabled={submitting || materials.length === 0} className="scip-btn scip-btn--primary tx-btn">
                  {submitting ? "Logging..." : "Execute"}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Add Material Type Button Card (storekeeper, admin role guard) */}
        {(user.role === "admin" || user.role === "storekeeper") && (
          <div className="scip-card mat-operations-card" style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center" }}>
            <span className="section-header">Warehouse Control</span>
            <button onClick={() => setShowAddModal(true)} className="scip-btn scip-btn--primary" style={{ width: "100%", height: "45px" }}>
              + Add Material Type
            </button>
          </div>
        )}
      </div>

      {/* Material Stock cards grid */}
      <span className="section-header">Inventory registers & stockouts</span>
      {materials.length === 0 ? (
        <div className="empty-widget-state" style={{ padding: "40px 20px" }}>
          <span>No materials registered for this project yet. Use the 'Add Material Type' button above to register one.</span>
        </div>
      ) : (
        <div className="materials-grid">
          {materials.map((mat) => {
            const isDanger = mat.current_stock <= mat.minimum_threshold * 0.5;
            const isWarning = mat.current_stock < mat.minimum_threshold;
            const cardClass = getStockColorClass(mat.current_stock, mat.minimum_threshold);

            // Build 7 days sparkline data
            const sparkData = [];
            const txs = mat.transactions.filter(t => t.type === "consumed");
            
            for (let d = 7; d >= 0; d--) {
              const dateStr = new Date(Date.now() - d * 24 * 60 * 60 * 1000).toISOString().split("T")[0];
              const foundTx = txs.find(t => t.date === dateStr);
              sparkData.push({
                val: foundTx ? foundTx.qty : mat.daily_consumption_avg
              });
            }

            return (
              <div key={mat._id} className={`scip-card material-card ${cardClass}`}>
                <div className="material-card-header">
                  <div>
                    <h3 className="material-name">{mat.name}</h3>
                    <span className="material-unit">Unit: {mat.unit}</span>
                  </div>
                  {mat.anomaly_flags && mat.anomaly_flags.length > 0 && (
                    <div className="anomaly-badge-holder">
                      {mat.anomaly_flags.map((flag, idx) => (
                        <span key={idx} className="scip-badge scip-badge--danger anomaly-badge" title={`Anomaly detected: ${flag}`}>
                          {flag.replace("_", " ")}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="material-card-body">
                  <div className="material-stock-display">
                    <span className="stock-label">Current Stock</span>
                    <span className="stock-value">{mat.current_stock.toLocaleString()}</span>
                    <span className="stock-threshold">Min Limit: {mat.minimum_threshold}</span>
                  </div>

                  {/* Sparkline trend */}
                  <div className="material-sparkline-wrapper">
                    <span className="spark-caption">7-Day Usage Sparkline</span>
                    <div style={{ width: "100%", height: 35 }}>
                      <ResponsiveContainer>
                        <LineChart data={sparkData}>
                          <Line type="monotone" dataKey="val" stroke="var(--color-accent)" strokeWidth={2} dot={false} />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>

                <div className="material-card-footer">
                  <div className="footer-metric">
                    <span>Daily Avg Cons:</span>
                    <strong>{mat.daily_consumption_avg} {mat.unit}</strong>
                  </div>
                  <div className="footer-stockout">
                    <span>Stockout Forecast:</span>
                    <strong className={isDanger ? "text-danger" : isWarning ? "text-warning" : "text-success"}>
                      {mat.forecasted_stockout_date ? mat.forecasted_stockout_date : "Never"}
                    </strong>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Material Type Modal */}
      {showAddModal && (
        <div className="scip-modal-overlay">
          <div className="scip-modal-content">
            <div className="scip-modal-header">
              <span className="scip-modal-title">Register Material Type</span>
              <button className="scip-modal-close-btn" onClick={() => setShowAddModal(false)}>
                &times;
              </button>
            </div>
            
            <form onSubmit={handleAddMaterial}>
              {addError && <div className="scip-badge scip-badge--danger" style={{ width: "100%", marginBottom: "15px", textTransform: "none" }}>{addError}</div>}
              
              <div className="scip-input-group">
                <label className="scip-label">Material Name</label>
                <input
                  type="text"
                  required
                  className="scip-input"
                  value={matName}
                  onChange={(e) => setMatName(e.target.value)}
                  placeholder="e.g. Cement OPC 53, Steel Rebars 10mm"
                />
              </div>

              <div className="scip-input-group">
                <label className="scip-label">Unit of Measure</label>
                <select
                  className="scip-select"
                  value={matUnit}
                  onChange={(e) => setMatUnit(e.target.value)}
                >
                  <option value="bags">Bags (bags)</option>
                  <option value="metric_tons">Metric Tons (metric_tons)</option>
                  <option value="cu_m">Cubic Meters (cu_m)</option>
                  <option value="pieces">Pieces (pieces)</option>
                  <option value="brass">Brass (brass)</option>
                  <option value="other">Other</option>
                </select>
              </div>

              <div className="scip-input-group">
                <label className="scip-label">Initial Stock Quantity</label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  required
                  className="scip-input"
                  value={matStock}
                  onChange={(e) => setMatStock(e.target.value)}
                />
              </div>

              <div className="scip-input-group">
                <label className="scip-label">Minimum Threshold (Alert Limit)</label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  required
                  className="scip-input"
                  value={matThreshold}
                  onChange={(e) => setMatThreshold(e.target.value)}
                />
              </div>

              <div className="scip-input-group">
                <label className="scip-label">Daily Average Consumption</label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  required
                  className="scip-input"
                  value={matDailyAvg}
                  onChange={(e) => setMatDailyAvg(e.target.value)}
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
                  {adding ? "Adding..." : "Add Material"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Materials;
