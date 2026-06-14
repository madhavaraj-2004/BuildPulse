import React, { useState, useContext } from "react";
import { useNavigate, Link } from "react-router-dom";
import { AuthContext } from "../../context/AuthContext";
import "./Auth.css";

const Login = () => {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [loading, setLoading] = useState(false);
  const { login } = useContext(AuthContext);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    setLoading(true);
    
    const res = await login(username, password);
    setLoading(false);
    
    if (res.success) {
      navigate("/");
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
          <h2>Smart Construction Platform</h2>
          <p>Sign in to access your digital twin and AI advisor</p>
        </div>

        {errorMsg && <div className="scip-auth-error">{errorMsg}</div>}

        <form onSubmit={handleSubmit} className="scip-auth-form">
          <div className="scip-input-group">
            <label className="scip-label">Username</label>
            <input
              type="text"
              required
              className="scip-input"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g. admin"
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
              placeholder="••••••••"
            />
          </div>

          <button type="submit" disabled={loading} className="scip-btn scip-btn--primary auth-btn">
            {loading ? "Verifying..." : "Sign In"}
          </button>
        </form>

        <div className="scip-auth-footer">
          <span>New engineer? </span>
          <Link to="/register">Create site account</Link>
        </div>
      </div>
    </div>
  );
};

export default Login;
