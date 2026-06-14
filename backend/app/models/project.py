from pydantic import BaseModel, Field, BeforeValidator
from typing import Optional, List, Annotated
from datetime import date

PyObjectId = Annotated[str, BeforeValidator(str)]

class Phase(BaseModel):
    id: str
    name: str
    completion: int = Field(..., ge=0, le=100)
    planned_end: str
    actual_end: Optional[str] = None
    status: str = Field("pending", pattern="^(pending|in_progress|completed|completed_late|delayed)$")

class DailyLog(BaseModel):
    date: str
    work_done: str
    completion_delta: float
    reported_by: str
    photos: List[str] = Field(default_factory=list)

class Milestone(BaseModel):
    id: str
    name: str
    planned_date: str
    actual_date: Optional[str] = None
    status: str = Field("pending", pattern="^(pending|completed|delayed)$")

class ProjectBase(BaseModel):
    name: str
    client: str
    start_date: str
    planned_end_date: str
    revised_end_date: Optional[str] = None
    status: str = Field("active", pattern="^(active|completed|on_hold)$")
    overall_completion: int = Field(0, ge=0, le=100)
    phases: List[Phase] = Field(default_factory=list)
    daily_logs: List[DailyLog] = Field(default_factory=list)
    milestones: List[Milestone] = Field(default_factory=list)

class ProjectCreate(ProjectBase):
    pass

class ProjectResponse(ProjectBase):
    id: PyObjectId = Field(alias="_id")

    class Config:
        populate_by_name = True

class DailyLogCreate(BaseModel):
    work_done: str
    completion_delta: float
    photos: List[str] = Field(default_factory=list)

class MilestoneUpdate(BaseModel):
    actual_date: Optional[str] = None
    status: str
