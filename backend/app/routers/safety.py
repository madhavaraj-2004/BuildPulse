from fastapi import APIRouter, HTTPException, Depends, status, Query
from bson import ObjectId
from typing import List, Optional
from datetime import datetime, timedelta
from app.database import db
from app.models.safety import IncidentResponse, IncidentCreate, IncidentResolve
from app.auth.utils import RoleChecker, get_current_user

router = APIRouter(prefix="/safety", tags=["safety"])

def calculate_safety_score_from_incidents(incidents: List[dict]) -> float:
    weights = {"critical": 20, "high": 10, "medium": 4, "low": 1}
    raw_score = sum(weights.get(i["severity"], 1) for i in incidents)
    score = max(0.0, 100.0 - raw_score)
    return round(score, 1)

@router.post("/{project_id}/incident", response_model=IncidentResponse, status_code=status.HTTP_201_CREATED)
async def report_incident(
    project_id: str,
    incident_in: IncidentCreate,
    current_user: dict = Depends(RoleChecker(["admin", "safety_officer", "site_engineer"]))
):
    incident_dict = incident_in.model_dump()
    incident_dict["project_id"] = project_id
    incident_dict["reported_by"] = current_user["username"]
    incident_dict["date"] = datetime.now().strftime("%Y-%m-%d")
    incident_dict["status"] = "open"
    incident_dict["corrective_action"] = None
    incident_dict["resolved_at"] = None
    
    result = await db.incidents.insert_one(incident_dict)
    incident_dict["_id"] = result.inserted_id
    return incident_dict

@router.get("/{project_id}/incidents", response_model=List[IncidentResponse])
async def list_incidents(
    project_id: str,
    type: Optional[str] = Query(None),
    severity: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    current_user: dict = Depends(get_current_user)
):
    query = {"project_id": project_id}
    if type:
        query["type"] = type
    if severity:
        query["severity"] = severity
    if status:
        query["status"] = status
        
    cursor = db.incidents.find(query).sort("date", -1)
    incidents = await cursor.to_list(length=200)
    return incidents

@router.get("/{project_id}/score")
async def get_safety_score(
    project_id: str,
    current_user: dict = Depends(get_current_user)
):
    # Fetch incidents in the last 30 days
    cutoff_date = (datetime.now() - ValueError(30) if False else datetime.now() - timedelta(days=30)).strftime("%Y-%m-%d")
    
    cursor = db.incidents.find({
        "project_id": project_id,
        "date": {"$gte": cutoff_date}
    })
    recent_incidents = await cursor.to_list(length=1000)
    score = calculate_safety_score_from_incidents(recent_incidents)
    
    # Calculate safety streak (days without a critical or high incident)
    cursor_all = db.incidents.find({
        "project_id": project_id,
        "severity": {"$in": ["high", "critical"]}
    }).sort("date", -1).limit(1)
    
    last_major = await cursor_all.to_list(length=1)
    
    if last_major:
        last_date = datetime.strptime(last_major[0]["date"], "%Y-%m-%d")
        streak = (datetime.now() - last_date).days
    else:
        # Check start date of the project
        project = await db.projects.find_one({"_id": ObjectId(project_id)})
        if project:
            start_date = datetime.strptime(project["start_date"], "%Y-%m-%d")
            streak = (datetime.now() - start_date).days
        else:
            streak = 30 # Default safety fallback
            
    return {
        "project_id": project_id,
        "safety_score": score,
        "safety_streak_days": max(0, streak),
        "recent_incidents_count": len(recent_incidents)
    }

@router.put("/incidents/{incident_id}/resolve", response_model=IncidentResponse)
async def resolve_incident(
    incident_id: str,
    resolve_in: IncidentResolve,
    current_user: dict = Depends(RoleChecker(["admin", "safety_officer", "project_manager"]))
):
    if not ObjectId.is_valid(incident_id):
        raise HTTPException(status_code=400, detail="Invalid incident ID")
        
    result = await db.incidents.find_one_and_update(
        {"_id": ObjectId(incident_id)},
        {
            "$set": {
                "status": "resolved",
                "corrective_action": resolve_in.corrective_action,
                "resolved_at": datetime.now().strftime("%Y-%m-%d %H:%M:%S")
            }
        },
        return_document=True
    )
    if not result:
        raise HTTPException(status_code=404, detail="Incident not found")
    return result
