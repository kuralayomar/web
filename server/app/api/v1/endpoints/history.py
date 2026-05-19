from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from typing import List
from pydantic import BaseModel, Field
from app.db.postgres import get_db_session
from app.models.history import ScanHistory
import datetime

# Schemas
class HistoryCreate(BaseModel):
    user_id: str = "guest"
    label: str
    confidence: float
    advice_title: str = None
    advice_message: str = None
    advice_type: str = "info_card"
    image_uri: str = None

class HistoryResponse(BaseModel):
    id: int
    user_id: str
    label: str
    confidence: float
    advice_title: str = None
    advice_message: str = None
    advice_type: str = None
    image_uri: str = None
    scanned_at: datetime.datetime

    class Config:
        from_attributes = True

router = APIRouter()

@router.post("/", response_model=HistoryResponse, status_code=status.HTTP_201_CREATED)
async def create_history_record(
    record: HistoryCreate, 
    session: AsyncSession = Depends(get_db_session)
):
    new_record = ScanHistory(
        user_id=record.user_id,
        label=record.label,
        confidence=record.confidence,
        advice_title=record.advice_title,
        advice_message=record.advice_message,
        advice_type=record.advice_type,
        image_uri=record.image_uri
    )
    session.add(new_record)
    await session.commit()
    await session.refresh(new_record)
    return new_record

@router.get("/{user_id}", response_model=List[HistoryResponse])
async def get_user_history(
    user_id: str, 
    limit: int = 50, 
    session: AsyncSession = Depends(get_db_session)
):
    query = select(ScanHistory).where(ScanHistory.user_id == user_id).order_by(ScanHistory.scanned_at.desc()).limit(limit)
    result = await session.execute(query)
    records = result.scalars().all()
    return records

from app.api.v1.endpoints.auth import get_current_user
from app.models.user import User

@router.post("/sync", response_model=dict)
async def sync_history(
    records: List[HistoryCreate],
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session)
):
    """
    Sync offline records to the cloud for the authenticated user.
    """
    added_count = 0
    for record in records:
        new_record = ScanHistory(
            user_id=str(current_user.id),
            label=record.label,
            confidence=record.confidence,
            advice_title=record.advice_title,
            advice_message=record.advice_message,
            advice_type=record.advice_type,
            image_uri=record.image_uri
        )
        session.add(new_record)
        added_count += 1
        
    if added_count > 0:
        await session.commit()
        
    return {"msg": f"Successfully synced {added_count} records", "synced_count": added_count}
