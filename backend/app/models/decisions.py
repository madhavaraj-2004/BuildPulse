from pydantic import BaseModel, Field, BeforeValidator
from typing import Optional, List, Annotated

PyObjectId = Annotated[str, BeforeValidator(str)]

class DecisionImpact(BaseModel):
    cost_delta: float
    timeline_delta_days: int
    phases_affected: List[str] = Field(default_factory=list)

class DecisionBase(BaseModel):
    project_id: str
    date: str
    type: str = Field(..., pattern="^(design_change|budget_approval|contractor_change|delay_mitigation|other)$")
    title: str
    description: str
    impact: DecisionImpact
    approved_by: str
    attachments: List[str] = Field(default_factory=list)
    tags: List[str] = Field(default_factory=list)
    created_by: str

class DecisionCreate(BaseModel):
    type: str = Field(..., pattern="^(design_change|budget_approval|contractor_change|delay_mitigation|other)$")
    title: str
    description: str
    impact: DecisionImpact
    approved_by: str
    attachments: List[str] = Field(default_factory=list)
    tags: List[str] = Field(default_factory=list)

class DecisionResponse(DecisionBase):
    id: PyObjectId = Field(alias="_id")

    class Config:
        populate_by_name = True
