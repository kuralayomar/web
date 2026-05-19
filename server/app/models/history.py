from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey, JSON
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.db.postgres import Base

class ScanHistory(Base):
    __tablename__ = "scan_history"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(String, index=True, nullable=True) # string because currently using emails as userId
    label = Column(String, nullable=False)
    confidence = Column(Float, nullable=False)
    advice_title = Column(String, nullable=True)
    advice_message = Column(String, nullable=True)
    advice_type = Column(String, nullable=True) # info_card or warning_card
    image_uri = Column(String, nullable=True) # path to MinIO if saved
    scanned_at = Column(DateTime(timezone=True), server_default=func.now())
