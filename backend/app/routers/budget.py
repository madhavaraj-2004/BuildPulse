from fastapi import APIRouter, HTTPException, Depends, status
from bson import ObjectId
from typing import List, Dict
from datetime import datetime, timedelta
from app.database import db
from app.models.budget import BudgetResponse, CostEntryCreate, CostEntry, BudgetUpdate
from app.ml.cost_model import predict_cost_forecast
from app.auth.utils import RoleChecker, get_current_user

router = APIRouter(prefix="/budget", tags=["budget"])

@router.get("/{project_id}", response_model=BudgetResponse)
async def get_budget(
    project_id: str,
    current_user: dict = Depends(get_current_user)
):
    budget = await db.budget_entries.find_one({"project_id": project_id})
    if not budget:
        # If no budget exists, create a default one
        project = await db.projects.find_one({"_id": ObjectId(project_id)})
        if not project:
            raise HTTPException(status_code=404, detail="Project not found")
        
        default_budget = {
            "project_id": project_id,
            "planned_budget": 50000000.0, # Default 5 Cr
            "currency": "INR",
            "categories": [
                {"name": "Labor", "planned": 15000000.0, "actual_to_date": 0.0, "committed": 0.0},
                {"name": "Materials", "planned": 20000000.0, "actual_to_date": 0.0, "committed": 0.0},
                {"name": "Equipment", "planned": 10000000.0, "actual_to_date": 0.0, "committed": 0.0},
                {"name": "Permits & Safety", "planned": 5000000.0, "actual_to_date": 0.0, "committed": 0.0}
            ],
            "cost_entries": []
        }
        res = await db.budget_entries.insert_one(default_budget)
        default_budget["_id"] = res.inserted_id
        return default_budget
        
    return budget

@router.post("/{project_id}/entry", response_model=BudgetResponse)
async def add_cost_entry(
    project_id: str,
    entry_in: CostEntryCreate,
    current_user: dict = Depends(RoleChecker(["admin", "project_manager"]))
):
    budget = await db.budget_entries.find_one({"project_id": project_id})
    if not budget:
        raise HTTPException(status_code=404, detail="Budget not found")
        
    new_entry = {
        "date": datetime.now().strftime("%Y-%m-%d"),
        "category": entry_in.category,
        "description": entry_in.description,
        "amount": entry_in.amount,
        "invoice_no": entry_in.invoice_no,
        "approved_by": current_user["username"]
    }
    
    # Update actual_to_date in categories
    categories = budget.get("categories", [])
    category_found = False
    for cat in categories:
        if cat["name"].lower() == entry_in.category.lower():
            cat["actual_to_date"] = cat.get("actual_to_date", 0.0) + entry_in.amount
            category_found = True
            break
            
    if not category_found:
        # Create a new category if it doesn't exist
        categories.append({
            "name": entry_in.category,
            "planned": 0.0,
            "actual_to_date": entry_in.amount,
            "committed": 0.0
        })
        
    result = await db.budget_entries.find_one_and_update(
        {"_id": budget["_id"]},
        {
            "$push": {"cost_entries": new_entry},
            "$set": {"categories": categories}
        },
        return_document=True
    )
    return result

@router.get("/{project_id}/forecast")
async def get_budget_forecast(
    project_id: str,
    current_user: dict = Depends(get_current_user)
):
    budget = await db.budget_entries.find_one({"project_id": project_id})
    project = await db.projects.find_one({"_id": ObjectId(project_id)})
    
    if not budget or not project:
        raise HTTPException(status_code=404, detail="Budget or Project details not found")
        
    # Extract feature values
    planned_budget = budget.get("planned_budget", 50000000.0)
    
    # Compute elapsed days ratio
    start_date = datetime.strptime(project["start_date"], "%Y-%m-%d")
    planned_end = datetime.strptime(project["planned_end_date"], "%Y-%m-%d")
    today = datetime.now()
    
    total_days = (planned_end - start_date).days
    elapsed_days = (today - start_date).days
    
    elapsed_ratio = elapsed_days / total_days if total_days > 0 else 0.5
    elapsed_ratio = max(0.05, min(0.95, elapsed_ratio)) # clamp
    
    # Compute spend ratio
    actual_spend = sum(cat.get("actual_to_date", 0.0) for cat in budget.get("categories", []))
    current_spend_ratio = actual_spend / planned_budget if planned_budget > 0 else 0.0
    
    # Compute scope changes from decisions memory (design changes)
    design_changes = await db.decisions.count_documents({
        "project_id": project_id,
        "type": "design_change"
    })
    scope_change_factor = 1.0 + (design_changes * 0.05)
    
    # Invoke machine learning forecasting model
    features = {
        "planned_budget": planned_budget,
        "elapsed_ratio": elapsed_ratio,
        "current_spend_ratio": current_spend_ratio,
        "scope_change_factor": scope_change_factor
    }
    
    prediction = predict_cost_forecast(features)
    
    # Flag overruns
    predicted_overrun = prediction["final_project_cost"] - planned_budget
    is_overrun_risk = prediction["final_project_cost"] > planned_budget
    
    return {
        "project_id": project_id,
        "planned_budget": planned_budget,
        "actual_spend_to_date": actual_spend,
        "elapsed_days_ratio": round(elapsed_ratio, 2),
        "design_change_count": design_changes,
        "scope_change_factor": round(scope_change_factor, 2),
        "final_project_cost_predicted": prediction["final_project_cost"],
        "expected_overrun_pct": prediction["expected_overrun_pct"],
        "burn_rate_cost_forecast": prediction["completion_cost_at_current_burn_rate"],
        "predicted_overrun_amount": round(predicted_overrun, 2),
        "is_overrun_risk": is_overrun_risk,
        "urgency": "critical" if prediction["expected_overrun_pct"] > 0.15 else "warning" if prediction["expected_overrun_pct"] > 0.05 else "ok"
    }

@router.put("/{project_id}", response_model=BudgetResponse)
async def update_budget(
    project_id: str,
    budget_in: BudgetUpdate,
    current_user: dict = Depends(RoleChecker(["admin", "project_manager"]))
):
    budget = await db.budget_entries.find_one({"project_id": project_id})
    if not budget:
        raise HTTPException(status_code=404, detail="Budget not found")
        
    existing_categories = {c["name"].lower(): c for c in budget.get("categories", [])}
    
    updated_categories = []
    for cat_in in budget_in.categories:
        name_lower = cat_in.name.lower()
        if name_lower in existing_categories:
            cat_dict = existing_categories[name_lower]
            cat_dict["planned"] = cat_in.planned
        else:
            cat_dict = {
                "name": cat_in.name,
                "planned": cat_in.planned,
                "actual_to_date": 0.0,
                "committed": 0.0
            }
        updated_categories.append(cat_dict)
        
    result = await db.budget_entries.find_one_and_update(
        {"_id": budget["_id"]},
        {
            "$set": {
                "planned_budget": budget_in.planned_budget,
                "categories": updated_categories
            }
        },
        return_document=True
    )
    return result

