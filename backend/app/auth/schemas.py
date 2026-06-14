from pydantic import BaseModel, Field
from typing import Optional

class UserRegister(BaseModel):
    username: str = Field(..., min_length=3, max_length=50)
    password: str = Field(..., min_length=6)
    full_name: str
    role: str = Field("site_engineer", pattern="^(admin|project_manager|site_engineer|storekeeper|safety_officer)$")

class UserLogin(BaseModel):
    username: str
    password: str

class Token(BaseModel):
    access_token: str
    token_type: str
    role: str
    username: str
    full_name: str

class UserResponse(BaseModel):
    username: str
    full_name: str
    role: str
