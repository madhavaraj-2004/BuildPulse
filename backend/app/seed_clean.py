import os
import sys
from datetime import datetime, timedelta
from pymongo import MongoClient
from passlib.context import CryptContext

# Set up path to import config
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from app.config import settings

MONGO_URL = settings.MONGO_URL
DB_NAME = settings.DB_NAME

print(f"Connecting to MongoDB at {MONGO_URL} for clean seeding...")
client = MongoClient(MONGO_URL)
db = client[DB_NAME]

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

def hash_pw(pw):
    return pwd_context.hash(pw)

def seed_clean_db():
    print("Dropping existing collections...")
    collections_to_drop = [
        "users", "projects", "labor", "materials", 
        "equipment_logs", "incidents", "decisions", "budget_entries"
    ]
    for col in collections_to_drop:
        db[col].drop()

    # 1. SEED USERS (Necessary for login and role access)
    print("Seeding Users...")
    users = [
        {
            "username": "admin",
            "hashed_password": hash_pw("admin123"),
            "full_name": "Vikram Sethi",
            "role": "admin"
        },
        {
            "username": "pm_user",
            "hashed_password": hash_pw("pm123"),
            "full_name": "Arjun Sharma",
            "role": "project_manager"
        },
        {
            "username": "engineer_user",
            "hashed_password": hash_pw("eng123"),
            "full_name": "Rohan Verma",
            "role": "site_engineer"
        },
        {
            "username": "store_user",
            "hashed_password": hash_pw("store123"),
            "full_name": "Karan Gupta",
            "role": "storekeeper"
        },
        {
            "username": "safety_user",
            "hashed_password": hash_pw("safety123"),
            "full_name": "Sunita Rao",
            "role": "safety_officer"
        }
    ]
    db.users.insert_many(users)

    # 2. SEED ONE CLEAN PROJECT (No logs, 0% completion)
    print("Seeding Clean Project...")
    today = datetime.now()
    t_plus_90 = today + timedelta(days=90)
    
    project = {
        "name": "Tower C – Phase 1",
        "client": "Standard Infra Ltd",
        "start_date": today.strftime("%Y-%m-%d"),
        "planned_end_date": t_plus_90.strftime("%Y-%m-%d"),
        "revised_end_date": None,
        "status": "active",
        "overall_completion": 0,
        "phases": [
            {
                "id": "phase-foundation",
                "name": "Foundation Slab",
                "completion": 0,
                "planned_end": (today + timedelta(days=30)).strftime("%Y-%m-%d"),
                "actual_end": None,
                "status": "pending"
            },
            {
                "id": "phase-structure",
                "name": "Superstructure RCC",
                "completion": 0,
                "planned_end": (today + timedelta(days=60)).strftime("%Y-%m-%d"),
                "actual_end": None,
                "status": "pending"
            },
            {
                "id": "phase-finishing",
                "name": "Finishing & Electricals",
                "completion": 0,
                "planned_end": t_plus_90.strftime("%Y-%m-%d"),
                "actual_end": None,
                "status": "pending"
            }
        ],
        "daily_logs": [],
        "milestones": [
            {
                "id": "m1-fnd",
                "name": "Foundation Concrete Poured",
                "planned_date": (today + timedelta(days=30)).strftime("%Y-%m-%d"),
                "actual_date": None,
                "status": "pending"
            },
            {
                "id": "m1-str",
                "name": "RCC Structure Finished",
                "planned_date": (today + timedelta(days=60)).strftime("%Y-%m-%d"),
                "actual_date": None,
                "status": "pending"
            },
            {
                "id": "m1-cmp",
                "name": "Client Handover",
                "planned_date": t_plus_90.strftime("%Y-%m-%d"),
                "actual_date": None,
                "status": "pending"
            }
        ]
    }
    project_id = str(db.projects.insert_one(project).inserted_id)

    # 3. SEED MATERIALS (Template entries with starting stock but 0 transactions)
    print("Seeding Clean Materials...")
    materials = [
        {
            "project_id": project_id,
            "name": "Cement OPC 53",
            "unit": "bags",
            "current_stock": 1000,
            "minimum_threshold": 300,
            "daily_consumption_avg": 50,
            "last_delivery": None,
            "forecasted_stockout_date": None,
            "transactions": [],
            "anomaly_flags": []
        },
        {
            "project_id": project_id,
            "name": "Steel Rebars 12mm",
            "unit": "metric_tons",
            "current_stock": 20.0,
            "minimum_threshold": 5.0,
            "daily_consumption_avg": 1.0,
            "last_delivery": None,
            "forecasted_stockout_date": None,
            "transactions": [],
            "anomaly_flags": []
        },
        {
            "project_id": project_id,
            "name": "Ready Mix Concrete M25",
            "unit": "cu_m",
            "current_stock": 100,
            "minimum_threshold": 30,
            "daily_consumption_avg": 15,
            "last_delivery": None,
            "forecasted_stockout_date": None,
            "transactions": [],
            "anomaly_flags": []
        },
        {
            "project_id": project_id,
            "name": "River Sand",
            "unit": "brass",
            "current_stock": 80,
            "minimum_threshold": 20,
            "daily_consumption_avg": 5,
            "last_delivery": None,
            "forecasted_stockout_date": None,
            "transactions": [],
            "anomaly_flags": []
        }
    ]
    db.materials.insert_many(materials)

    # 4. SEED EQUIPMENT (Templates with 0 logs)
    print("Seeding Clean Equipment...")
    equipment = [
        {
            "project_id": project_id,
            "equipment_id": "crane-01",
            "name": "Tower Crane TC-01",
            "type": "crane",
            "engine_hours_total": 0.0,
            "engine_hours_since_service": 0.0,
            "service_interval_hours": 100.0,
            "last_service_date": today.strftime("%Y-%m-%d"),
            "status": "operational",
            "daily_logs": [],
            "maintenance_alerts": []
        },
        {
            "project_id": project_id,
            "equipment_id": "excavator-01",
            "name": "Hydraulic Excavator EX-01",
            "type": "excavator",
            "engine_hours_total": 0.0,
            "engine_hours_since_service": 0.0,
            "service_interval_hours": 150.0,
            "last_service_date": today.strftime("%Y-%m-%d"),
            "status": "operational",
            "daily_logs": [],
            "maintenance_alerts": []
        },
        {
            "project_id": project_id,
            "equipment_id": "mixer-01",
            "name": "Concrete Batching Mixer BM-01",
            "type": "mixer",
            "engine_hours_total": 0.0,
            "engine_hours_since_service": 0.0,
            "service_interval_hours": 100.0,
            "last_service_date": today.strftime("%Y-%m-%d"),
            "status": "operational",
            "daily_logs": [],
            "maintenance_alerts": []
        }
    ]
    db.equipment_logs.insert_many(equipment)

    # 5. SEED BUDGET (Template categories with 0 actuals)
    print("Seeding Clean Budget...")
    budget = {
        "project_id": project_id,
        "planned_budget": 10000000.0, # 1 Crore INR
        "currency": "INR",
        "categories": [
            {"name": "Labor", "planned": 3000000.0, "actual_to_date": 0.0, "committed": 0.0},
            {"name": "Materials", "planned": 4000000.0, "actual_to_date": 0.0, "committed": 0.0},
            {"name": "Equipment", "planned": 2000000.0, "actual_to_date": 0.0, "committed": 0.0},
            {"name": "Permits & Safety", "planned": 1000000.0, "actual_to_date": 0.0, "committed": 0.0}
        ],
        "cost_entries": []
    }
    db.budget_entries.insert_one(budget)

    # 6. EMPTY LABOR, INCIDENTS, DECISIONS (Ready to be populated manually)
    print("Initializing empty tables for manual input...")
    # MongoDB creates collections on insert, so dropping them is enough. No need to insert empty lists.
    
    print("\nDatabase cleaned and template project seeded successfully!")
    print("You can log in as 'admin' / 'admin123' and start entering data manually!")

if __name__ == "__main__":
    seed_clean_db()
