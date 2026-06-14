from pydantic import BaseModel, Field, BeforeValidator
from typing import Optional, List, Annotated

PyObjectId = Annotated[str, BeforeValidator(str)]

class LaborTeam(BaseModel):
    team_id: str
    team_name: str
    supervisor: str
    planned_headcount: int
    present_headcount: int
    attendance_rate: float
    productivity_score: float
    tasks_completed: List[str] = Field(default_factory=list)
    overtime_hours: float = 0.0

class LaborAttendanceBase(BaseModel):
    project_id: str
    date: str
    teams: List[LaborTeam] = Field(default_factory=list)

class LaborAttendanceCreate(LaborAttendanceBase):
    pass

class LaborAttendanceResponse(LaborAttendanceBase):
    id: PyObjectId = Field(alias="_id")

    class Config:
        populate_by_name = True

class DailyAttendanceSubmit(BaseModel):
    teams: List[LaborTeam]
