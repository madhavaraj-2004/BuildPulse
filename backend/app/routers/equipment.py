from fastapi import APIRouter, HTTPException, Depends, status
from bson import ObjectId
from typing import List, Dict
from datetime import datetime, timedelta
from app.database import db
from app.models.equipment import EquipmentResponse, EquipmentCreate, EquipmentDailyLogCreate
from app.auth.utils import RoleChecker, get_current_user

router = APIRouter(prefix="/equipment", tags=["equipment"])

def get_avg_daily_hours(daily_logs: List[dict], days: int = 7) -> float:
    if not daily_logs:
        return 0.0
    
    # Filter daily logs from last N days
    cutoff = datetime.now() - timedelta(days=days)
    total_hours = 0.0
    count = 0
    
    for log in daily_logs:
        try:
            log_date = datetime.strptime(log["date"], "%Y-%m-%d")
            if log_date >= cutoff:
                total_hours += log.get("hours_used", 0)
                count += 1
        except Exception:
            continue
            
    # Return average relative to the days elapsed
    return total_hours / days if days > 0 else 0.0

def predict_maintenance(equipment: dict) -> dict:
    remaining = equipment.get("service_interval_hours", 100) - equipment.get("engine_hours_since_service", 0)
    daily_avg = get_avg_daily_hours(equipment.get("daily_logs", []), days=7)
    
    # If remaining is negative, it's overdue
    if remaining <= 0:
        return {
            "days_to_service": 0.0,
            "urgency": "critical",
            "overdue": True
        }
        
    days_to_service = remaining / daily_avg if daily_avg > 0 else 999.0
    
    return {
        "days_to_service": round(float(days_to_service), 1),
        "urgency": "critical" if days_to_service < 3 else "warning" if days_to_service < 7 else "ok",
        "overdue": False
    }

@router.get("/{project_id}", response_model=List[EquipmentResponse])
async def list_equipment(
    project_id: str,
    current_user: dict = Depends(get_current_user)
):
    cursor = db.equipment_logs.find({"project_id": project_id})
    equipments = await cursor.to_list(length=100)
    
    # Enhance response with maintenance predictions dynamically
    enhanced = []
    for eq in equipments:
        pred = predict_maintenance(eq)
        # Update maintenance alerts array if needed
        alerts = eq.get("maintenance_alerts", [])
        if pred["urgency"] == "critical" and "SERVICE_DUE" not in alerts:
            alerts.append("SERVICE_DUE")
        elif pred["urgency"] == "ok" and "SERVICE_DUE" in alerts:
            alerts.remove("SERVICE_DUE")
            
        eq["maintenance_alerts"] = alerts
        enhanced.append(eq)
    return enhanced

@router.post("/{project_id}", response_model=EquipmentResponse, status_code=status.HTTP_201_CREATED)
async def add_equipment(
    project_id: str,
    eq_in: EquipmentCreate,
    current_user: dict = Depends(RoleChecker(["admin", "project_manager"]))
):
    eq_dict = eq_in.model_dump()
    eq_dict["project_id"] = project_id
    
    # Run initial maintenance assessment
    pred = predict_maintenance(eq_dict)
    if pred["urgency"] == "critical":
        eq_dict["maintenance_alerts"] = ["SERVICE_DUE"]
        
    result = await db.equipment_logs.insert_one(eq_dict)
    eq_dict["_id"] = result.inserted_id
    return eq_dict

@router.post("/{equipment_id}/log", response_model=EquipmentResponse)
async def log_usage(
    equipment_id: str,
    log_in: EquipmentDailyLogCreate,
    current_user: dict = Depends(RoleChecker(["admin", "project_manager", "site_engineer"]))
):
    if not ObjectId.is_valid(equipment_id):
        raise HTTPException(status_code=400, detail="Invalid equipment ID")
        
    eq = await db.equipment_logs.find_one({"_id": ObjectId(equipment_id)})
    if not eq:
        raise HTTPException(status_code=404, detail="Equipment not found")
        
    date_str = datetime.now().strftime("%Y-%m-%d")
    
    new_log = {
        "date": date_str,
        "hours_used": log_in.hours_used,
        "operator": log_in.operator,
        "notes": log_in.notes
    }
    
    # Increment total and service hours
    new_total = eq.get("engine_hours_total", 0.0) + log_in.hours_used
    new_since_service = eq.get("engine_hours_since_service", 0.0) + log_in.hours_used
    
    new_status = log_in.status if log_in.status else eq.get("status", "operational")
    
    # Copy eq and append log to run prediction logic
    eq_temp = eq.copy()
    eq_temp["engine_hours_since_service"] = new_since_service
    eq_temp["daily_logs"] = eq.get("daily_logs", []) + [new_log]
    
    pred = predict_maintenance(eq_temp)
    alerts = eq.get("maintenance_alerts", [])
    
    if pred["urgency"] == "critical":
        if "SERVICE_DUE" not in alerts:
            alerts.append("SERVICE_DUE")
    else:
        if "SERVICE_DUE" in alerts:
            alerts.remove("SERVICE_DUE")
            
    # If operator logs a breakdown, flag it
    if new_status == "in_repair" and "BREAKDOWN" not in alerts:
        alerts.append("BREAKDOWN")
    elif new_status == "operational" and "BREAKDOWN" in alerts:
        alerts.remove("BREAKDOWN")
        
    result = await db.equipment_logs.find_one_and_update(
        {"_id": ObjectId(equipment_id)},
        {
            "$push": {"daily_logs": new_log},
            "$set": {
                "engine_hours_total": round(new_total, 1),
                "engine_hours_since_service": round(new_since_service, 1),
                "status": new_status,
                "maintenance_alerts": alerts
            }
        },
        return_document=True
    )
    return result

@router.post("/{equipment_id}/service", response_model=EquipmentResponse)
async def record_service(
    equipment_id: str,
    current_user: dict = Depends(RoleChecker(["admin", "project_manager"]))
):
    if not ObjectId.is_valid(equipment_id):
        raise HTTPException(status_code=400, detail="Invalid equipment ID")
        
    eq = await db.equipment_logs.find_one({"_id": ObjectId(equipment_id)})
    if not eq:
        raise HTTPException(status_code=404, detail="Equipment not found")
        
    # Reset service hours
    alerts = eq.get("maintenance_alerts", [])
    if "SERVICE_DUE" in alerts:
        alerts.remove("SERVICE_DUE")
        
    result = await db.equipment_logs.find_one_and_update(
        {"_id": ObjectId(equipment_id)},
        {
            "$set": {
                "engine_hours_since_service": 0.0,
                "last_service_date": datetime.now().strftime("%Y-%m-%d"),
                "status": "operational",
                "maintenance_alerts": alerts
            }
        },
        return_document=True
    )
    return result
