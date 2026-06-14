from pydantic import BaseModel, Field, BeforeValidator
from typing import Optional, List, Annotated

PyObjectId = Annotated[str, BeforeValidator(str)]

class LastDelivery(BaseModel):
    date: str
    quantity: float
    supplier: str

class MaterialTransaction(BaseModel):
    date: str
    type: str = Field(..., pattern="^(consumed|received)$")
    qty: float
    logged_by: str

class MaterialBase(BaseModel):
    project_id: str
    name: str
    unit: str
    current_stock: float
    minimum_threshold: float
    daily_consumption_avg: float
    last_delivery: Optional[LastDelivery] = None
    forecasted_stockout_date: Optional[str] = None
    transactions: List[MaterialTransaction] = Field(default_factory=list)
    anomaly_flags: List[str] = Field(default_factory=list)

class MaterialCreate(MaterialBase):
    pass

class MaterialResponse(MaterialBase):
    id: PyObjectId = Field(alias="_id")

    class Config:
        populate_by_name = True

class TransactionCreate(BaseModel):
    type: str = Field(..., pattern="^(consumed|received)$")
    qty: float
