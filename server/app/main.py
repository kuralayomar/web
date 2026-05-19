from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from app.core.config import settings

# Import DB Clients
from app.db.postgres import db as postgres_db
from app.db.redis_client import redis_db
from app.db.qdrant_client import qdrant_db
from app.db.minio_client import minio_db

@asynccontextmanager
async def lifespan(app: FastAPI):
    # --- Startup ---
    print("🚀 Starting up and connecting to databases...")
    try:
        postgres_db.connect()
        # Create all tables (ensure all models are imported before this)
        from app.db.postgres import Base
        from app.models.user import User
        from app.models.history import ScanHistory
        async with postgres_db.engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
        
        await redis_db.connect()
        await qdrant_db.connect()
        minio_db.connect()
        print("✅ Successfully connected to Postgres, Redis, Qdrant, and MinIO.")
    except Exception as e:
        print(f"❌ Error connecting to databases: {e}")
    
    yield
    
    # --- Shutdown ---
    print("🛑 Shutting down and closing database connections...")
    await postgres_db.disconnect()
    await redis_db.disconnect()
    await qdrant_db.disconnect()
    minio_db.disconnect()
    print("👋 Database connections closed.")

def create_application() -> FastAPI:
    application = FastAPI(
        title=settings.PROJECT_NAME,
        openapi_url=f"{settings.API_V1_STR}/openapi.json",
        docs_url=f"{settings.API_V1_STR}/docs",
        lifespan=lifespan
    )

    # CORS
    application.add_middleware(
        CORSMiddleware,
        allow_origins=["*"], # TODO: Restrict in production
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # Health Check
    @application.get("/health")
    async def health_check():
        return {"status": "healthy", "version": "1.0.0"}
        
    # Include Router
    from app.api.v1.router import api_router
    application.include_router(api_router, prefix=settings.API_V1_STR)

    return application

app = create_application()
