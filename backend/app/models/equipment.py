from pydantic import BaseModel, Field, BeforeValidator
from typing import Optional, List, Annotated

PyObjectId = Annotated[str, BeforeValidator(str)]

class EquipmentDailyLog(BaseModel):
    date: str
    hours_used: float
    operator: str
    notes: Optional[str] = None

class EquipmentBase(BaseModel):
    project_id: str
    equipment_id: str
    name: str
    type: str = Field(..., pattern="^(crane|excavator|mixer|dumper|loader|other)$")
    engine_hours_total: float
    engine_hours_since_service: float
    service_interval_hours: float = 100.0
    last_service_date: str
    status: str = Field("operational", pattern="^(operational|in_repair|idle)$")
    daily_logs: List[EquipmentDailyLog] = Field(default_factory=list)
    maintenance_alerts: List[str] = Field(default_factory=list)

class EquipmentCreate(EquipmentBase):
    pass

class EquipmentResponse(EquipmentBase):
    id: PyObjectId = Field(alias="_id")

    class Config:
        populate_by_name = True

class EquipmentDailyLogCreate(BaseModel):
    hours_used: float
    operator: str
    notes: Optional[str] = None
    status: Optional[str] = None # optionally update status (operational/in_repair/idle)
