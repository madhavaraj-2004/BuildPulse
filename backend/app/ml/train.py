import os
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier, RandomForestRegressor
from sklearn.linear_model import LinearRegression
import joblib

def train_models():
    print("Generating synthetic data for training...")
    np.random.seed(42)
    n = 5000

    # 1. GENERATE DATA FOR DELAY PREDICTION
    # Features
    labor_attendance_rate = np.random.uniform(0.5, 1.0, n)
    material_availability_score = np.random.uniform(0.3, 1.0, n)
    weather_risk_score = np.random.uniform(0.0, 0.8, n)
    current_completion_vs_plan = np.random.uniform(-0.4, 0.1, n) # actual% - planned%
    equipment_downtime_hours = np.random.uniform(0, 40, n)
    days_to_deadline = np.random.uniform(10, 240, n)
    open_safety_violations = np.random.poisson(1.2, n)
    budget_overrun_pct = np.random.uniform(-0.05, 0.4, n)

    # Output relations
    # Delay days base calculation
    delay_days = (
        15 * (1.0 - labor_attendance_rate) +
        18 * (1.0 - material_availability_score) +
        10 * weather_risk_score -
        30 * current_completion_vs_plan +
        0.3 * equipment_downtime_hours +
        2.5 * open_safety_violations +
        20 * budget_overrun_pct -
        0.01 * days_to_deadline +
        np.random.normal(0, 3, n)
    )
    delay_days = np.clip(delay_days, 0, 90)
    delay_days = np.round(delay_days).astype(int)
    
    # Label: delayed if delay_days > 3
    is_delayed = (delay_days > 3).astype(int)

    df_delay = pd.DataFrame({
        "labor_attendance_rate": labor_attendance_rate,
        "material_availability_score": material_availability_score,
        "weather_risk_score": weather_risk_score,
        "current_completion_vs_plan": current_completion_vs_plan,
        "equipment_downtime_hours": equipment_downtime_hours,
        "days_to_deadline": days_to_deadline,
        "open_safety_violations": open_safety_violations,
        "budget_overrun_pct": budget_overrun_pct
    })

    # Train Delay Classifier
    print("Training Delay Classifier...")
    clf = RandomForestClassifier(n_estimators=100, random_state=42)
    clf.fit(df_delay, is_delayed)

    # Train Delay Regressor
    print("Training Delay Regressor...")
    reg_delay = RandomForestRegressor(n_estimators=100, random_state=42)
    reg_delay.fit(df_delay, delay_days)

    # 2. GENERATE DATA FOR COST PREDICTION
    # Features: planned_budget, elapsed_ratio, current_spend_ratio, scope_change_factor
    planned_budget = np.random.uniform(1_000_000, 100_000_000, n)
    elapsed_ratio = np.random.uniform(0.1, 0.9, n)
    # spend ratio is typically correlated with elapsed ratio, but has overruns
    current_spend_ratio = elapsed_ratio * np.random.uniform(0.9, 1.3, n)
    scope_change_factor = np.random.uniform(1.0, 1.4, n) # multipliers

    # Final cost is planned_budget * current_spend_ratio / elapsed_ratio with scope changes
    final_cost = planned_budget * (current_spend_ratio / np.clip(elapsed_ratio, 0.01, 1.0) * 0.95 + 0.15 * scope_change_factor) + np.random.normal(0, 50000, n)
    final_cost = np.clip(final_cost, planned_budget * 0.8, planned_budget * 2.0)

    df_cost = pd.DataFrame({
        "planned_budget": planned_budget,
        "elapsed_ratio": elapsed_ratio,
        "current_spend_ratio": current_spend_ratio,
        "scope_change_factor": scope_change_factor
    })

    print("Training Cost Regressor...")
    reg_cost = LinearRegression()
    reg_cost.fit(df_cost, final_cost)

    # Save models
    ml_dir = os.path.dirname(os.path.abspath(__file__))
    os.makedirs(ml_dir, exist_ok=True)
    
    joblib.dump(clf, os.path.join(ml_dir, "delay_classifier.pkl"))
    joblib.dump(reg_delay, os.path.join(ml_dir, "delay_regressor.pkl"))
    joblib.dump(reg_cost, os.path.join(ml_dir, "cost_model.pkl"))

    print(f"Models successfully trained and saved in {ml_dir}!")

if __name__ == "__main__":
    train_models()
