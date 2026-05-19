from pydantic import BaseModel, Field
from typing import List, Optional, Literal, Dict, Any, Union

# ------------------------------------------------------------
# INPUT MODELS
# ------------------------------------------------------------

class BoundingBox(BaseModel):
    x: float
    y: float
    width: float
    height: float

class Detection(BaseModel):
    label: str
    confidence: float
    bbox: BoundingBox

class UserContext(BaseModel):
    lang: str = "en"
    domain: Literal["general", "road", "medical"] = "general"
    timezone: str = "UTC"

class AdviceRequest(BaseModel):
    request_id: str
    detection: Detection
    # Optional base64 encoded image crop for hybrid verification
    image_crop_base64: Optional[str] = None 
    context: UserContext

# ------------------------------------------------------------
# OUTPUT MODELS (Structured UI)
# ------------------------------------------------------------

class UIComponent(BaseModel):
    type: str # warning_card, action_list, etc.
    data: Dict[str, Any]

class AdviceResult(BaseModel):
    title: str
    confidence_score: float
    description: str
    # List of structured UI components for the frontend to render
    ui_components: List[UIComponent]
    
    # Debug/Safety Info
    safety_policy_version: str
    verified_by_vision: bool = False

class AdviceResponse(BaseModel):
    request_id: str
    result: AdviceResult

# ------------------------------------------------------------
# AUTH & USER MODELS
# ------------------------------------------------------------

class UserCreate(BaseModel):
    email: str
    password: str
    full_name: Optional[str] = None

class UserLogin(BaseModel):
    email: str
    password: str

class UserResponse(BaseModel):
    id: int
    email: str
    full_name: Optional[str] = None
    is_active: bool
    is_superuser: bool

    class Config:
        from_attributes = True

class Token(BaseModel):
    access_token: str
    token_type: str

class ForgotPasswordRequest(BaseModel):
    email: str

class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str
