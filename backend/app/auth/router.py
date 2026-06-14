from datetime import timedelta
from fastapi import APIRouter, HTTPException, status, Depends
from app.auth.schemas import UserRegister, UserLogin, Token, UserResponse
from app.auth.utils import get_password_hash, verify_password, create_access_token
from app.database import db

router = APIRouter(prefix="/auth", tags=["authentication"])

@router.post("/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
async def register(user_in: UserRegister):
    # Check if user already exists
    existing_user = await db.users.find_one({"username": user_in.username})
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Username already registered"
        )
    
    hashed_password = get_password_hash(user_in.password)
    user_doc = {
        "username": user_in.username,
        "hashed_password": hashed_password,
        "full_name": user_in.full_name,
        "role": user_in.role
    }
    
    await db.users.insert_one(user_doc)
    return UserResponse(
        username=user_in.username,
        full_name=user_in.full_name,
        role=user_in.role
    )

@router.post("/login", response_model=Token)
async def login(credentials: UserLogin):
    user = await db.users.find_one({"username": credentials.username})
    if not user or not verify_password(credentials.password, user["hashed_password"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password"
        )
    
    access_token = create_access_token(data={"sub": user["username"]})
    return Token(
        access_token=access_token,
        token_type="bearer",
        role=user["role"],
        username=user["username"],
        full_name=user["full_name"]
    )
