"""
MineSafe Backend Configuration
Resolves model weights, class ontology, and application paths.
"""
import os
from pathlib import Path

# Base Paths
PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent
BACKEND_DIR = Path(__file__).resolve().parent.parent
APP_DATA_DIR = Path(__file__).resolve().parent / "data"
UPLOAD_DIR = BACKEND_DIR / "uploads"
ANNOTATED_DIR = BACKEND_DIR / "annotated"
DATABASE_URL = os.getenv("DATABASE_URL", "").strip() or f"sqlite:///{BACKEND_DIR / 'minesafe.db'}"

# Deployment / Hardware / Memory Guard Flags
DEVICE_MODE = os.getenv("MINESAFE_DEVICE", "auto").strip().lower()
DISABLE_RTDETR = os.getenv("MINESAFE_DISABLE_RTDETR", "false").lower() in ("1", "true", "yes")
RTDETR_MODEL_URL = os.getenv("RTDETR_MODEL_URL", "").strip()
YOLO11S_MODEL_URL = os.getenv("YOLO11S_MODEL_URL", "").strip()

# Ensure directories exist
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
ANNOTATED_DIR.mkdir(parents=True, exist_ok=True)
APP_DATA_DIR.mkdir(parents=True, exist_ok=True)

# 13 Harmonized MineSafe Classes
CLASSES = {
    0: "person",
    1: "helmet",
    2: "no_helmet",
    3: "vest",
    4: "no_vest",
    5: "gloves",
    6: "no_gloves",
    7: "goggles",
    8: "no_goggle",
    9: "boots",
    10: "no_boots",
    11: "mask",
    12: "forklift"
}

# Color palette & category definitions
CLASS_DETAILS = {
    0: {"name": "person", "label": "Worker / Person", "category": "worker", "color": "#173D35", "is_violation": False},
    1: {"name": "helmet", "label": "Safety Helmet", "category": "compliant", "color": "#173D35", "is_violation": False},
    2: {"name": "no_helmet", "label": "NO HELMET", "category": "violation", "color": "#D9534F", "is_violation": True},
    3: {"name": "vest", "label": "Hi-Vis Vest", "category": "compliant", "color": "#173D35", "is_violation": False},
    4: {"name": "no_vest", "label": "NO VEST", "category": "violation", "color": "#D9534F", "is_violation": True},
    5: {"name": "gloves", "label": "Safety Gloves", "category": "compliant", "color": "#173D35", "is_violation": False},
    6: {"name": "no_gloves", "label": "NO GLOVES", "category": "violation", "color": "#D9534F", "is_violation": True},
    7: {"name": "goggles", "label": "Safety Goggles", "category": "compliant", "color": "#173D35", "is_violation": False},
    8: {"name": "no_goggle", "label": "NO GOGGLES", "category": "violation", "color": "#D9534F", "is_violation": True},
    9: {"name": "boots", "label": "Steel-Toe Boots", "category": "compliant", "color": "#173D35", "is_violation": False},
    10: {"name": "no_boots", "label": "NO BOOTS", "category": "violation", "color": "#D9534F", "is_violation": True},
    11: {"name": "mask", "label": "Dust / Respiration Mask", "category": "compliant", "color": "#173D35", "is_violation": False},
    12: {"name": "forklift", "label": "Forklift / Machinery", "category": "machinery", "color": "#E6A23C", "is_violation": False}
}

