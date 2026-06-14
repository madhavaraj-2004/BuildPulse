import os
import sys
from pymongo import MongoClient

# Set up path to import config
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from app.config import settings

MONGO_URL = settings.MONGO_URL
DB_NAME = settings.DB_NAME

print(f"Connecting to MongoDB at {MONGO_URL} for clearing database...")
client = MongoClient(MONGO_URL)
db = client[DB_NAME]

def clear_db():
    collections_to_clear = [
        "projects", "labor", "materials", 
        "equipment_logs", "incidents", "decisions", "budget_entries"
    ]
    for col in collections_to_clear:
        print(f"Dropping collection: {col}")
        db[col].drop()
        
    print("\nDatabase cleared completely. Only user login records preserved.")

if __name__ == "__main__":
    clear_db()
