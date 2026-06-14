from fastapi import APIRouter, HTTPException, Depends, status
from bson import ObjectId
from typing import List
from datetime import datetime, timedelta
from app.database import db
from app.models.materials import MaterialCreate, MaterialResponse, TransactionCreate, MaterialTransaction
from app.auth.utils import RoleChecker, get_current_user

router = APIRouter(prefix="/materials", tags=["materials"])

def calculate_anomaly_flags(material: dict) -> List[str]:
    flags = []
    current_stock = material.get("current_stock", 0)
    min_thresh = material.get("minimum_threshold", 0)
    avg_cons = material.get("daily_consumption_avg", 1)
    
    if current_stock < min_thresh:
        flags.append("LOW_STOCK")
        
    # Anomaly detection: average of last 3 days of consumption
    transactions = material.get("transactions", [])
    today = datetime.now()
    cutoff = today - timedelta(days=3)
    
    recent_consumption = 0
    days_counted = 3
    
    # Filter transactions in last 3 days
    for t in transactions:
        try:
            t_date = datetime.strptime(t["date"], "%Y-%m-%d")
            if t_date >= cutoff and t["type"] == "consumed":
                recent_consumption += t["qty"]
        except Exception:
            continue
            
    recent_avg = recent_consumption / days_counted
    
    if recent_avg > avg_cons * 1.5:
        flags.append("EXCESS_CONSUMPTION")
    if recent_avg < avg_cons * 0.4:
        flags.append("UNEXPECTED_LOW_USE")
        
    return flags

def get_forecasted_stockout(current_stock: float, daily_avg: float) -> str:
    if daily_avg <= 0:
        return "Never"
    days_remaining = current_stock / daily_avg
    stockout_date = datetime.now() + timedelta(days=max(0, days_remaining))
    return stockout_date.strftime("%Y-%m-%d")

@router.get("/{project_id}", response_model=List[MaterialResponse])
async def list_materials(
    project_id: str,
    current_user: dict = Depends(get_current_user)
):
    cursor = db.materials.find({"project_id": project_id})
    materials = await cursor.to_list(length=100)
    return materials

@router.post("/{project_id}", response_model=MaterialResponse, status_code=status.HTTP_201_CREATED)
async def add_material(
    project_id: str,
    material_in: MaterialCreate,
    current_user: dict = Depends(RoleChecker(["admin", "project_manager", "storekeeper"]))
):
    material_dict = material_in.model_dump()
    material_dict["project_id"] = project_id
    
    # Pre-calculate anomalies and forecast
    material_dict["anomaly_flags"] = calculate_anomaly_flags(material_dict)
    material_dict["forecasted_stockout_date"] = get_forecasted_stockout(
        material_dict["current_stock"], material_dict["daily_consumption_avg"]
    )
    
    result = await db.materials.insert_one(material_dict)
    material_dict["_id"] = result.inserted_id
    return material_dict

@router.post("/{material_id}/transaction", response_model=MaterialResponse)
async def record_transaction(
    material_id: str,
    tx_in: TransactionCreate,
    current_user: dict = Depends(RoleChecker(["admin", "storekeeper"]))
):
    if not ObjectId.is_valid(material_id):
        raise HTTPException(status_code=400, detail="Invalid material ID")
        
    material = await db.materials.find_one({"_id": ObjectId(material_id)})
    if not material:
        raise HTTPException(status_code=404, detail="Material not found")
        
    new_tx = {
        "date": datetime.now().strftime("%Y-%m-%d"),
        "type": tx_in.type,
        "qty": tx_in.qty,
        "logged_by": current_user["username"]
    }
    
    # Update current stock
    if tx_in.type == "consumed":
        new_stock = max(0.0, material.get("current_stock", 0) - tx_in.qty)
    else:
        new_stock = material.get("current_stock", 0) + tx_in.qty
        
    # Create copy of material document to re-evaluate parameters
    updated_material_temp = material.copy()
    updated_material_temp["current_stock"] = new_stock
    updated_material_temp["transactions"] = material.get("transactions", []) + [new_tx]
    
    # Calculate delivery update if it's a receipt
    last_del = material.get("last_delivery")
    if tx_in.type == "received":
        last_del = {
            "date": new_tx["date"],
            "quantity": tx_in.qty,
            "supplier": "Site Store Delivery"
        }
    
    anomaly_flags = calculate_anomaly_flags(updated_material_temp)
    forecast_date = get_forecasted_stockout(new_stock, material.get("daily_consumption_avg", 1))
    
    result = await db.materials.find_one_and_update(
        {"_id": ObjectId(material_id)},
        {
            "$push": {"transactions": new_tx},
            "$set": {
                "current_stock": new_stock,
                "anomaly_flags": anomaly_flags,
                "forecasted_stockout_date": forecast_date,
                **({"last_delivery": last_del} if tx_in.type == "received" else {})
            }
        },
        return_document=True
    )
    return result

@router.get("/{material_id}/forecast")
async def get_forecast(
    material_id: str,
    current_user: dict = Depends(get_current_user)
):
    if not ObjectId.is_valid(material_id):
        raise HTTPException(status_code=400, detail="Invalid material ID")
        
    material = await db.materials.find_one({"_id": ObjectId(material_id)})
    if not material:
        raise HTTPException(status_code=404, detail="Material not found")
        
    forecast_date = get_forecasted_stockout(material.get("current_stock", 0), material.get("daily_consumption_avg", 1))
    return {
        "material_id": material_id,
        "material_name": material["name"],
        "current_stock": material["current_stock"],
        "daily_consumption_avg": material["daily_consumption_avg"],
        "forecasted_stockout_date": forecast_date
    }

@router.get("/{project_id}/alerts")
async def get_material_alerts(
    project_id: str,
    current_user: dict = Depends(get_current_user)
):
    cursor = db.materials.find({"project_id": project_id, "anomaly_flags": {"$ne": []}})
    alerts = await cursor.to_list(length=100)
    
    formatted_alerts = []
    for m in alerts:
        for flag in m.get("anomaly_flags", []):
            formatted_alerts.append({
                "material_id": str(m["_id"]),
                "material_name": m["name"],
                "flag": flag,
                "current_stock": m["current_stock"],
                "minimum_threshold": m["minimum_threshold"]
            })
    return formatted_alerts
