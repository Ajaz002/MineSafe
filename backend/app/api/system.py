"""
System Telemetry, Model Catalog, Benchmark Comparison & Dataset Metadata Endpoints
Returns public status, verified evaluation metrics, and dataset metadata without exposing host paths.
"""
import json
from pathlib import Path
from fastapi import APIRouter, HTTPException, Query

from ..config import APP_DATA_DIR, CLASSES, MODEL_REGISTRY, get_models_catalog, normalize_model_key, resolve_model_path
from ..detector import detector

router = APIRouter(prefix="/api/system", tags=["System"])


@router.get("/health")
def get_system_health():
    """Returns production AI engine status and selectable model catalog."""
    active_key = detector.active_model_key or "yolo11s"
    active_cfg = MODEL_REGISTRY.get(active_key, MODEL_REGISTRY["yolo11s"])
    current_model = detector.model_path or resolve_model_path(active_key)
    model_name = Path(current_model).name if current_model else active_cfg["target_path"].name
    catalog = get_models_catalog()

    return {
        "status": "ONLINE",
        "engine": "MineSafe Dual-Model Vision Engine",
        "active_model_key": active_key,
        "active_model_name": active_cfg["display_name"],
        "device": "cuda:0" if detector.device != "cpu" else "cpu",
        "available_models": catalog,
        "model": {
            "name": model_name,
            "display_name": active_cfg["display_name"],
            "loaded": detector.model is not None,
            "version": "2.0-dual",
            "classes_count": len(CLASSES),
            "classes": list(CLASSES.values()),
            "inference_mode": "Multi-Model Safety Scanner (YOLO11s + RT-DETR-L)",
        },
    }


@router.post("/warmup")
def warmup_model(model: str = Query("yolo11s")):
    """Pre-loads the requested model weights so interactive video/webcam scanning starts immediately."""
    try:
        info = detector.warmup(normalize_model_key(model))
        return {"status": "READY", **info}
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except RuntimeError as e:
        raise HTTPException(status_code=503, detail=str(e))


@router.get("/models/benchmark")
def get_model_comparison_metrics():
    """Returns real measured Phase 3 evaluation & benchmark comparison data."""
    metrics_file = APP_DATA_DIR / "benchmark_metrics.json"
    if not metrics_file.exists():
        raise HTTPException(status_code=404, detail="Benchmark comparison metrics not found.")

    data = json.loads(metrics_file.read_text(encoding="utf-8"))
    data["runtime_models"] = get_models_catalog()
    return data


@router.get("/dataset")
def get_dataset_information():
    """Returns verified original and harmonized dataset statistics and class ontology."""
    dataset_file = APP_DATA_DIR / "dataset_info.json"
    if not dataset_file.exists():
        raise HTTPException(status_code=404, detail="Dataset metadata file not found.")

    return json.loads(dataset_file.read_text(encoding="utf-8"))
