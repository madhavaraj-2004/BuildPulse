import os
import sys
# Set up path to import app if needed
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import uvicorn
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from app.config import settings
from app.database import check_db_connection
from app.ml.delay_model import load_models
from app.ml.cost_model import load_model

# Import routers
from app.auth.router import router as auth_router
from app.routers.projects import router as projects_router
from app.routers.materials import router as materials_router
from app.routers.labor import router as labor_router
from app.routers.equipment import router as equipment_router
from app.routers.budget import router as budget_router
from app.routers.safety import router as safety_router
from app.routers.decisions import router as decisions_router
from app.routers.delay import router as delay_router
from app.routers.advisor import router as advisor_router
from app.routers.dashboard import router as dashboard_router

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup actions
    print("Starting SCIP Backend...")
    # Check DB Connection
    await check_db_connection()
    # Trigger model training or check
    print("Verifying machine learning models...")
    load_models()
    load_model()
    yield
    # Shutdown actions
    print("Shutting down SCIP Backend...")

app = FastAPI(
    title="Smart Construction Intelligence Platform (SCIP) API",
    description="Backend API for construction progress, budget tracking, safety incidents, decision memory, and AI advice",
    version="1.0.0",
    lifespan=lifespan
)

# Set up CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # In production, restrict this to the frontend origin
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register routers
app.include_router(auth_router, prefix="/api")
app.include_router(projects_router, prefix="/api")
app.include_router(materials_router, prefix="/api")
app.include_router(labor_router, prefix="/api")
app.include_router(equipment_router, prefix="/api")
app.include_router(budget_router, prefix="/api")
app.include_router(safety_router, prefix="/api")
app.include_router(decisions_router, prefix="/api")
app.include_router(delay_router, prefix="/api")
app.include_router(advisor_router, prefix="/api")
app.include_router(dashboard_router, prefix="/api")

@app.get("/health")
async def health_check():
    return {
        "status": "healthy",
        "timestamp": uvicorn.__version__
    }

if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
