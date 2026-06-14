import os
import sys
import asyncio
from datetime import datetime, timedelta
import random
from pymongo import MongoClient
from passlib.context import CryptContext

# Set up path to import config if needed
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from app.config import settings

# Setup direct PyMongo client for synchronous seeding convenience
MONGO_URL = settings.MONGO_URL
DB_NAME = settings.DB_NAME

print(f"Connecting to MongoDB at {MONGO_URL} for seeding...")
client = MongoClient(MONGO_URL)
db = client[DB_NAME]

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

def hash_pw(pw):
    return pwd_context.hash(pw)

def seed_db():
    print("Dropping existing collections...")
    collections_to_drop = [
        "users", "projects", "labor", "materials", 
        "equipment_logs", "incidents", "decisions", "budget_entries"
    ]
    for col in collections_to_drop:
        db[col].drop()

    # 1. SEED USERS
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

    # 2. SEED PROJECTS
    print("Seeding Projects...")
    today = datetime.now()
    t_minus_90 = today - timedelta(days=90)
    t_minus_60 = today - timedelta(days=60)
    t_minus_30 = today - timedelta(days=30)
    t_plus_30 = today + timedelta(days=30)
    t_plus_60 = today + timedelta(days=60)
    t_plus_120 = today + timedelta(days=120)

    # Project 1: Tower A – Phase 2 (Delayed / behind schedule)
    project_1 = {
        "name": "Tower A – Phase 2",
        "client": "Sunrise Builders Ltd",
        "start_date": t_minus_90.strftime("%Y-%m-%d"),
        "planned_end_date": t_plus_60.strftime("%Y-%m-%d"),
        "revised_end_date": (t_plus_60 + timedelta(days=9)).strftime("%Y-%m-%d"),
        "status": "active",
        "overall_completion": 54,
        "phases": [
            {
                "id": "phase-foundation",
                "name": "Foundation",
                "completion": 100,
                "planned_end": t_minus_60.strftime("%Y-%m-%d"),
                "actual_end": (t_minus_60 + timedelta(days=5)).strftime("%Y-%m-%d"),
                "status": "completed_late"
            },
            {
                "id": "phase-structure",
                "name": "Superstructure Structure",
                "completion": 65,
                "planned_end": t_plus_15.strftime("%Y-%m-%d") if 't_plus_15' in locals() else (today + timedelta(days=15)).strftime("%Y-%m-%d"),
                "actual_end": None,
                "status": "delayed"
            },
            {
                "id": "phase-finishing",
                "name": "Finishing Work",
                "completion": 10,
                "planned_end": t_plus_60.strftime("%Y-%m-%d"),
                "actual_end": None,
                "status": "pending"
            }
        ],
        "daily_logs": [], # Filled below
        "milestones": [
            {
                "id": "m1-fnd",
                "name": "Foundation Slab Poured",
                "planned_date": t_minus_60.strftime("%Y-%m-%d"),
                "actual_date": (t_minus_60 + timedelta(days=5)).strftime("%Y-%m-%d"),
                "status": "completed"
            },
            {
                "id": "m1-str",
                "name": "Structure Topping Out",
                "planned_date": t_minus_10.strftime("%Y-%m-%d") if 't_minus_10' in locals() else (today - timedelta(days=10)).strftime("%Y-%m-%d"),
                "actual_date": None,
                "status": "delayed"
            },
            {
                "id": "m1-cmp",
                "name": "Handover",
                "planned_date": t_plus_60.strftime("%Y-%m-%d"),
                "actual_date": None,
                "status": "pending"
            }
        ]
    }

    # Project 2: Tower B – Phase 1 (On-track)
    project_2 = {
        "name": "Tower B – Phase 1",
        "client": "Highrise Realty Corp",
        "start_date": t_minus_30.strftime("%Y-%m-%d"),
        "planned_end_date": t_plus_120.strftime("%Y-%m-%d"),
        "revised_end_date": None,
        "status": "active",
        "overall_completion": 25,
        "phases": [
            {
                "id": "phase-excavation",
                "name": "Excavation & Shoring",
                "completion": 100,
                "planned_end": t_minus_5.strftime("%Y-%m-%d") if 't_minus_5' in locals() else (today - timedelta(days=5)).strftime("%Y-%m-%d"),
                "actual_end": (t_minus_5.strftime("%Y-%m-%d") if 't_minus_5' in locals() else (today - timedelta(days=5)).strftime("%Y-%m-%d")),
                "status": "completed"
            },
            {
                "id": "phase-foundation",
                "name": "Substructure Foundation",
                "completion": 30,
                "planned_end": t_plus_30.strftime("%Y-%m-%d"),
                "actual_end": None,
                "status": "in_progress"
            },
            {
                "id": "phase-structure",
                "name": "RCC Structure",
                "completion": 0,
                "planned_end": t_plus_120.strftime("%Y-%m-%d"),
                "actual_end": None,
                "status": "pending"
            }
        ],
        "daily_logs": [],
        "milestones": [
            {
                "id": "m2-exc",
                "name": "Excavation Complete",
                "planned_date": t_minus_5.strftime("%Y-%m-%d") if 't_minus_5' in locals() else (today - timedelta(days=5)).strftime("%Y-%m-%d"),
                "actual_date": (t_minus_5.strftime("%Y-%m-%d") if 't_minus_5' in locals() else (today - timedelta(days=5)).strftime("%Y-%m-%d")),
                "status": "completed"
            },
            {
                "id": "m2-fnd",
                "name": "Foundation Completion",
                "planned_date": t_plus_30.strftime("%Y-%m-%d"),
                "actual_date": None,
                "status": "pending"
            }
        ]
    }

    p1_id = str(db.projects.insert_one(project_1).inserted_id)
    p2_id = str(db.projects.insert_one(project_2).inserted_id)

    # 3. SEED 90 DAYS OF DAILY LOGS FOR PROJECTS
    print("Seeding Daily Logs...")
    logs_p1 = []
    logs_p2 = []
    
    # Fill daily logs
    for day_offset in range(90):
        log_date = (t_minus_90 + timedelta(days=day_offset))
        if log_date > today:
            break
        
        # P1 Logs (delayed, slower progression)
        delta_p1 = random.uniform(0.3, 0.8)
        if 40 <= day_offset <= 50: # simulate cement strike delay
            delta_p1 = random.uniform(0.0, 0.1)
            work_p1 = "Stalled/limited work due to supply shortage of cement bags"
        else:
            work_p1 = f"Poured RCC columns & slab reinforcement on Floor {int(day_offset / 12) + 1}"
            
        logs_p1.append({
            "date": log_date.strftime("%Y-%m-%d"),
            "work_done": work_p1,
            "completion_delta": round(delta_p1, 2),
            "reported_by": "engineer_user",
            "photos": []
        })

    for day_offset in range(30):
        log_date = (t_minus_30 + timedelta(days=day_offset))
        if log_date > today:
            break
            
        delta_p2 = random.uniform(0.6, 1.1)
        logs_p2.append({
            "date": log_date.strftime("%Y-%m-%d"),
            "work_done": f"Excavation & subgrade soil compaction. Shoring pile installation.",
            "completion_delta": round(delta_p2, 2),
            "reported_by": "engineer_user",
            "photos": []
        })
        
    db.projects.update_one({"_id": db.projects.find_one({"name": "Tower A – Phase 2"})["_id"]}, {"$set": {"daily_logs": logs_p1}})
    db.projects.update_one({"_id": db.projects.find_one({"name": "Tower B – Phase 1"})["_id"]}, {"$set": {"daily_logs": logs_p2}})

    # 4. SEED MATERIALS (8 Types)
    print("Seeding Materials...")
    materials_data = [
        # Project 1 Materials
        {
            "project_id": p1_id,
            "name": "Cement OPC 53",
            "unit": "bags",
            "current_stock": 420,
            "minimum_threshold": 800,
            "daily_consumption_avg": 75,
            "last_delivery": { "date": (today - timedelta(days=3)).strftime("%Y-%m-%d"), "quantity": 500, "supplier": "RajCement Co" },
            "forecasted_stockout_date": (today + timedelta(days=5)).strftime("%Y-%m-%d"),
            "transactions": [
                { "date": (today - timedelta(days=2)).strftime("%Y-%m-%d"), "type": "consumed", "qty": 80, "logged_by": "store_user" },
                { "date": (today - timedelta(days=1)).strftime("%Y-%m-%d"), "type": "consumed", "qty": 78, "logged_by": "store_user" },
                { "date": today.strftime("%Y-%m-%d"), "type": "consumed", "qty": 85, "logged_by": "store_user" },
            ],
            "anomaly_flags": ["LOW_STOCK"]
        },
        {
            "project_id": p1_id,
            "name": "Steel Rebars 12mm",
            "unit": "metric_tons",
            "current_stock": 18.5,
            "minimum_threshold": 10.0,
            "daily_consumption_avg": 1.2,
            "last_delivery": { "date": (today - timedelta(days=10)).strftime("%Y-%m-%d"), "quantity": 25, "supplier": "Tata Steel" },
            "forecasted_stockout_date": (today + timedelta(days=15)).strftime("%Y-%m-%d"),
            "transactions": [
                { "date": today.strftime("%Y-%m-%d"), "type": "consumed", "qty": 1.5, "logged_by": "store_user" }
            ],
            "anomaly_flags": []
        },
        {
            "project_id": p1_id,
            "name": "Ready Mix Concrete M25",
            "unit": "cu_m",
            "current_stock": 45,
            "minimum_threshold": 40,
            "daily_consumption_avg": 20,
            "last_delivery": { "date": (today - timedelta(days=1)).strftime("%Y-%m-%d"), "quantity": 60, "supplier": "Ultratech RMC" },
            "forecasted_stockout_date": (today + timedelta(days=2)).strftime("%Y-%m-%d"),
            "transactions": [
                { "date": today.strftime("%Y-%m-%d"), "type": "consumed", "qty": 35, "logged_by": "store_user" }
            ],
            "anomaly_flags": ["EXCESS_CONSUMPTION"] # consumed 35 vs 20 avg
        },
        {
            "project_id": p1_id,
            "name": "River Sand",
            "unit": "brass",
            "current_stock": 15,
            "minimum_threshold": 50,
            "daily_consumption_avg": 8,
            "last_delivery": { "date": (today - timedelta(days=15)).strftime("%Y-%m-%d"), "quantity": 100, "supplier": "Local Supplier" },
            "forecasted_stockout_date": (today + timedelta(days=1)).strftime("%Y-%m-%d"),
            "transactions": [
                { "date": today.strftime("%Y-%m-%d"), "type": "consumed", "qty": 2, "logged_by": "store_user" }
            ],
            "anomaly_flags": ["UNEXPECTED_LOW_USE", "LOW_STOCK"] # Consumed only 2 vs 8 avg, and stock low
        },
        # Project 2 Materials
        {
            "project_id": p2_id,
            "name": "Cement OPC 53",
            "unit": "bags",
            "current_stock": 1500,
            "minimum_threshold": 500,
            "daily_consumption_avg": 50,
            "last_delivery": { "date": (today - timedelta(days=1)).strftime("%Y-%m-%d"), "quantity": 1000, "supplier": "RajCement Co" },
            "forecasted_stockout_date": (today + timedelta(days=30)).strftime("%Y-%m-%d"),
            "transactions": [
                { "date": today.strftime("%Y-%m-%d"), "type": "consumed", "qty": 45, "logged_by": "store_user" }
            ],
            "anomaly_flags": []
        },
        {
            "project_id": p2_id,
            "name": "Shoring Piles",
            "unit": "pieces",
            "current_stock": 180,
            "minimum_threshold": 100,
            "daily_consumption_avg": 12,
            "last_delivery": { "date": (today - timedelta(days=5)).strftime("%Y-%m-%d"), "quantity": 200, "supplier": "SteelPiles Inc" },
            "forecasted_stockout_date": (today + timedelta(days=15)).strftime("%Y-%m-%d"),
            "transactions": [
                { "date": today.strftime("%Y-%m-%d"), "type": "consumed", "qty": 14, "logged_by": "store_user" }
            ],
            "anomaly_flags": []
        },
        {
            "project_id": p2_id,
            "name": "Bricks Class A",
            "unit": "pieces",
            "current_stock": 12000,
            "minimum_threshold": 5000,
            "daily_consumption_avg": 400,
            "last_delivery": { "date": (today - timedelta(days=20)).strftime("%Y-%m-%d"), "quantity": 20000, "supplier": "ClayBricks Co" },
            "forecasted_stockout_date": (today + timedelta(days=18)).strftime("%Y-%m-%d"),
            "transactions": [
                { "date": today.strftime("%Y-%m-%d"), "type": "consumed", "qty": 380, "logged_by": "store_user" }
            ],
            "anomaly_flags": []
        },
        {
            "project_id": p2_id,
            "name": "Aggregates 20mm",
            "unit": "brass",
            "current_stock": 80,
            "minimum_threshold": 30,
            "daily_consumption_avg": 5,
            "last_delivery": { "date": (today - timedelta(days=12)).strftime("%Y-%m-%d"), "quantity": 100, "supplier": "Quarry King" },
            "forecasted_stockout_date": (today + timedelta(days=10)).strftime("%Y-%m-%d"),
            "transactions": [
                { "date": today.strftime("%Y-%m-%d"), "type": "consumed", "qty": 4, "logged_by": "store_user" }
            ],
            "anomaly_flags": []
        }
    ]
    db.materials.insert_many(materials_data)

    # 5. SEED LABOR & ATTENDANCE (5 Teams, 90 days of history for project 1)
    print("Seeding Labor Attendance...")
    teams = [
        # P1 Teams
        {"id": "team-masonry-a", "name": "Masonry Team A", "supervisor": "Rajesh Kumar", "planned": 12},
        {"id": "team-barbending-a", "name": "Barbending Team A", "supervisor": "Satish Yadav", "planned": 10},
        {"id": "team-concreting-a", "name": "Concreting Team A", "supervisor": "Gurpreet Singh", "planned": 15},
        # P2 Teams
        {"id": "team-excavation-b", "name": "Excavation Team B", "supervisor": "Amit Mishra", "planned": 8},
        {"id": "team-piling-b", "name": "Piling Team B", "supervisor": "Dinesh Patil", "planned": 14}
    ]
    
    # We will seed daily attendance for 90 days for P1, and 30 days for P2
    labor_entries = []
    
    for day_offset in range(90):
        log_date = (t_minus_90 + timedelta(days=day_offset))
        if log_date > today:
            break
            
        p1_teams_attendance = []
        for t in teams[:3]:
            # P1 experiences attendance slippage around days 40-50 (concurrency with cement shortages)
            if 40 <= day_offset <= 50 and t["id"] == "team-barbending-a":
                present = random.randint(5, 7) # highly absent
            else:
                present = random.randint(t["planned"] - 3, t["planned"] + 1)
            
            rate = present / t["planned"]
            
            # Productivity formula
            # productivity_score = (tasks_completed_weight / planned_tasks_weight) × (attendance_rate ^ 0.5)
            # Let's mock tasks completed
            tasks_comp = ["RCC Work Floor 7"] if present > 8 else ["Cleaned slab work area"]
            planned_w = 1.0
            actual_w = 0.9 if present > 8 else 0.4
            prod_score = (actual_w / planned_w) * (rate ** 0.5)
            
            p1_teams_attendance.append({
                "team_id": t["id"],
                "team_name": t["name"],
                "supervisor": t["supervisor"],
                "planned_headcount": t["planned"],
                "present_headcount": present,
                "attendance_rate": round(rate, 2),
                "productivity_score": round(prod_score, 2),
                "tasks_completed": tasks_comp,
                "overtime_hours": random.choice([0.0, 1.0, 2.0, 2.5])
            })
            
        labor_entries.append({
            "project_id": p1_id,
            "date": log_date.strftime("%Y-%m-%d"),
            "teams": p1_teams_attendance
        })
        
    for day_offset in range(30):
        log_date = (t_minus_30 + timedelta(days=day_offset))
        if log_date > today:
            break
            
        p2_teams_attendance = []
        for t in teams[3:]:
            present = random.randint(t["planned"] - 1, t["planned"] + 2)
            rate = present / t["planned"]
            prod_score = (1.0) * (rate ** 0.5)
            p2_teams_attendance.append({
                "team_id": t["id"],
                "team_name": t["name"],
                "supervisor": t["supervisor"],
                "planned_headcount": t["planned"],
                "present_headcount": present,
                "attendance_rate": round(rate, 2),
                "productivity_score": round(prod_score, 2),
                "tasks_completed": ["Excavator operation", "Piling reinforcement"],
                "overtime_hours": random.choice([0.0, 1.0])
            })
            
        labor_entries.append({
            "project_id": p2_id,
            "date": log_date.strftime("%Y-%m-%d"),
            "teams": p2_teams_attendance
        })
        
    db.labor.insert_many(labor_entries)

    # 6. SEED EQUIPMENT (3 Units + Logs)
    print("Seeding Equipment Logs...")
    equipment_units = [
        # Crane 1 - Tower A (operational but needs service soon)
        {
            "project_id": p1_id,
            "equipment_id": "crane-01",
            "name": "Tower Crane TC-01",
            "type": "crane",
            "engine_hours_total": 1240.0,
            "engine_hours_since_service": 94.0, # Service interval 100
            "service_interval_hours": 100.0,
            "last_service_date": (today - timedelta(days=35)).strftime("%Y-%m-%d"),
            "status": "operational",
            "daily_logs": [
                {"date": today.strftime("%Y-%m-%d"), "hours_used": 7.5, "operator": "Mohan Singh", "notes": "Minor oil leak observed — flagged"},
                {"date": (today - timedelta(days=1)).strftime("%Y-%m-%d"), "hours_used": 8.0, "operator": "Mohan Singh", "notes": "Working normally"},
                {"date": (today - timedelta(days=2)).strftime("%Y-%m-%d"), "hours_used": 7.0, "operator": "Mohan Singh", "notes": "Working normally"},
            ],
            "maintenance_alerts": ["SERVICE_DUE"]
        },
        # Excavator 1 - Tower B
        {
            "project_id": p2_id,
            "equipment_id": "excavator-02",
            "name": "CAT Hydraulic Excavator 320",
            "type": "excavator",
            "engine_hours_total": 850.0,
            "engine_hours_since_service": 25.0,
            "service_interval_hours": 150.0,
            "last_service_date": (today - timedelta(days=12)).strftime("%Y-%m-%d"),
            "status": "operational",
            "daily_logs": [
                {"date": today.strftime("%Y-%m-%d"), "hours_used": 6.5, "operator": "Vikram Singh", "notes": "Digging foundation trenches"},
            ],
            "maintenance_alerts": []
        },
        # Concrete Mixer - Tower A (In Repair)
        {
            "project_id": p1_id,
            "equipment_id": "mixer-03",
            "name": "Batching Mixer BM-05",
            "type": "mixer",
            "engine_hours_total": 450.0,
            "engine_hours_since_service": 98.0,
            "service_interval_hours": 100.0,
            "last_service_date": (today - timedelta(days=60)).strftime("%Y-%m-%d"),
            "status": "in_repair",
            "daily_logs": [
                {"date": today.strftime("%Y-%m-%d"), "hours_used": 0.0, "operator": "Ram Prasad", "notes": "Hydraulic discharge valve jammed — technician called"},
                {"date": (today - timedelta(days=1)).strftime("%Y-%m-%d"), "hours_used": 2.0, "operator": "Ram Prasad", "notes": "Valve sticking during discharge"}
            ],
            "maintenance_alerts": ["VALVE_JAMMED", "SERVICE_OVERDUE"]
        }
    ]
    db.equipment_logs.insert_many(equipment_units)

    # 7. SEED BUDGETS (~12% overrun on Tower A)
    print("Seeding Budget Entries...")
    budget_entries = [
        # Project 1 Budget (Actuals = ₹38.8M vs Committed = ₹4.2M, Total is ₹45M. Actual+Commit = ₹43M, overrun forecast imminent)
        {
            "project_id": p1_id,
            "planned_budget": 45000000.0,
            "currency": "INR",
            "categories": [
                {"name": "Labor", "planned": 12000000.0, "actual_to_date": 11800000.0, "committed": 1000000.0},
                {"name": "Materials", "planned": 20000000.0, "actual_to_date": 21500000.0, "committed": 2500000.0},
                {"name": "Equipment", "planned": 8000000.0, "actual_to_date": 7200000.0, "committed": 500000.0},
                {"name": "Permits & Safety", "planned": 5000000.0, "actual_to_date": 4800000.0, "committed": 200000.0}
            ],
            "cost_entries": [
                {"date": (today - timedelta(days=1)).strftime("%Y-%m-%d"), "category": "Materials", "description": "Cement delivery – 500 bags", "amount": 250000.0, "invoice_no": "INV-2026-1842", "approved_by": "pm_user"},
                {"date": (today - timedelta(days=5)).strftime("%Y-%m-%d"), "category": "Labor", "description": "Weekly contractor masonry payout", "amount": 450000.0, "invoice_no": "INV-2026-1790", "approved_by": "pm_user"},
                {"date": (today - timedelta(days=12)).strftime("%Y-%m-%d"), "category": "Materials", "description": "Steel rebar bulk shipment", "amount": 1200000.0, "invoice_no": "INV-2026-1534", "approved_by": "admin"}
            ]
        },
        # Project 2 Budget (On track)
        {
            "project_id": p2_id,
            "planned_budget": 35000000.0,
            "currency": "INR",
            "categories": [
                {"name": "Labor", "planned": 9000000.0, "actual_to_date": 2100000.0, "committed": 1500000.0},
                {"name": "Materials", "planned": 16000000.0, "actual_to_date": 4200000.0, "committed": 3000000.0},
                {"name": "Equipment", "planned": 6000000.0, "actual_to_date": 1500000.0, "committed": 1000000.0},
                {"name": "Permits & Safety", "planned": 4000000.0, "actual_to_date": 1200000.0, "committed": 300000.0}
            ],
            "cost_entries": [
                {"date": (today - timedelta(days=4)).strftime("%Y-%m-%d"), "category": "Equipment", "description": "Excavator mobilization fee", "amount": 180000.0, "invoice_no": "INV-2026-0034", "approved_by": "pm_user"}
            ]
        }
    ]
    db.budget_entries.insert_many(budget_entries)

    # 8. SEED SAFETY INCIDENTS (15 Incidents)
    print("Seeding Safety Incidents...")
    incidents = [
        # P1 Incidents
        {
            "project_id": p1_id,
            "date": (today - timedelta(days=2)).strftime("%Y-%m-%d"),
            "reported_by": "safety_user",
            "type": "ppe_violation",
            "severity": "medium",
            "description": "3 workers observed without hard hats on Floor 9 near lift shaft",
            "location": "Tower A – Floor 9",
            "photo_urls": [],
            "status": "open",
            "corrective_action": None,
            "resolved_at": None
        },
        {
            "project_id": p1_id,
            "date": (today - timedelta(days=5)).strftime("%Y-%m-%d"),
            "reported_by": "safety_user",
            "type": "equipment_hazard",
            "severity": "high",
            "description": "Exposed cabling from concrete vibrator machine laying in wet floor area",
            "location": "Tower A – Floor 7",
            "photo_urls": [],
            "status": "resolved",
            "corrective_action": "Cabling wrapped in waterproof sleeve and routed overhead via hooks",
            "resolved_at": (today - timedelta(days=4)).strftime("%Y-%m-%d")
        },
        {
            "project_id": p1_id,
            "date": (today - timedelta(days=12)).strftime("%Y-%m-%d"),
            "reported_by": "safety_user",
            "type": "slip_trip",
            "severity": "low",
            "description": "Wooden planks left in central corridor creating trip hazard",
            "location": "Tower A – Ground Floor Lobby",
            "photo_urls": [],
            "status": "resolved",
            "corrective_action": "Planks relocated to dedicated scrap yard zone",
            "resolved_at": (today - timedelta(days=12)).strftime("%Y-%m-%d")
        },
        {
            "project_id": p1_id,
            "date": (today - timedelta(days=18)).strftime("%Y-%m-%d"),
            "reported_by": "safety_user",
            "type": "ppe_violation",
            "severity": "medium",
            "description": "Scaffolding team working without safety harnesses tethered to life line",
            "location": "Tower A – North Facade Floor 8",
            "photo_urls": [],
            "status": "resolved",
            "corrective_action": "Work stopped until all safety line hooks were secured; safety reminder issued to contractor",
            "resolved_at": (today - timedelta(days=18)).strftime("%Y-%m-%d")
        },
        {
            "project_id": p1_id,
            "date": (today - timedelta(days=25)).strftime("%Y-%m-%d"),
            "reported_by": "safety_user",
            "type": "near_miss",
            "severity": "critical",
            "description": "Wooden spacer block fell from Floor 10, landing 2 meters away from concrete mixer operator",
            "location": "Tower A – Mixing Zone",
            "photo_urls": [],
            "status": "resolved",
            "corrective_action": "Installed safety netting around active floor edges on Floor 9 & 10",
            "resolved_at": (today - timedelta(days=23)).strftime("%Y-%m-%d")
        },
        # General incidents over last 90 days to create safety history
        {
            "project_id": p1_id,
            "date": (today - timedelta(days=40)).strftime("%Y-%m-%d"),
            "reported_by": "safety_user",
            "type": "ppe_violation",
            "severity": "low",
            "description": "Worker using grinder without protective eye goggles",
            "location": "Tower A - Workshop",
            "photo_urls": [],
            "status": "resolved",
            "corrective_action": "Goggles provided immediately, worker cautioned",
            "resolved_at": (today - timedelta(days=40)).strftime("%Y-%m-%d")
        },
        {
            "project_id": p1_id,
            "date": (today - timedelta(days=50)).strftime("%Y-%m-%d"),
            "reported_by": "safety_user",
            "type": "injury",
            "severity": "high",
            "description": "Laborer sustained deep laceration on hand from rebar wire tie",
            "location": "Tower A - Yard",
            "photo_urls": [],
            "status": "resolved",
            "corrective_action": "First aid administered, sent to local clinic. Gloves mandated for all steel binding jobs",
            "resolved_at": (today - timedelta(days=45)).strftime("%Y-%m-%d")
        },
        {
            "project_id": p1_id,
            "date": (today - timedelta(days=62)).strftime("%Y-%m-%d"),
            "reported_by": "safety_user",
            "type": "slip_trip",
            "severity": "medium",
            "description": "Spilled formwork oil on staircase landing causing minor fall",
            "location": "Tower A - Staircase B",
            "photo_urls": [],
            "status": "resolved",
            "corrective_action": "Sawdust applied to absorb oil, stairs cleaned",
            "resolved_at": (today - timedelta(days=62)).strftime("%Y-%m-%d")
        },
        {
            "project_id": p1_id,
            "date": (today - timedelta(days=70)).strftime("%Y-%m-%d"),
            "reported_by": "safety_user",
            "type": "near_miss",
            "severity": "medium",
            "description": "Welding sparks falling onto chemical storage barrels below",
            "location": "Tower A - Fabrication zone",
            "photo_urls": [],
            "status": "resolved",
            "corrective_action": "Chemical storage moved to designated fireproof container 15m away",
            "resolved_at": (today - timedelta(days=70)).strftime("%Y-%m-%d")
        },
        {
            "project_id": p1_id,
            "date": (today - timedelta(days=82)).strftime("%Y-%m-%d"),
            "reported_by": "safety_user",
            "type": "ppe_violation",
            "severity": "medium",
            "description": "Unsupervised welding without flash screen shielding",
            "location": "Tower A - Structural weld zone",
            "photo_urls": [],
            "status": "resolved",
            "corrective_action": "Welding screens erected around structural junctions",
            "resolved_at": (today - timedelta(days=82)).strftime("%Y-%m-%d")
        },
        # P2 Incidents (Safier project)
        {
            "project_id": p2_id,
            "date": (today - timedelta(days=8)).strftime("%Y-%m-%d"),
            "reported_by": "safety_user",
            "type": "ppe_violation",
            "severity": "low",
            "description": "Shoring team supervisor missing safety vest",
            "location": "Tower B - Excavation Site",
            "photo_urls": [],
            "status": "resolved",
            "corrective_action": "Vest replaced immediately from site office",
            "resolved_at": (today - timedelta(days=8)).strftime("%Y-%m-%d")
        },
        {
            "project_id": p2_id,
            "date": (today - timedelta(days=18)).strftime("%Y-%m-%d"),
            "reported_by": "safety_user",
            "type": "equipment_hazard",
            "severity": "medium",
            "description": "Excavator backup alarm found non-functional during morning check",
            "location": "Tower B - Excavation Zone",
            "photo_urls": [],
            "status": "resolved",
            "corrective_action": "Alarm speaker wiring re-soldered by electrician before machinery deployed",
            "resolved_at": (today - timedelta(days=18)).strftime("%Y-%m-%d")
        },
        {
            "project_id": p2_id,
            "date": (today - timedelta(days=22)).strftime("%Y-%m-%d"),
            "reported_by": "safety_user",
            "type": "slip_trip",
            "severity": "low",
            "description": "Slippery mud buildup on access ramp from water pump hose leak",
            "location": "Tower B - Ramp",
            "photo_urls": [],
            "status": "resolved",
            "corrective_action": "Leaky hose section replaced, gravel spread on muddy ramp",
            "resolved_at": (today - timedelta(days=22)).strftime("%Y-%m-%d")
        },
        {
            "project_id": p2_id,
            "date": (today - timedelta(days=28)).strftime("%Y-%m-%d"),
            "reported_by": "safety_user",
            "type": "near_miss",
            "severity": "low",
            "description": "Water pipeline pressure release valve burst during pressure testing",
            "location": "Tower B - Utility trench",
            "photo_urls": [],
            "status": "resolved",
            "corrective_action": "Valve replaced with rating matched equivalent",
            "resolved_at": (today - timedelta(days=28)).strftime("%Y-%m-%d")
        },
        {
            "project_id": p2_id,
            "date": (today - timedelta(days=29)).strftime("%Y-%m-%d"),
            "reported_by": "safety_user",
            "type": "ppe_violation",
            "severity": "medium",
            "description": "Piling operator working in heavy rain without non-slip gloves",
            "location": "Tower B - Rig B",
            "photo_urls": [],
            "status": "open",
            "corrective_action": None,
            "resolved_at": None
        }
    ]
    db.incidents.insert_many(incidents)

    # 9. SEED DECISIONS (20 Records)
    print("Seeding Decision Memory...")
    decisions = [
        # Design changes, timeline shifts, material approvals
        {
            "project_id": p1_id,
            "date": (today - timedelta(days=10)).strftime("%Y-%m-%d"),
            "type": "design_change",
            "title": "Column grid spacing revised from 6m to 7.5m",
            "description": "Structural engineer recommended wider spans to reduce column count on parking floors. This was approved to improve car maneuvering spacing.",
            "impact": {
                "cost_delta": 180000.0,
                "timeline_delta_days": 5,
                "phases_affected": ["phase-structure"]
            },
            "approved_by": "Sunrise Builders Ltd (Client)",
            "attachments": ["drawing_rev_C.pdf"],
            "tags": ["structural", "design", "approved"],
            "created_by": "pm_user"
        },
        {
            "project_id": p1_id,
            "date": (today - timedelta(days=14)).strftime("%Y-%m-%d"),
            "type": "delay_mitigation",
            "title": "Escalation of Masonry Team B attendance issue",
            "description": "Meeting held with contractor regarding high labor absenteeism on Floor 7. Contractor agreed to deploy additional masons starting July 20.",
            "impact": {
                "cost_delta": 0.0,
                "timeline_delta_days": -3,
                "phases_affected": ["phase-structure"]
            },
            "approved_by": "Arjun Sharma (PM)",
            "attachments": ["minutes_meeting_1407.pdf"],
            "tags": ["labor", "contractor", "attendance"],
            "created_by": "pm_user"
        },
        {
            "project_id": p1_id,
            "date": (today - timedelta(days=20)).strftime("%Y-%m-%d"),
            "type": "budget_approval",
            "title": "Emergency procurement of Cement bags from local market",
            "description": "Due to a transport strike slowing primary supplies, an emergency order of 600 cement bags was approved at a 15% price premium to prevent work stoppage.",
            "impact": {
                "cost_delta": 45000.0,
                "timeline_delta_days": 0,
                "phases_affected": ["phase-structure", "phase-finishing"]
            },
            "approved_by": "Vikram Sethi (Admin)",
            "attachments": ["invoice_PO_402.pdf"],
            "tags": ["procurement", "materials", "cement"],
            "created_by": "admin"
        },
        {
            "project_id": p1_id,
            "date": (today - timedelta(days=32)).strftime("%Y-%m-%d"),
            "type": "contractor_change",
            "title": "Replaced plumbing sub-contractor",
            "description": "Terminated contract with AquaFlow Services due to failure to meet quality check standards on mock toilets. Switched to Premier Piping Ltd.",
            "impact": {
                "cost_delta": 120000.0,
                "timeline_delta_days": 7,
                "phases_affected": ["phase-finishing"]
            },
            "approved_by": "Sunrise Builders Ltd (Client)",
            "attachments": ["termination_notice_aquaflow.pdf", "contract_premier_piping.pdf"],
            "tags": ["subcontractor", "finishing", "plumbing"],
            "created_by": "pm_user"
        },
        {
            "project_id": p1_id,
            "date": (today - timedelta(days=45)).strftime("%Y-%m-%d"),
            "type": "design_change",
            "title": "Slab thickness adjustment on Floor 5-8",
            "description": "Thickness of the structural RCC slab was adjusted from 150mm to 160mm in the central core to comply with updated fire rating regulations.",
            "impact": {
                "cost_delta": 250000.0,
                "timeline_delta_days": 3,
                "phases_affected": ["phase-structure"]
            },
            "approved_by": "Local Fire Authority & Structural Lead",
            "attachments": ["fire_rev_drawing_2026.pdf"],
            "tags": ["design", "rcc", "slab", "fire-safety"],
            "created_by": "pm_user"
        },
        # Adding more decisions to total 20 across both projects
        {
            "project_id": p1_id,
            "date": (today - timedelta(days=55)).strftime("%Y-%m-%d"),
            "type": "budget_approval",
            "title": "Approved steel rebars invoice overrun",
            "description": "Steel price index adjustment of 4.5% accepted per contract terms with Tata Steel.",
            "impact": {"cost_delta": 108000.0, "timeline_delta_days": 0, "phases_affected": ["phase-structure"]},
            "approved_by": "admin",
            "attachments": [],
            "tags": ["budget", "materials", "steel"],
            "created_by": "admin"
        },
        {
            "project_id": p1_id,
            "date": (today - timedelta(days=60)).strftime("%Y-%m-%d"),
            "type": "design_change",
            "title": "Electrical riser shaft rerouting",
            "description": "Rerouted riser shafts to clear structural beam intersections discovered on Floor 3.",
            "impact": {"cost_delta": 15000.0, "timeline_delta_days": 1, "phases_affected": ["phase-structure"]},
            "approved_by": "pm_user",
            "attachments": [],
            "tags": ["design", "electrical"],
            "created_by": "pm_user"
        },
        {
            "project_id": p1_id,
            "date": (today - timedelta(days=70)).strftime("%Y-%m-%d"),
            "type": "delay_mitigation",
            "title": "Authorized overtime for foundation casting team",
            "description": "Approved 4 hours overtime per day for 3 days to complete foundation raft pouring before expected monsoon showers.",
            "impact": {"cost_delta": 85000.0, "timeline_delta_days": -2, "phases_affected": ["phase-foundation"]},
            "approved_by": "pm_user",
            "attachments": [],
            "tags": ["labor", "foundation", "overtime"],
            "created_by": "pm_user"
        },
        {
            "project_id": p1_id,
            "date": (today - timedelta(days=80)).strftime("%Y-%m-%d"),
            "type": "budget_approval",
            "title": "Approved excavation machinery extension fee",
            "description": "Additional excavation required due to hard rock sheet encountered at 6m depth.",
            "impact": {"cost_delta": 95000.0, "timeline_delta_days": 4, "phases_affected": ["phase-foundation"]},
            "approved_by": "admin",
            "attachments": [],
            "tags": ["budget", "machinery", "foundation"],
            "created_by": "admin"
        },
        {
            "project_id": p1_id,
            "date": (today - timedelta(days=88)).strftime("%Y-%m-%d"),
            "type": "other",
            "title": "Site office container mobilization",
            "description": "Mobilized modular site office containers and established high speed wireless network link.",
            "impact": {"cost_delta": 300000.0, "timeline_delta_days": 0, "phases_affected": []},
            "approved_by": "admin",
            "attachments": [],
            "tags": ["site-setup"],
            "created_by": "admin"
        },
        # P2 Decisions (Tower B)
        {
            "project_id": p2_id,
            "date": (today - timedelta(days=5)).strftime("%Y-%m-%d"),
            "type": "design_change",
            "title": "Piling design modification due to soil report",
            "description": "Bore logs indicated soft clay up to 8m, requiring extension of piling depth from 12m to 15m to reach bedrock.",
            "impact": {
                "cost_delta": 340000.0,
                "timeline_delta_days": 6,
                "phases_affected": ["phase-foundation"]
            },
            "approved_by": "Highrise Realty Corp (Client)",
            "attachments": ["soil_report_june2026.pdf", "revised_piling_sch.pdf"],
            "tags": ["structural", "soil-mechanics", "piling"],
            "created_by": "pm_user"
        },
        {
            "project_id": p2_id,
            "date": (today - timedelta(days=10)).strftime("%Y-%m-%d"),
            "type": "contractor_change",
            "title": "Appointed piling subcontractor",
            "description": "Awarded sub-contract for foundation piling works to DeepFoundations Ltd after competitive bidding.",
            "impact": {"cost_delta": 4800000.0, "timeline_delta_days": 0, "phases_affected": ["phase-foundation"]},
            "approved_by": "admin",
            "attachments": [],
            "tags": ["subcontractor", "piling", "contract"],
            "created_by": "admin"
        },
        {
            "project_id": p2_id,
            "date": (today - timedelta(days=15)).strftime("%Y-%m-%d"),
            "type": "budget_approval",
            "title": "Excavation permit fee clearance",
            "description": "Approved and cleared civic municipal excavation and utility tracing fee payment.",
            "impact": {"cost_delta": 150000.0, "timeline_delta_days": 0, "phases_affected": ["phase-excavation"]},
            "approved_by": "admin",
            "attachments": [],
            "tags": ["budget", "permits", "excavation"],
            "created_by": "admin"
        },
        {
            "project_id": p2_id,
            "date": (today - timedelta(days=18)).strftime("%Y-%m-%d"),
            "type": "design_change",
            "title": "Municipal water pipe diversion",
            "description": "Relocated a 3-inch municipal feed pipe discovered crossing the north boundary pile line.",
            "impact": {"cost_delta": 85000.0, "timeline_delta_days": 3, "phases_affected": ["phase-excavation"]},
            "approved_by": "Municipal Engineer",
            "attachments": [],
            "tags": ["design", "utility", "piping"],
            "created_by": "pm_user"
        },
        {
            "project_id": p2_id,
            "date": (today - timedelta(days=22)).strftime("%Y-%m-%d"),
            "type": "delay_mitigation",
            "title": "Additional excavator deployed",
            "description": "Authorized hiring of a second excavator for 4 days to accelerate soil disposal after utility pipe delay.",
            "impact": {"cost_delta": 48000.0, "timeline_delta_days": -2, "phases_affected": ["phase-excavation"]},
            "approved_by": "pm_user",
            "attachments": [],
            "tags": ["machinery", "excavation", "timeline"],
            "created_by": "pm_user"
        },
        {
            "project_id": p2_id,
            "date": (today - timedelta(days=25)).strftime("%Y-%m-%d"),
            "type": "budget_approval",
            "title": "Boundary wall safety fencing installation",
            "description": "Approved expenditure for wire fencing and sound absorption screens along residential boundary.",
            "impact": {"cost_delta": 75000.0, "timeline_delta_days": 0, "phases_affected": []},
            "approved_by": "admin",
            "attachments": [],
            "tags": ["budget", "safety", "environmental"],
            "created_by": "admin"
        },
        {
            "project_id": p2_id,
            "date": (today - timedelta(days=27)).strftime("%Y-%m-%d"),
            "type": "other",
            "title": "Soil chemistry test clearance",
            "description": "Obtained lab certificates verifying soil acidity is within limits for sulphate-resistant concrete.",
            "impact": {"cost_delta": 12000.0, "timeline_delta_days": 0, "phases_affected": ["phase-foundation"]},
            "approved_by": "Lead Chemist",
            "attachments": [],
            "tags": ["quality", "soil"],
            "created_by": "pm_user"
        },
        {
            "project_id": p2_id,
            "date": (today - timedelta(days=29)).strftime("%Y-%m-%d"),
            "type": "budget_approval",
            "title": "Cement supplier advance contract",
            "description": "Locked in cement purchase agreement for 5000 bags with RajCement Co to hedge against inflation.",
            "impact": {"cost_delta": 2200000.0, "timeline_delta_days": 0, "phases_affected": ["phase-foundation", "phase-structure"]},
            "approved_by": "admin",
            "attachments": [],
            "tags": ["budget", "materials", "procurement"],
            "created_by": "admin"
        },
        {
            "project_id": p2_id,
            "date": (today - timedelta(days=29)).strftime("%Y-%m-%d"),
            "type": "other",
            "title": "Tree trimming clearance along entry ramp",
            "description": "Cleared branches hanging over construction truck access ramp.",
            "impact": {"cost_delta": 8000.0, "timeline_delta_days": 0, "phases_affected": []},
            "approved_by": "pm_user",
            "attachments": [],
            "tags": ["site-setup"],
            "created_by": "pm_user"
        },
        {
            "project_id": p2_id,
            "date": (today - timedelta(days=30)).strftime("%Y-%m-%d"),
            "type": "other",
            "title": "Survey layout markout confirmation",
            "description": "Total station surveyor finalized structural layout markers for Tower B.",
            "impact": {"cost_delta": 25000.0, "timeline_delta_days": 0, "phases_affected": ["phase-excavation"]},
            "approved_by": "Lead Surveyor",
            "attachments": [],
            "tags": ["survey", "layout"],
            "created_by": "pm_user"
        }
    ]
    
    # Insert decisions
    db.decisions.insert_many(decisions)
    
    # Establish simple text index on decisions title and description for search support
    db.decisions.create_index([("title", "text"), ("description", "text")])

    print("Database seeding completed successfully!")
    client.close()

if __name__ == "__main__":
    seed_db()
