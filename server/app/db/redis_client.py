import redis.asyncio as redis
from app.core.config import settings

class RedisClient:
    def __init__(self):
        self.client: redis.Redis | None = None

    async def connect(self):
        self.client = redis.from_url(
            f"redis://{settings.REDIS_HOST}:{settings.REDIS_PORT}/0",
            encoding="utf-8",
            decode_responses=True
        )

    async def disconnect(self):
        if self.client:
            await self.client.close()

redis_db = RedisClient()

async def get_redis() -> redis.Redis:
    if not redis_db.client:
        raise Exception("Redis is not initialized")
    return redis_db.client
