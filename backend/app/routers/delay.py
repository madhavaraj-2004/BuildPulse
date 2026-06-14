from fastapi import APIRouter, HTTPException, Depends
from bson import ObjectId
from pydantic import BaseModel
from datetime import datetime, timedelta
import random
from app.database import db
from app.ml.delay_model import predict_delay_metrics
from app.auth.utils import get_current_user

router = APIRouter(prefix="/delay", tags=["delay"])

class PredictRequest(BaseModel):
    project_id: str

@router.post("/predict")
async def run_delay_prediction(
    body: PredictRequest,
    current_user: dict = Depends(get_current_user)
):
    project_id = body.project_id
    if not ObjectId.is_valid(project_id):
        raise HTTPException(status_code=400, detail="Invalid project ID")
        
    project = await db.projects.find_one({"_id": ObjectId(project_id)})
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
        
    # --- FEATURE 1: labor_attendance_rate ---
    # Fetch last 7 days of attendance
    cutoff_7d = (datetime.now() - timedelta(days=7)).strftime("%Y-%m-%d")
    cursor_labor = db.labor.find({
        "project_id": project_id,
        "date": {"$gte": cutoff_7d}
    })
    labor_records = await cursor_labor.to_list(length=100)
    
    total_planned = 0
    total_present = 0
    for r in labor_records:
        for t in r.get("teams", []):
            total_planned += t.get("planned_headcount", 0)
            total_present += t.get("present_headcount", 0)
            
    labor_attendance_rate = total_present / total_planned if total_planned > 0 else 0.85
    
    # --- FEATURE 2: material_availability_score ---
    materials = await db.materials.find({"project_id": project_id}).to_list(length=100)
    low_stock_count = sum(1 for m in materials if "LOW_STOCK" in m.get("anomaly_flags", []))
    total_mats = len(materials)
    material_availability_score = (total_mats - low_stock_count) / total_mats if total_mats > 0 else 1.0
    
    # --- FEATURE 3: weather_risk_score ---
    # Derived weather risk - base 0.15 + random fluctuation
    random.seed(int(project_id[-4:], 16) if len(project_id) >= 4 else 42)
    weather_risk_score = round(0.15 + random.uniform(0.0, 0.25), 2)
    
    # --- FEATURE 4: current_completion_vs_plan ---
    # planned completion = elapsed days / total days
    start_date = datetime.strptime(project["start_date"], "%Y-%m-%d")
    planned_end = datetime.strptime(project["planned_end_date"], "%Y-%m-%d")
    today = datetime.now()
    
    total_days = (planned_end - start_date).days
    elapsed_days = (today - start_date).days
    
    planned_completion_pct = elapsed_days / total_days if total_days > 0 else 0.5
    planned_completion_pct = max(0.0, min(1.0, planned_completion_pct))
    
    actual_completion_pct = project.get("overall_completion", 0) / 100.0
    current_completion_vs_plan = actual_completion_pct - planned_completion_pct
    
    # --- FEATURE 5: equipment_downtime_hours ---
    # last 7 days equipment logs
    cursor_eq = db.equipment_logs.find({"project_id": project_id})
    equipments = await cursor_eq.to_list(length=100)
    equipment_downtime_hours = 0.0
    
    for eq in equipments:
        # If equipment is in repair, count some downtime
        if eq.get("status") == "in_repair":
            equipment_downtime_hours += 24.0 # default penalty
        # Look at logs in last 7 days
        for log in eq.get("daily_logs", []):
            try:
                log_date = datetime.strptime(log["date"], "%Y-%m-%d")
                if log_date >= datetime.now() - timedelta(days=7):
                    # if hours used is less than 8, the difference is idle/downtime
                    equipment_downtime_hours += max(0.0, 8.0 - log.get("hours_used", 0.0))
            except Exception:
                continue
    # Normalize/cap downtime to reasonable ranges
    equipment_downtime_hours = min(60.0, equipment_downtime_hours)
    
    # --- FEATURE 6: days_to_deadline ---
    days_to_deadline = max(1, (planned_end - today).days)
    
    # --- FEATURE 7: open_safety_violations ---
    open_safety_violations = await db.incidents.count_documents({
        "project_id": project_id,
        "status": "open"
    })
    
    # --- FEATURE 8: budget_overrun_pct ---
    budget = await db.budget_entries.find_one({"project_id": project_id})
    if budget:
        planned_b = budget.get("planned_budget", 1.0)
        actual_s = sum(cat.get("actual_to_date", 0.0) for cat in budget.get("categories", []))
        budget_overrun_pct = (actual_s - planned_b) / planned_b
    else:
        budget_overrun_pct = 0.0
        
    # Run prediction using loaded models
    features = {
        "labor_attendance_rate": round(labor_attendance_rate, 3),
        "material_availability_score": round(material_availability_score, 3),
        "weather_risk_score": round(weather_risk_score, 3),
        "current_completion_vs_plan": round(current_completion_vs_plan, 3),
        "equipment_downtime_hours": round(equipment_downtime_hours, 1),
        "days_to_deadline": int(days_to_deadline),
        "open_safety_violations": int(open_safety_violations),
        "budget_overrun_pct": round(budget_overrun_pct, 3)
    }
    
    pred_res = predict_delay_metrics(features)
    
    # Compute revised date
    delay_days = pred_res["predicted_delay_days"]
    revised_date = planned_end + timedelta(days=delay_days)
    
    return {
        "project_id": project_id,
        "delay_probability": pred_res["delay_probability"],
        "predicted_delay_days": delay_days,
        "revised_completion_date": revised_date.strftime("%Y-%m-%d"),
        "top_risk_factors": pred_res["top_risk_factors"],
        "features_extracted": features
    }
