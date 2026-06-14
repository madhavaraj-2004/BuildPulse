from fastapi import APIRouter, HTTPException, Depends, status
from bson import ObjectId
from typing import List, Dict
from datetime import datetime, timedelta
from app.database import db
from app.models.labor import LaborAttendanceResponse, DailyAttendanceSubmit, LaborTeam
from app.auth.utils import RoleChecker, get_current_user

router = APIRouter(prefix="/labor", tags=["labor"])

def compute_productivity(planned: int, present: int, tasks: List[str]) -> float:
    if planned <= 0:
        return 0.0
    attendance_rate = present / planned
    # Productivity formula:
    # productivity_score = (tasks_completed_weight / planned_tasks_weight) * (attendance_rate ^ 0.5)
    tasks_completed_weight = min(1.0, len(tasks) * 0.5) if tasks else 0.4
    planned_tasks_weight = 1.0
    
    score = (tasks_completed_weight / planned_tasks_weight) * (attendance_rate ** 0.5)
    return round(float(score), 2)

@router.post("/{project_id}/attendance", response_model=LaborAttendanceResponse)
async def submit_attendance(
    project_id: str,
    attendance_in: DailyAttendanceSubmit,
    current_user: dict = Depends(RoleChecker(["admin", "project_manager", "site_engineer"]))
):
    # Construct complete document
    date_str = datetime.now().strftime("%Y-%m-%d")
    
    # Process teams to compute attendance rate and productivity score
    processed_teams = []
    for team in attendance_in.teams:
        rate = team.present_headcount / team.planned_headcount if team.planned_headcount > 0 else 0.0
        prod = compute_productivity(team.planned_headcount, team.present_headcount, team.tasks_completed)
        
        processed_teams.append({
            "team_id": team.team_id,
            "team_name": team.team_name,
            "supervisor": team.supervisor,
            "planned_headcount": team.planned_headcount,
            "present_headcount": team.present_headcount,
            "attendance_rate": round(rate, 2),
            "productivity_score": prod,
            "tasks_completed": team.tasks_completed,
            "overtime_hours": team.overtime_hours
        })
        
    doc = {
        "project_id": project_id,
        "date": date_str,
        "teams": processed_teams
    }
    
    # Check if attendance exists for this date, if so overwrite, else insert
    existing = await db.labor.find_one({"project_id": project_id, "date": date_str})
    if existing:
        result = await db.labor.find_one_and_update(
            {"_id": existing["_id"]},
            {"$set": {"teams": processed_teams}},
            return_document=True
        )
    else:
        res = await db.labor.insert_one(doc)
        result = doc
        result["_id"] = res.inserted_id
        
    return result

@router.get("/{project_id}/summary")
async def get_labor_summary(
    project_id: str,
    current_user: dict = Depends(get_current_user)
):
    # Find latest entry
    latest_entry = await db.labor.find_one(
        {"project_id": project_id},
        sort=[("date", -1)]
    )
    
    if not latest_entry:
        return {
            "date": None,
            "total_planned": 0,
            "total_present": 0,
            "attendance_rate": 0.0,
            "average_productivity": 0.0,
            "total_overtime": 0.0
        }
        
    teams = latest_entry.get("teams", [])
    total_planned = sum(t.get("planned_headcount", 0) for t in teams)
    total_present = sum(t.get("present_headcount", 0) for t in teams)
    attendance_rate = total_present / total_planned if total_planned > 0 else 0.0
    
    prod_sum = sum(t.get("productivity_score", 0.0) for t in teams)
    avg_prod = prod_sum / len(teams) if teams else 0.0
    
    total_ot = sum(t.get("overtime_hours", 0.0) for t in teams)
    
    return {
        "date": latest_entry["date"],
        "total_planned": total_planned,
        "total_present": total_present,
        "attendance_rate": round(attendance_rate, 2),
        "average_productivity": round(avg_prod, 2),
        "total_overtime": round(total_ot, 1)
    }

@router.get("/{project_id}/teams")
async def get_teams_ranking(
    project_id: str,
    current_user: dict = Depends(get_current_user)
):
    # Fetch all records to construct historical team average stats
    cursor = db.labor.find({"project_id": project_id})
    records = await cursor.to_list(length=1000)
    
    team_stats = {}
    for r in records:
        for t in r.get("teams", []):
            tid = t["team_id"]
            if tid not in team_stats:
                team_stats[tid] = {
                    "team_name": t["team_name"],
                    "supervisor": t["supervisor"],
                    "planned_total": 0,
                    "present_total": 0,
                    "prod_sum": 0.0,
                    "count": 0,
                    "streak_absent_days": 0
                }
            team_stats[tid]["planned_total"] += t.get("planned_headcount", 0)
            team_stats[tid]["present_total"] += t.get("present_headcount", 0)
            team_stats[tid]["prod_sum"] += t.get("productivity_score", 0.0)
            team_stats[tid]["count"] += 1
            
    # Sort last 5 entries to compute attendance streak alerts
    # Alerts panel: teams below 70% attendance for 3+ consecutive days
    # Let's get the historical list sorted by date descending
    records_sorted = sorted(records, key=lambda x: x["date"], reverse=True)
    alerts = []
    
    for tid, stats in team_stats.items():
        consecutive_low = 0
        for r in records_sorted:
            team_found = False
            for t in r.get("teams", []):
                if t["team_id"] == tid:
                    team_found = True
                    rate = t.get("attendance_rate", 1.0)
                    if rate < 0.70:
                        consecutive_low += 1
                    else:
                        # Break streak
                        break
            # If team not in daily attendance, count it as absent/unplanned?
            if not team_found:
                break
            if consecutive_low >= 3:
                break
                
        stats["attendance_streak_alert"] = consecutive_low >= 3
        stats["avg_attendance_rate"] = round(stats["present_total"] / stats["planned_total"], 2) if stats["planned_total"] > 0 else 0.0
        stats["avg_productivity_score"] = round(stats["prod_sum"] / stats["count"], 2) if stats["count"] > 0 else 0.0
        
        if stats["attendance_streak_alert"]:
            alerts.append({
                "team_id": tid,
                "team_name": stats["team_name"],
                "supervisor": stats["supervisor"],
                "alert": f"Below 70% attendance for {consecutive_low} consecutive days"
            })
            
    # Rank teams by avg productivity score descending
    ranked_teams = list(team_stats.values())
    ranked_teams.sort(key=lambda x: x["avg_productivity_score"], reverse=True)
    
    return {
        "leaderboard": ranked_teams,
        "alerts": alerts
    }

@router.get("/{project_id}/trends")
async def get_trends(
    project_id: str,
    current_user: dict = Depends(get_current_user)
):
    # Fetch last 30 daily logs
    cursor = db.labor.find({"project_id": project_id}).sort("date", -1).limit(30)
    records = await cursor.to_list(length=30)
    records.reverse() # chronologically ascending
    
    trends = []
    for r in records:
        teams = r.get("teams", [])
        total_planned = sum(t.get("planned_headcount", 0) for t in teams)
        total_present = sum(t.get("present_headcount", 0) for t in teams)
        rate = total_present / total_planned if total_planned > 0 else 0.0
        prod_sum = sum(t.get("productivity_score", 0.0) for t in teams)
        avg_prod = prod_sum / len(teams) if teams else 0.0
        
        trends.append({
            "date": r["date"],
            "attendance_rate": round(rate, 2),
            "productivity_score": round(avg_prod, 2)
        })
    return trends
