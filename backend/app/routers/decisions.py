from fastapi import APIRouter, HTTPException, Depends, status, Query
from bson import ObjectId
from typing import List, Optional
from datetime import datetime
from app.database import db
from app.models.decisions import DecisionResponse, DecisionCreate
from app.auth.utils import RoleChecker, get_current_user

router = APIRouter(prefix="/decisions", tags=["decisions"])

@router.post("/{project_id}", response_model=DecisionResponse, status_code=status.HTTP_201_CREATED)
async def log_decision(
    project_id: str,
    decision_in: DecisionCreate,
    current_user: dict = Depends(RoleChecker(["admin", "project_manager"]))
):
    decision_dict = decision_in.model_dump()
    decision_dict["project_id"] = project_id
    decision_dict["created_by"] = current_user["username"]
    decision_dict["date"] = datetime.now().strftime("%Y-%m-%d")
    
    result = await db.decisions.insert_one(decision_dict)
    decision_dict["_id"] = result.inserted_id
    return decision_dict

@router.get("/{project_id}", response_model=List[DecisionResponse])
async def list_decisions(
    project_id: str,
    type: Optional[str] = Query(None),
    tag: Optional[str] = Query(None),
    current_user: dict = Depends(get_current_user)
):
    query = {"project_id": project_id}
    if type:
        query["type"] = type
    if tag:
        query["tags"] = tag
        
    cursor = db.decisions.find(query).sort("date", -1)
    decisions = await cursor.to_list(length=200)
    return decisions

@router.get("/{project_id}/search", response_model=List[DecisionResponse])
async def search_decisions(
    project_id: str,
    q: str = Query(...),
    current_user: dict = Depends(get_current_user)
):
    # Try text search first, fallback to regex search if text index fails or is unavailable
    try:
        cursor = db.decisions.find({
            "project_id": project_id,
            "$text": {"$search": q}
        })
        results = await cursor.to_list(length=100)
        if results:
            return results
    except Exception:
        # Fallback to regex search on title and description
        pass
        
    # Regex search fallback
    cursor = db.decisions.find({
        "project_id": project_id,
        "$or": [
            {"title": {"$regex": q, "$options": "i"}},
            {"description": {"$regex": q, "$options": "i"}},
            {"tags": {"$regex": q, "$options": "i"}}
        ]
    }).sort("date", -1)
    
    results = await cursor.to_list(length=100)
    return results
