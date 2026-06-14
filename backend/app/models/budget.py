from pydantic import BaseModel, Field, BeforeValidator
from typing import Optional, List, Annotated

PyObjectId = Annotated[str, BeforeValidator(str)]

class BudgetCategory(BaseModel):
    name: str
    planned: float
    actual_to_date: float = 0.0
    committed: float = 0.0

class CostEntry(BaseModel):
    date: str
    category: str
    description: str
    amount: float
    invoice_no: str
    approved_by: str

class BudgetBase(BaseModel):
    project_id: str
    planned_budget: float
    currency: str = "INR"
    categories: List[BudgetCategory] = Field(default_factory=list)
    cost_entries: List[CostEntry] = Field(default_factory=list)

class BudgetCreate(BudgetBase):
    pass

class BudgetResponse(BudgetBase):
    id: PyObjectId = Field(alias="_id")

    class Config:
        populate_by_name = True

class CostEntryCreate(BaseModel):
    category: str
    description: str
    amount: float
    invoice_no: str

class BudgetCategoryUpdate(BaseModel):
    name: str
    planned: float

class BudgetUpdate(BaseModel):
    planned_budget: float
    categories: List[BudgetCategoryUpdate]
