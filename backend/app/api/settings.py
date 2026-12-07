"""
System & Site Safety Settings API
Persists runtime thresholds, alarms, and global mandatory PPE policy to SQLite (`system_settings`).
"""
import copy
import json
from datetime import datetime
from typing import Dict, Optional

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field, model_validator
from sqlalchemy.orm import Session

from ..database import SessionLocal, get_db
from ..models_db import SystemSetting

router = APIRouter(prefix="/api/settings", tags=["Settings"])

SETTINGS_DB_KEY = "minesafe_runtime_settings"

DEFAULT_REQUIRED_PPE: Dict[str, bool] = {
    "helmet": True,
    "vest": True,
    "boots": True,
    "gloves": False,
    "goggles": False,
    "mask": False,
}

DEFAULT_SETTINGS = {
    "confidence_threshold": 0.35,
    "iou_threshold": 0.45,
    "audio_alarm": True,
    "turnstile_lock": True,
    "required_ppe": copy.deepcopy(DEFAULT_REQUIRED_PPE),
}

# In-process thread-safe-enough mirror updated whenever settings load/save so /frame avoids per-frame SQLite queries
_RUNTIME_SETTINGS_CACHE = copy.deepcopy(DEFAULT_SETTINGS)


class SettingsPayload(BaseModel):
    confidence_threshold: Optional[float] = Field(default=None, ge=0.10, le=0.90)
    iou_threshold: Optional[float] = Field(default=None, ge=0.15, le=0.85)
    audio_alarm: Optional[bool] = None
    turnstile_lock: Optional[bool] = None
    required_ppe: Optional[Dict[str, bool]] = None

    # Backward-compatible aliases accepted from legacy clients
    conf_threshold: Optional[float] = None
    alarm_sound: Optional[bool] = None
    auto_lock: Optional[bool] = None

    @model_validator(mode="after")
    def merge_aliases(self):
        if self.confidence_threshold is None and self.conf_threshold is not None:
            self.confidence_threshold = max(0.10, min(0.90, float(self.conf_threshold)))
        if self.audio_alarm is None and self.alarm_sound is not None:
            self.audio_alarm = bool(self.alarm_sound)
        if self.turnstile_lock is None and self.auto_lock is not None:
            self.turnstile_lock = bool(self.auto_lock)
        return self


def _sanitize_settings(raw: dict) -> dict:
    merged = copy.deepcopy(DEFAULT_SETTINGS)
    if not isinstance(raw, dict):
        return merged

    if "confidence_threshold" in raw and raw["confidence_threshold"] is not None:
        merged["confidence_threshold"] = round(max(0.10, min(0.90, float(raw["confidence_threshold"]))), 2)
    if "iou_threshold" in raw and raw["iou_threshold"] is not None:
        merged["iou_threshold"] = round(max(0.15, min(0.85, float(raw["iou_threshold"]))), 2)
    if "audio_alarm" in raw and raw["audio_alarm"] is not None:
        merged["audio_alarm"] = bool(raw["audio_alarm"])
    if "turnstile_lock" in raw and raw["turnstile_lock"] is not None:
        merged["turnstile_lock"] = bool(raw["turnstile_lock"])

    req = raw.get("required_ppe")
    if isinstance(req, dict):
        for k in DEFAULT_REQUIRED_PPE:
            if k in req:
                merged["required_ppe"][k] = bool(req[k])

    return merged


def load_persisted_settings(db: Optional[Session] = None) -> dict:
    """Read settings from SQLite without breaking if row does not exist yet."""
    global _RUNTIME_SETTINGS_CACHE
    owns_session = db is None
    session = db or SessionLocal()
    try:
        row = session.query(SystemSetting).filter(SystemSetting.key == SETTINGS_DB_KEY).first()
        if row and row.value:
            parsed = json.loads(row.value)
            clean = _sanitize_settings(parsed)
            _RUNTIME_SETTINGS_CACHE = clean
            return copy.deepcopy(clean)
    except Exception as exc:
        print(f"[Settings] Falling back to defaults: {exc}")
    finally:
        if owns_session:
            session.close()
    return copy.deepcopy(_RUNTIME_SETTINGS_CACHE)


def get_cached_settings() -> dict:
    """Fast non-blocking settings getter used on high-frequency /frame requests."""
    return copy.deepcopy(_RUNTIME_SETTINGS_CACHE)


# Hydrate cache on module import
load_persisted_settings()


@router.get("")
def get_settings(db: Session = Depends(get_db)):
    """Retrieves persisted application settings."""
    return load_persisted_settings(db)


@router.post("")
def update_settings(payload: SettingsPayload, db: Session = Depends(get_db)):
    """Persists updated thresholds, alarm flags, and site PPE rules to SQLite."""
    global _RUNTIME_SETTINGS_CACHE
    current = load_persisted_settings(db)

    if payload.confidence_threshold is not None:
        current["confidence_threshold"] = round(float(payload.confidence_threshold), 2)
    if payload.iou_threshold is not None:
        current["iou_threshold"] = round(float(payload.iou_threshold), 2)
    if payload.audio_alarm is not None:
        current["audio_alarm"] = bool(payload.audio_alarm)
    if payload.turnstile_lock is not None:
        current["turnstile_lock"] = bool(payload.turnstile_lock)
    if payload.required_ppe is not None:
        for k in DEFAULT_REQUIRED_PPE:
            if k in payload.required_ppe:
                current["required_ppe"][k] = bool(payload.required_ppe[k])

    sanitized = _sanitize_settings(current)
    encoded = json.dumps(sanitized)

    row = db.query(SystemSetting).filter(SystemSetting.key == SETTINGS_DB_KEY).first()
    if row:
        row.value = encoded
        row.updated_at = datetime.utcnow()
    else:
        db.add(SystemSetting(key=SETTINGS_DB_KEY, value=encoded, updated_at=datetime.utcnow()))
    db.commit()

    _RUNTIME_SETTINGS_CACHE = copy.deepcopy(sanitized)
    return {
        "status": "SUCCESS",
        "message": "Settings persisted to SQLite database.",
        "settings": sanitized,
    }
