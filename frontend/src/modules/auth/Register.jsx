import React, { useState, useContext } from "react";
import { useNavigate, Link } from "react-router-dom";
import { AuthContext } from "../../context/AuthContext";
import "./Auth.css";

const Register = () => {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState("site_engineer");
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [loading, setLoading] = useState(false);
  const { register } = useContext(AuthContext);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");
    setLoading(true);

    const res = await register(username, password, fullName, role);
    setLoading(false);

    if (res.success) {
      setSuccessMsg("Account created successfully! Redirecting to login...");
      setTimeout(() => {
        navigate("/login");
      }, 1500);
    } else {
      setErrorMsg(res.error);
    }
  };

  return (
    <div className="scip-auth-container">
      <div className="scip-auth-card animate-slide-up">
        <div className="scip-auth-header">
          <svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="var(--color-accent)" strokeWidth="2.5">
            <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
          </svg>
          <h2>Create Site Account</h2>
          <p>Register to start log entries and tracking metrics</p>
        </div>

        {errorMsg && <div className="scip-auth-error">{errorMsg}</div>}
        {successMsg && <div className="scip-auth-success">{successMsg}</div>}

        <form onSubmit={handleSubmit} className="scip-auth-form">
          <div className="scip-input-group">
            <label className="scip-label">Full Name</label>
            <input
              type="text"
              required
              className="scip-input"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Rajesh Kumar"
            />
          </div>

          <div className="scip-input-group">
            <label className="scip-label">Username</label>
            <input
              type="text"
              required
              className="scip-input"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g. rajesh_k"
            />
          </div>

          <div className="scip-input-group">
            <label className="scip-label">Password</label>
            <input
              type="password"
              required
              className="scip-input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Min 6 characters"
            />
          </div>

          <div className="scip-input-group">
            <label className="scip-label">Role Duty</label>
            <select
              className="scip-select"
              value={role}
              onChange={(e) => setRole(e.target.value)}
            >
              <option value="admin">Admin (Executive / CEO)</option>
              <option value="project_manager">Project Manager (PM)</option>
              <option value="site_engineer">Site Engineer</option>
              <option value="storekeeper">Storekeeper</option>
              <option value="safety_officer">Safety Officer</option>
            </select>
          </div>

          <button type="submit" disabled={loading} className="scip-btn scip-btn--primary auth-btn">
            {loading ? "Registering..." : "Create Account"}
          </button>
        </form>

        <div className="scip-auth-footer">
          <span>Already registered? </span>
          <Link to="/login">Sign In instead</Link>
        </div>
      </div>
    </div>
  );
};

export default Register;
