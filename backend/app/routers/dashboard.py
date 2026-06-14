from fastapi import APIRouter, HTTPException, Depends
from bson import ObjectId
from datetime import datetime
from app.database import db
from app.auth.utils import get_current_user
from app.routers.delay import run_delay_prediction, PredictRequest
from app.routers.safety import get_safety_score
from app.routers.materials import get_material_alerts
from app.routers.labor import get_labor_summary

router = APIRouter(prefix="/dashboard", tags=["dashboard"])

@router.get("/{project_id}/summary")
async def get_dashboard_summary(
    project_id: str,
    current_user: dict = Depends(get_current_user)
):
    if not ObjectId.is_valid(project_id):
        raise HTTPException(status_code=400, detail="Invalid project ID")
        
    project = await db.projects.find_one({"_id": ObjectId(project_id)})
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
        
    # 1. Project Summary
    project_summary = {
        "id": str(project["_id"]),
        "name": project["name"],
        "client": project["client"],
        "start_date": project["start_date"],
        "planned_end_date": project["planned_end_date"],
        "revised_end_date": project.get("revised_end_date"),
        "status": project["status"],
        "overall_completion": project.get("overall_completion", 0),
        "phases": project.get("phases", [])[:3] # top 3 phases
    }
    
    # 2. Delay predictions
    # Wrap call to predict endpoint or call directly
    delay_prediction = await run_delay_prediction(PredictRequest(project_id=project_id), current_user=current_user)
    
    # 3. Safety score
    safety_data = await get_safety_score(project_id=project_id, current_user=current_user)
    
    # 4. Budget Snapshot
    budget = await db.budget_entries.find_one({"project_id": project_id})
    budget_snapshot = {}
    if budget:
        actual_spend = sum(cat.get("actual_to_date", 0.0) for cat in budget.get("categories", []))
        committed_spend = sum(cat.get("committed", 0.0) for cat in budget.get("categories", []))
        budget_snapshot = {
            "planned_budget": budget["planned_budget"],
            "currency": budget.get("currency", "INR"),
            "actual_spend": actual_spend,
            "committed_spend": committed_spend,
            "categories": budget.get("categories", [])
        }
    else:
        budget_snapshot = {
            "planned_budget": 0.0,
            "currency": "INR",
            "actual_spend": 0.0,
            "committed_spend": 0.0,
            "categories": []
        }
        
    # 5. Material Alerts
    material_alerts = await get_material_alerts(project_id=project_id, current_user=current_user)
    
    # 6. Labor Today
    labor_today = await get_labor_summary(project_id=project_id, current_user=current_user)
    
    # 7. Recent Activity (Daily logs, safety incidents, decisions, transactions)
    recent_activity = []
    
    # Add daily logs
    for log in project.get("daily_logs", [])[-5:]:
        recent_activity.append({
            "type": "progress_log",
            "date": log["date"],
            "title": f"Progress Log: +{log['completion_delta']}%",
            "description": log["work_done"],
            "user": log.get("reported_by", "system")
        })
        
    # Add incidents
    cursor_incidents = db.incidents.find({"project_id": project_id}).sort("date", -1).limit(5)
    incidents = await cursor_incidents.to_list(length=5)
    for inc in incidents:
        recent_activity.append({
            "type": "safety_incident",
            "date": inc["date"],
            "title": f"Safety: {inc['type'].replace('_', ' ').title()} ({inc['severity'].upper()})",
            "description": inc["description"],
            "user": inc.get("reported_by", "system")
        })
        
    # Add decisions
    cursor_decisions = db.decisions.find({"project_id": project_id}).sort("date", -1).limit(5)
    decisions = await cursor_decisions.to_list(length=5)
    for dec in decisions:
        recent_activity.append({
            "type": "decision",
            "date": dec["date"],
            "title": f"Decision: {dec['title']}",
            "description": f"Type: {dec['type'].replace('_', ' ').title()}. Cost: {dec['impact']['cost_delta']} INR, Time: {dec['impact']['timeline_delta_days']} days",
            "user": dec.get("created_by", "system")
        })
        
    # Sort and slice
    recent_activity = sorted(recent_activity, key=lambda x: x["date"], reverse=True)[:10]
    
    return {
        "project": project_summary,
        "delay": delay_prediction,
        "safety_score": safety_data,
        "budget": budget_snapshot,
        "material_alerts": material_alerts,
        "labor_today": labor_today,
        "recent_activity": recent_activity
    }
