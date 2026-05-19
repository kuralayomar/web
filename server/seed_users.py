import asyncio
from app.db.postgres import db
from app.models.user import User
from app.core.security import get_password_hash
from sqlalchemy.future import select

async def seed():
    print("Connecting to DB...")
    db.connect()
    async with db.session_maker() as session:
        # Check admin
        query = select(User).where(User.email == "admin@vision.com")
        result = await session.execute(query)
        admin_user = result.scalar_one_or_none()
        if not admin_user:
            print("Creating admin@vision.com...")
            admin = User(
                email="admin@vision.com",
                hashed_password=get_password_hash("qwerty123"),
                full_name="Admin User",
                is_superuser=True
            )
            session.add(admin)
        else:
            print("Admin already exists.")

        # Check testUser
        query = select(User).where(User.email == "testUser@vision.com")
        result = await session.execute(query)
        test_user = result.scalar_one_or_none()
        if not test_user:
            print("Creating testUser@vision.com...")
            tester = User(
                email="testUser@vision.com",
                hashed_password=get_password_hash("qwerty123"),
                full_name="Test User",
                is_superuser=False
            )
            session.add(tester)
        else:
            print("Test user already exists.")

        await session.commit()
    await db.disconnect()
    print("Done!")

if __name__ == "__main__":
    asyncio.run(seed())
