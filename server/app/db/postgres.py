from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncEngine, AsyncSession
from sqlalchemy.orm import declarative_base
from app.core.config import settings

Base = declarative_base()

class Database:
    def __init__(self):
        self.engine: AsyncEngine | None = None
        self.session_maker: async_sessionmaker | None = None

    def connect(self):
        self.engine = create_async_engine(
            settings.DATABASE_URL,
            echo=False,
            future=True,
            pool_size=5,
            max_overflow=10
        )
        self.session_maker = async_sessionmaker(
            self.engine, expire_on_commit=False, class_=AsyncSession
        )

    async def disconnect(self):
        if self.engine:
            await self.engine.dispose()

db = Database()

async def get_db_session() -> AsyncSession:
    if not db.session_maker:
        raise Exception("Database is not initialized")
    async with db.session_maker() as session:
        yield session