MODEL_REGISTRY = {
    "yolo11s": {
        "id": "yolo11s",
        "display_name": "YOLO11s",
        "architecture": "YOLO11s (CNN + C3k2/C2PSA)",
        "loader": "yolo",
        "is_default": True,
        "download_url": YOLO11S_MODEL_URL,
        "target_path": PROJECT_ROOT / "models" / "minesafe_yolo11s_best.pt",
        "candidates": [
            PROJECT_ROOT / "models" / "minesafe_yolo11s_best.pt",
            PROJECT_ROOT / "runs" / "detect" / "runs" / "detect" / "minesafe_yolo11s" / "weights" / "best.pt",
            PROJECT_ROOT / "runs" / "detect" / "minesafe_yolo11s" / "weights" / "best.pt",
            PROJECT_ROOT / "runs" / "detect" / "runs" / "train" / "smoke_test" / "weights" / "best.pt",
            PROJECT_ROOT / "yolo11s.pt",
            PROJECT_ROOT / "yolo11n.pt",
        ],
    },
    "rtdetr": {
        "id": "rtdetr",
        "display_name": "RT-DETR-L",
        "architecture": "RT-DETR-L (HGNetv2 + Transformer Decoder)",
        "loader": "rtdetr",
        "is_default": False,
        "download_url": RTDETR_MODEL_URL,
        "target_path": PROJECT_ROOT / "models" / "minesafe_rtdetr_v2_best.pt",
        "candidates": [
            PROJECT_ROOT / "models" / "minesafe_rtdetr_v2_best.pt",
            PROJECT_ROOT / "runs" / "rtdetr" / "minesafe_rtdetr_v2" / "weights" / "best.pt",
            PROJECT_ROOT / "models" / "minesafe_rtdetr_best.pt",
            PROJECT_ROOT / "runs" / "rtdetr" / "minesafe_rtdetr_l" / "weights" / "best.pt",
        ],
    },
}


def normalize_model_key(model_key: str | None) -> str:
    """Normalize client model selector aliases to 'yolo11s' or 'rtdetr'."""
    if not model_key:
        return "yolo11s"
    cleaned = model_key.strip().lower()
    if cleaned in ("yolo11s", "yolo11s-prod", "yolo11s-production", "yolo", "default"):
        return "yolo11s"
    if cleaned in ("rtdetr", "rtdetr-l", "rt-detr", "rt-detr-l"):
        return "rtdetr"
    raise ValueError(f"Unsupported model selection: '{model_key}'. Choose 'yolo11s' or 'rtdetr'.")


def resolve_model_path(model_key: str = "yolo11s") -> str:
    """Locate the best available checkpoint for the requested model without disturbing training."""
    key = normalize_model_key(model_key)
    cfg = MODEL_REGISTRY[key]
    for candidate in cfg["candidates"]:
        if candidate.exists() and candidate.stat().st_size > 1024 * 1024:
            return str(candidate)
    if key == "yolo11s":
        return str(PROJECT_ROOT / "yolo11n.pt")
    return ""


def get_models_catalog():
    """Return runtime availability and metadata for all configured MineSafe models."""
    catalog = []
    for key, cfg in MODEL_REGISTRY.items():
        if key == "rtdetr" and DISABLE_RTDETR:
            catalog.append({
                "id": key,
                "display_name": cfg["display_name"],
                "architecture": cfg["architecture"],
                "is_default": cfg["is_default"],
                "available": False,
                "reason": "Disabled in low-memory hosting mode (512 MB RAM ceiling)",
                "checkpoint": "minesafe_rtdetr_v2_best.pt",
                "size_mb": 63.19,
            })
            continue

        resolved = resolve_model_path(key)
        path_obj = Path(resolved) if resolved else None
        exists = bool(path_obj and path_obj.exists() and path_obj.stat().st_size > 1024 * 1024)
        download_ready = bool(cfg.get("download_url"))
        catalog.append({
            "id": key,
            "display_name": cfg["display_name"],
            "architecture": cfg["architecture"],
            "is_default": cfg["is_default"],
            "available": exists or download_ready,
            "weights_present_locally": exists,
            "on_demand_download": (not exists) and download_ready,
            "checkpoint": path_obj.name if exists else cfg["target_path"].name,
            "size_mb": round(path_obj.stat().st_size / (1024 ** 2), 2) if exists else None,
            "reason": None if (exists or download_ready) else "Model checkpoint file not present on this server",
        })
    return catalog

