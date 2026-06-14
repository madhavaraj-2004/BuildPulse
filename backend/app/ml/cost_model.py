import os
import joblib
import pandas as pd
import numpy as np

ml_dir = os.path.dirname(os.path.abspath(__file__))
cost_model_path = os.path.join(ml_dir, "cost_model.pkl")

model = None

def load_model():
    global model
    if os.path.exists(cost_model_path):
        try:
            model = joblib.load(cost_model_path)
        except Exception as e:
            print(f"Error loading cost model: {e}")
    else:
        try:
            from app.ml.train import train_models
            train_models()
            model = joblib.load(cost_model_path)
        except Exception as e:
            print(f"Error training/loading cost model: {e}")

def predict_cost_forecast(features: dict) -> dict:
    global model
    if model is None:
        load_model()
        
    planned_budget = features.get("planned_budget", 10_000_000)
    elapsed_ratio = features.get("elapsed_ratio", 0.5)
    current_spend_ratio = features.get("current_spend_ratio", 0.5)
    scope_change_factor = features.get("scope_change_factor", 1.0)
    
    if model is None:
        # Fallback heuristic
        predicted_cost = planned_budget * (current_spend_ratio / max(0.01, elapsed_ratio) * 0.95 + 0.15 * scope_change_factor)
        predicted_cost = max(planned_budget * 0.8, min(planned_budget * 2.0, predicted_cost))
        overrun_pct = (predicted_cost / planned_budget) - 1.0
        return {
            "final_project_cost": round(float(predicted_cost), 2),
            "expected_overrun_pct": round(float(overrun_pct), 4),
            "completion_cost_at_current_burn_rate": round(float(planned_budget * (current_spend_ratio / max(0.01, elapsed_ratio))), 2)
        }
        
    df = pd.DataFrame([features])
    
    try:
        predicted_cost = model.predict(df)[0]
        predicted_cost = max(planned_budget * 0.8, min(planned_budget * 2.0, predicted_cost))
        overrun_pct = (predicted_cost / planned_budget) - 1.0
        return {
            "final_project_cost": round(float(predicted_cost), 2),
            "expected_overrun_pct": round(float(overrun_pct), 4),
            "completion_cost_at_current_burn_rate": round(float(planned_budget * (current_spend_ratio / max(0.01, elapsed_ratio))), 2)
        }
    except Exception as e:
        print(f"Error running inference on cost model: {e}")
        return {
            "final_project_cost": round(planned_budget * 1.12, 2),
            "expected_overrun_pct": 0.12,
            "completion_cost_at_current_burn_rate": round(planned_budget * 1.15, 2)
        }
