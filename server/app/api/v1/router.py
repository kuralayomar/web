from fastapi import APIRouter
from app.models.schemas import AdviceRequest, AdviceResponse, AdviceResult, UIComponent
from app.core.config import settings
from typing import Optional, Tuple
import uuid

# Import endpoints
from app.api.v1.endpoints import history
from app.api.v1.endpoints import auth

api_router = APIRouter()

# Include endpoints prefix
api_router.include_router(auth.router, prefix="/auth", tags=["auth"])
api_router.include_router(history.router, prefix="/history", tags=["history"])

# Danger labels that trigger a warning card
DANGER_LABELS = {"knife", "scissors", "gun", "baseball bat", "fork"}

def _rule_based_advice(label: str, confidence: float) -> Tuple[str, str, str]:
    """Fallback rule-based advice. Returns (title, description, ui_type)."""
    title = label.replace("-", " ").title()
    if label in DANGER_LABELS:
        return (
            f"⚠️ {title} Detected",
            f"A potentially dangerous object ({label}) was detected with {confidence*100:.0f}% confidence. Please handle with care.",
            "warning_card"
        )
    elif label in {"cell phone", "laptop", "keyboard", "mouse"}:
        return (
            f"📱 {title}",
            f"Electronic device detected: {label} ({confidence*100:.0f}% confidence).",
            "info_card"
        )
    elif label == "person":
        return (
            "🧍 Person Detected",
            f"A person is visible in the frame with {confidence*100:.0f}% confidence.",
            "info_card"
        )
    else:
        return (
            f"✅ {title}",
            f"Identified a {label} with {confidence*100:.0f}% confidence.",
            "info_card"
        )


async def _openai_advice(label: str, confidence: float) -> Optional[Tuple[str, str, str]]:
    """Try to get smart advice from OpenAI. Returns None if unavailable."""
    api_key = getattr(settings, "OPENAI_API_KEY", None)
    if not api_key:
        return None

    try:
        from openai import AsyncOpenAI
        client = AsyncOpenAI(api_key=api_key)

        is_dangerous = label in DANGER_LABELS
        system_prompt = (
            "You are a real-time AI safety and information assistant embedded in a vision app. "
            "Given a detected object, provide a concise 1-2 sentence response. "
            "For dangerous objects, start with a safety warning. "
            "For everyday objects, give an interesting fact or helpful tip. "
            "Be conversational and friendly. Do NOT use markdown."
        )
        user_prompt = (
            f"I detected a '{label}' with {confidence*100:.0f}% confidence. "
            f"{'This may be a safety concern.' if is_dangerous else 'Give me a helpful insight.'}"
        )

        response = await client.chat.completions.create(
            model="gpt-4o-mini",
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            max_tokens=100,
            temperature=0.7,
        )

        description = response.choices[0].message.content.strip()
        title = label.replace("-", " ").title()
        ui_type = "warning_card" if is_dangerous else "info_card"
        return (title, description, ui_type)

    except Exception as e:
        print(f"[OpenAI] Error: {e} — falling back to rule-based advice")
        return None


@api_router.post("/advice", response_model=AdviceResponse)
async def get_advice(request: AdviceRequest):
    """
    AI Advice endpoint.
    1. Tries OpenAI (gpt-4o-mini) for smart, contextual advice.
    2. Falls back to rule-based advice if OpenAI is unavailable.
    """
    label = request.detection.label
    confidence = request.detection.confidence

    # Try OpenAI first
    result_tuple = await _openai_advice(label, confidence)

    # Fallback to rule-based
    if result_tuple is None:
        result_tuple = _rule_based_advice(label, confidence)

    title, description, ui_type = result_tuple

    return AdviceResponse(
        request_id=request.request_id,
        result=AdviceResult(
            title=title,
            confidence_score=confidence,
            description=description,
            ui_components=[
                UIComponent(
                    type=ui_type,
                    data={"title": title, "message": description}
                )
            ],
            safety_policy_version="v2.0",
            verified_by_vision=request.image_crop_base64 is not None
        )
    )
