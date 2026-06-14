import os
import joblib
import pandas as pd
import numpy as np

ml_dir = os.path.dirname(os.path.abspath(__file__))
classifier_path = os.path.join(ml_dir, "delay_classifier.pkl")
regressor_path = os.path.join(ml_dir, "delay_regressor.pkl")

# Cache models
clf = None
reg = None

def load_models():
    global clf, reg
    if os.path.exists(classifier_path) and os.path.exists(regressor_path):
        try:
            clf = joblib.load(classifier_path)
            reg = joblib.load(regressor_path)
        except Exception as e:
            print(f"Error loading delay models: {e}")
    else:
        # If models don't exist, trigger training
        try:
            from app.ml.train import train_models
            train_models()
            clf = joblib.load(classifier_path)
            reg = joblib.load(regressor_path)
        except Exception as e:
            print(f"Error training/loading delay models: {e}")

def predict_delay_metrics(features: dict) -> dict:
    global clf, reg
    if clf is None or reg is None:
        load_models()
    
    # Fallback to manual heuristic if model loading fails
    if clf is None or reg is None:
        # Heuristic calculation
        attendance = features.get("labor_attendance_rate", 0.8)
        material = features.get("material_availability_score", 0.8)
        weather = features.get("weather_risk_score", 0.2)
        comp_vs_plan = features.get("current_completion_vs_plan", 0.0)
        downtime = features.get("equipment_downtime_hours", 5)
        violations = features.get("open_safety_violations", 0)
        overrun = features.get("budget_overrun_pct", 0.0)
        days_to_deadline = features.get("days_to_deadline", 100)

        prob = 0.3 + 0.3 * (1 - attendance) + 0.3 * (1 - material) + 0.2 * weather - 0.5 * comp_vs_plan + 0.01 * downtime + 0.05 * violations + 0.2 * overrun
        prob = np.clip(prob, 0.0, 0.95)
        days = int(prob * 30)
        
        return {
            "delay_probability": round(float(prob), 2),
            "predicted_delay_days": int(days),
            "top_risk_factors": [
                {"factor": "material_availability_score", "impact": "medium" if material > 0.6 else "high", "value": float(material)},
                {"factor": "labor_attendance_rate", "impact": "medium" if attendance > 0.75 else "high", "value": float(attendance)}
            ]
        }
    
    # Create DataFrame with matching feature names
    df = pd.DataFrame([features])
    
    try:
        prob = clf.predict_proba(df)[0][1]
        days = reg.predict(df)[0]
        
        # Determine risk factor impacts using simple feature differences or value heuristics
        # Feature importance is set, but we can rank based on normalized offset from ideal values
        risk_factors = []
        
        # Heuristically rank factors based on deviation from "good" values
        factors_mapping = [
            ("material_availability_score", features.get("material_availability_score", 1.0), 1.0, "lower_better_no", "Material Availability"),
            ("labor_attendance_rate", features.get("labor_attendance_rate", 1.0), 1.0, "lower_better_no", "Labor Attendance"),
            ("weather_risk_score", features.get("weather_risk_score", 0.0), 0.0, "lower_better_yes", "Weather Risk"),
            ("current_completion_vs_plan", features.get("current_completion_vs_plan", 0.0), 0.0, "higher_better", "Completion Schedule Delay"),
            ("equipment_downtime_hours", features.get("equipment_downtime_hours", 0.0), 0.0, "lower_better_yes", "Equipment Downtime"),
            ("open_safety_violations", features.get("open_safety_violations", 0.0), 0.0, "lower_better_yes", "Safety Violations"),
            ("budget_overrun_pct", features.get("budget_overrun_pct", 0.0), 0.0, "lower_better_yes", "Budget Overrun")
        ]
        
        for key, val, ideal, val_type, name in factors_mapping:
            impact = "low"
            if val_type == "lower_better_no" and val < 0.7:
                impact = "high"
            elif val_type == "lower_better_no" and val < 0.85:
                impact = "medium"
            elif val_type == "lower_better_yes" and val > (10 if key == "equipment_downtime_hours" else 2 if key == "open_safety_violations" else 0.25 if key == "weather_risk_score" else 0.15):
                impact = "high"
            elif val_type == "lower_better_yes" and val > (5 if key == "equipment_downtime_hours" else 1 if key == "open_safety_violations" else 0.12 if key == "weather_risk_score" else 0.05):
                impact = "medium"
            elif val_type == "higher_better" and val < -0.15:
                impact = "high"
            elif val_type == "higher_better" and val < -0.05:
                impact = "medium"
                
            risk_factors.append({
                "factor": key,
                "name": name,
                "impact": impact,
                "value": float(val)
            })
            
        # Sort factors by impact (high first, then medium, then low)
        impact_order = {"high": 0, "medium": 1, "low": 2}
        risk_factors.sort(key=lambda x: impact_order[x["impact"]])
        
        return {
            "delay_probability": round(float(prob), 2),
            "predicted_delay_days": int(round(days)),
            "top_risk_factors": risk_factors[:3] # return top 3 risk factors
        }
    except Exception as e:
        print(f"Error running inference on delay model: {e}")
        # Fallback
        return {
            "delay_probability": 0.5,
            "predicted_delay_days": 5,
            "top_risk_factors": [
                {"factor": "material_availability_score", "impact": "medium", "value": 0.7},
                {"factor": "labor_attendance_rate", "impact": "medium", "value": 0.8}
            ]
        }
