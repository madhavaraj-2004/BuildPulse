from fastapi import APIRouter, HTTPException, Depends, status, Query
from bson import ObjectId
from typing import List, Optional
from app.database import db
from app.models.project import ProjectCreate, ProjectResponse, DailyLog, DailyLogCreate, Milestone, MilestoneUpdate
from app.auth.utils import RoleChecker, get_current_user

router = APIRouter(prefix="/projects", tags=["projects"])

# Roles allowed to read projects: everyone logged in
# Roles allowed to create/update projects: admin, project_manager
# Roles allowed to log daily progress: admin, project_manager, site_engineer

@router.get("", response_model=List[ProjectResponse])
async def list_projects(
    skip: int = Query(0, ge=0),
    limit: int = Query(10, ge=1, le=100),
    current_user: dict = Depends(get_current_user)
):
    cursor = db.projects.find().skip(skip).limit(limit)
    projects = await cursor.to_list(length=limit)
    return projects

@router.post("", response_model=ProjectResponse, status_code=status.HTTP_201_CREATED)
async def create_project(
    project_in: ProjectCreate,
    current_user: dict = Depends(RoleChecker(["admin", "project_manager"]))
):
    project_dict = project_in.model_dump()
    result = await db.projects.insert_one(project_dict)
    project_dict["_id"] = result.inserted_id
    return project_dict

@router.get("/{project_id}", response_model=ProjectResponse)
async def get_project(
    project_id: str,
    current_user: dict = Depends(get_current_user)
):
    if not ObjectId.is_valid(project_id):
        raise HTTPException(status_code=400, detail="Invalid project ID")
    
    project = await db.projects.find_one({"_id": ObjectId(project_id)})
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    return project

@router.put("/{project_id}", response_model=ProjectResponse)
async def update_project(
    project_id: str,
    project_in: ProjectCreate,
    current_user: dict = Depends(RoleChecker(["admin", "project_manager"]))
):
    if not ObjectId.is_valid(project_id):
        raise HTTPException(status_code=400, detail="Invalid project ID")
    
    project_dict = project_in.model_dump()
    result = await db.projects.find_one_and_update(
        {"_id": ObjectId(project_id)},
        {"$set": project_dict},
        return_document=True
    )
    if not result:
        raise HTTPException(status_code=404, detail="Project not found")
    return result

@router.post("/{project_id}/daily-log", response_model=ProjectResponse)
async def submit_daily_log(
    project_id: str,
    log_in: DailyLogCreate,
    current_user: dict = Depends(RoleChecker(["admin", "project_manager", "site_engineer"]))
):
    if not ObjectId.is_valid(project_id):
        raise HTTPException(status_code=400, detail="Invalid project ID")
    
    project = await db.projects.find_one({"_id": ObjectId(project_id)})
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
        
    from datetime import datetime
    new_log = {
        "date": datetime.now().strftime("%Y-%m-%d"),
        "work_done": log_in.work_done,
        "completion_delta": log_in.completion_delta,
        "reported_by": current_user["username"],
        "photos": log_in.photos
    }
    
    # Calculate new completion percentage
    new_completion = min(100, max(0, project.get("overall_completion", 0) + log_in.completion_delta))
    
    # Also update completion of active phase (first non-completed phase)
    phases = project.get("phases", [])
    updated_phases = []
    phase_updated = False
    for phase in phases:
        if not phase_updated and phase["completion"] < 100:
            phase["completion"] = min(100, max(0, phase["completion"] + log_in.completion_delta))
            if phase["completion"] == 100:
                phase["status"] = "completed"
                phase["actual_end"] = new_log["date"]
            else:
                phase["status"] = "in_progress"
            phase_updated = True
        updated_phases.append(phase)
        
    result = await db.projects.find_one_and_update(
        {"_id": ObjectId(project_id)},
        {
            "$push": {"daily_logs": new_log},
            "$set": {
                "overall_completion": int(round(new_completion)),
                "phases": updated_phases
            }
        },
        return_document=True
    )
    return result

@router.get("/{project_id}/milestones", response_model=List[Milestone])
async def list_milestones(
    project_id: str,
    current_user: dict = Depends(get_current_user)
):
    if not ObjectId.is_valid(project_id):
        raise HTTPException(status_code=400, detail="Invalid project ID")
    
    project = await db.projects.find_one({"_id": ObjectId(project_id)})
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    return project.get("milestones", [])

@router.put("/{project_id}/milestones/{milestone_id}", response_model=ProjectResponse)
async def update_milestone(
    project_id: str,
    milestone_id: str,
    milestone_in: MilestoneUpdate,
    current_user: dict = Depends(RoleChecker(["admin", "project_manager"]))
):
    if not ObjectId.is_valid(project_id):
        raise HTTPException(status_code=400, detail="Invalid project ID")
        
    project = await db.projects.find_one({"_id": ObjectId(project_id)})
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
        
    milestones = project.get("milestones", [])
    updated = False
    for m in milestones:
        if m["id"] == milestone_id:
            m["status"] = milestone_in.status
            m["actual_date"] = milestone_in.actual_date
            updated = True
            break
            
    if not updated:
        raise HTTPException(status_code=404, detail="Milestone not found")
        
    result = await db.projects.find_one_and_update(
        {"_id": ObjectId(project_id)},
        {"$set": {"milestones": milestones}},
        return_document=True
    )
    return result
