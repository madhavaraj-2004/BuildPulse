from motor.motor_asyncio import AsyncIOMotorClient
from app.config import settings
import logging

logger = logging.getLogger(__name__)

client = AsyncIOMotorClient(settings.MONGO_URL)
db = client[settings.DB_NAME]

async def check_db_connection():
    try:
        # Check connection by running client.server_info()
        await client.server_info()
        logger.info("Successfully connected to MongoDB!")
        return True
    except Exception as e:
        logger.error(f"Failed to connect to MongoDB: {e}")
        return False
