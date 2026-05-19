from qdrant_client import AsyncQdrantClient
from app.core.config import settings

class VectorDatabase:
    def __init__(self):
        self.client: AsyncQdrantClient | None = None

    async def connect(self):
        self.client = AsyncQdrantClient(host=settings.QDRANT_HOST, port=settings.QDRANT_PORT)

    async def disconnect(self):
        if self.client:
            self.client = None

qdrant_db = VectorDatabase()

def get_qdrant() -> AsyncQdrantClient:
    if not qdrant_db.client:
        raise Exception("Qdrant is not initialized")
    return qdrant_db.client
