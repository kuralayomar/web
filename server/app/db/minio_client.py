from minio import Minio
from app.core.config import settings

class ObjectStorage:
    def __init__(self):
        self.client: Minio | None = None

    def connect(self):
        self.client = Minio(
            settings.MINIO_ENDPOINT,
            access_key=settings.MINIO_ACCESS_KEY,
            secret_key=settings.MINIO_SECRET_KEY,
            secure=False
        )
        # Ensure bucket exists
        found = self.client.bucket_exists(settings.MINIO_BUCKET_NAME)
        if not found:
            self.client.make_bucket(settings.MINIO_BUCKET_NAME)

    def disconnect(self):
        # MinIO client doesn't require explicit disconnect
        self.client = None

minio_db = ObjectStorage()

def get_minio() -> Minio:
    if not minio_db.client:
        raise Exception("Minio is not initialized")
    return minio_db.client
