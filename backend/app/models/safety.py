from pydantic import BaseModel, Field, BeforeValidator
from typing import Optional, List, Annotated

PyObjectId = Annotated[str, BeforeValidator(str)]

class IncidentBase(BaseModel):
    project_id: str
    date: str
    reported_by: str
    type: str = Field(..., pattern="^(ppe_violation|slip_trip|equipment_hazard|near_miss|injury|other)$")
    severity: str = Field(..., pattern="^(low|medium|high|critical)$")
    description: str
    location: str
    photo_urls: List[str] = Field(default_factory=list)
    status: str = Field("open", pattern="^(open|resolved)$")
    corrective_action: Optional[str] = None
    resolved_at: Optional[str] = None

class IncidentCreate(BaseModel):
    type: str = Field(..., pattern="^(ppe_violation|slip_trip|equipment_hazard|near_miss|injury|other)$")
    severity: str = Field(..., pattern="^(low|medium|high|critical)$")
    description: str
    location: str
    photo_urls: List[str] = Field(default_factory=list)

class IncidentResponse(IncidentBase):
    id: PyObjectId = Field(alias="_id")

    class Config:
        populate_by_name = True

class IncidentResolve(BaseModel):
    corrective_action: str
