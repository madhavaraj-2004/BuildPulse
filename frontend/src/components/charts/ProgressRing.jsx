import React from "react";
import "./ProgressRing.css";

const ProgressRing = ({ percentage = 0, status = "active", delayProbability = 0 }) => {
  const radius = 70;
  const strokeWidth = 14;
  const circumference = 2 * Math.PI * radius;
  const progressOffset = circumference - (percentage / 100) * circumference;

  // Compute ring color based on status and delay probability
  let ringColor = "var(--color-success)";
  let statusText = "ON TRACK";
  
  if (status === "delayed" || delayProbability > 0.6) {
    ringColor = "var(--color-danger)";
    statusText = "HIGH RISK";
  } else if (delayProbability > 0.35) {
    ringColor = "var(--color-warning)";
    statusText = "DELAY RISK";
  }

  return (
    <div className="progress-ring-container">
      <svg className="progress-ring-svg" width="180" height="180">
        <defs>
          <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="6" result="blur" />
            <feComposite in="SourceGraphic" in2="blur" operator="over" />
          </filter>
        </defs>
        
        {/* Track circle */}
        <circle
          className="progress-ring-track"
          cx="90"
          cy="90"
          r={radius}
          strokeWidth={strokeWidth}
        />
        
        {/* Fill circle */}
        <circle
          className="progress-ring-fill"
          cx="90"
          cy="90"
          r={radius}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={progressOffset}
          stroke={ringColor}
          filter="url(#glow)"
        />
      </svg>
      
      {/* Centered Stats */}
      <div className="progress-ring-content">
        <span className="progress-ring-value">{percentage}%</span>
        <span className="progress-ring-status" style={{ color: ringColor }}>
          {statusText}
        </span>
      </div>
    </div>
  );
};

export default ProgressRing;
