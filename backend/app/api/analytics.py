"""
Safety Compliance Analytics & Aggregation Endpoints
Computes real metrics directly from SQLite tables (`detection_events`, `detected_objects`, `incident_logs`).
Returns an explicit empty/baseline indicator only when zero recorded scans exist.
"""
from typing import Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from sqlalchemy import func

from ..config import CLASSES
from ..database import get_db
from ..models_db import DetectionEvent, DetectedObject, IncidentLog

router = APIRouter(prefix="/api/analytics", tags=["Analytics"])

GEAR_MAPPING = [
    ("Head Protection", "Safety Helmet", "helmet", "no_helmet"),
    ("Torso Visibility", "Hi-Vis Vest", "vest", "no_vest"),
    ("Hand Protection", "Safety Gloves", "gloves", "no_gloves"),
    ("Eye Protection", "Safety Goggles", "goggles", "no_goggle"),
    ("Footwear Safety", "Steel-Toe Boots", "boots", "no_boots"),
    ("Respiratory", "Dust Mask", "mask", None),
]

VIOLATION_LABELS = [
    ("no_helmet", "Missing Helmet"),
    ("no_vest", "Missing Hi-Vis Vest"),
    ("no_gloves", "Missing Gloves"),
    ("no_goggle", "Missing Goggles"),
    ("no_boots", "Missing Boots"),
]


def _normalize_model_filter(model: Optional[str]) -> Optional[str]:
    if not model:
        return None
    m = model.strip().lower()
    if m in ("all", "any", ""):
        return None
    if "yolo" in m:
        return "YOLO11s"
    if "detr" in m:
        return "RT-DETR-L"
    return model


@router.get("/summary")
def get_analytics_summary(
    model: Optional[str] = Query(None, description="Filter by model: all, yolo11s, rtdetr"),
    db: Session = Depends(get_db),
):
    """Calculates real safety and detection statistics directly from the SQLite database."""
    model_filter = _normalize_model_filter(model)

    total_db_events = db.query(DetectionEvent).count()
    if total_db_events == 0:
        return {
            "is_demo": True,
            "is_empty": True,
            "data_source": "NO SCANS LOGGED YET",
            "model_filter": model_filter or "All Models",
            "total_detections": 0,
            "total_images": 0,
            "total_videos": 0,
            "total_webcam": 0,
            "total_workers": 0,
            "total_ppe_items": 0,
            "total_violations": 0,
            "compliance_rate": None,
            "compliant_scans": 0,
            "violation_scans": 0,
            "indeterminate_scans": 0,
            "machinery_detections": 0,
            "equipment_stats": [
                {
                    "name": category,
                    "item": item_name,
                    "compliant_rate": None,
                    "violations": 0,
                    "detections": 0,
                    "evaluated": False,
                    "status": "no_data",
                }
                for category, item_name, _, _ in GEAR_MAPPING
            ],
            "scan_trend": [],
            "violation_distribution": [
                {"class_name": cname, "name": label, "count": 0}
                for cname, label in VIOLATION_LABELS
            ],
            "class_distribution": [],
            "model_breakdown": [],
        }

    event_query = db.query(DetectionEvent)
    if model_filter:
        event_query = event_query.filter(DetectionEvent.model_name == model_filter)

    matching_events = event_query.order_by(DetectionEvent.timestamp.asc()).all()
    matching_ids = [e.id for e in matching_events]

    total_images = sum(1 for e in matching_events if e.source_type == "image")
    total_videos = sum(1 for e in matching_events if e.source_type == "video")
    total_webcam = sum(1 for e in matching_events if e.source_type == "webcam")

    total_workers_sum = sum(int(e.total_persons or 0) for e in matching_events)
    total_violations_sum = sum(int(e.total_violations or 0) for e in matching_events)

    worker_events = [e for e in matching_events if (e.total_persons or 0) > 0]
    compliant_scans = sum(1 for e in worker_events if e.is_compliant is True)
    violation_scans = sum(1 for e in matching_events if e.is_compliant is False)
    indeterminate_scans = sum(1 for e in matching_events if (e.total_persons or 0) == 0 and e.is_compliant is None)

    if len(worker_events) > 0:
        valid_rates = [float(e.compliance_rate) for e in worker_events if e.compliance_rate is not None]
        if valid_rates:
            compliance_rate = round(sum(valid_rates) / len(valid_rates), 1)
        else:
            compliance_rate = round((compliant_scans / len(worker_events)) * 100, 1)
    else:
        compliance_rate = None

    # Query object-level counts scoped to matching event IDs
    class_counts = {}
    if matching_ids:
        rows = (
            db.query(DetectedObject.class_name, func.count(DetectedObject.id))
            .filter(DetectedObject.event_id.in_(matching_ids))
            .group_by(DetectedObject.class_name)
            .all()
        )
        class_counts = {str(cname): int(cnt) for cname, cnt in rows}

    ppe_classes = ["helmet", "vest", "gloves", "goggles", "boots", "mask"]
    total_ppe_items = sum(class_counts.get(c, 0) for c in ppe_classes)
    machinery_detections = class_counts.get("forklift", 0)

    equipment_stats = []
    for category, item_name, pos_cls, neg_cls in GEAR_MAPPING:
        pos_count = class_counts.get(pos_cls, 0)
        neg_count = class_counts.get(neg_cls, 0) if neg_cls else 0
        total_eval = pos_count + neg_count
        if total_eval > 0:
            comp_rate = round((pos_count / total_eval) * 100, 1)
            status = "optimal" if comp_rate >= 90 else "attention" if comp_rate >= 75 else "warning"
        else:
            comp_rate = None
            status = "no_data"

        equipment_stats.append({
            "name": category,
            "item": item_name,
            "compliant_rate": comp_rate,
            "violations": neg_count,
            "detections": pos_count,
            "evaluated": total_eval > 0,
            "status": status,
        })

    # Real scan-by-scan trend (last 20 matching events, ordered chronologically)
    scan_trend = [
        {
            "event_id": e.id,
            "label": e.timestamp.strftime("%m/%d %H:%M"),
            "compliance_rate": e.compliance_rate,
            "workers": int(e.total_persons or 0),
            "violations": int(e.total_violations or 0),
            "model_name": e.model_name or "YOLO11s",
            "source_type": e.source_type,
        }
        for e in matching_events[-20:]
    ]

    violation_distribution = [
        {
            "class_name": cname,
            "name": label,
            "count": class_counts.get(cname, 0),
        }
        for cname, label in VIOLATION_LABELS
    ]

    class_distribution = [
        {
            "class_id": cid,
            "class_name": cname,
            "count": class_counts.get(cname, 0),
        }
        for cid, cname in CLASSES.items()
    ]

    # Model breakdown across ALL database events (helps compare real usage in Dashboard/Analytics)
    model_rows = (
        db.query(
            DetectionEvent.model_name,
            func.count(DetectionEvent.id),
            func.avg(DetectionEvent.inference_time_ms),
            func.sum(DetectionEvent.total_persons),
            func.sum(DetectionEvent.total_violations),
        )
        .group_by(DetectionEvent.model_name)
        .all()
    )
    model_breakdown = [
        {
            "model_name": m_name or "YOLO11s",
            "scans": int(cnt or 0),
            "avg_inference_ms": round(float(avg_ms or 0.0), 1),
            "workers_detected": int(workers or 0),
            "violations_detected": int(viols or 0),
        }
        for m_name, cnt, avg_ms, workers, viols in model_rows
    ]

    return {
        "is_demo": False,
        "is_empty": len(matching_events) == 0,
        "data_source": "LIVE SQLITE DATABASE",
        "model_filter": model_filter or "All Models",
        "total_detections": len(matching_events),
        "total_images": total_images,
        "total_videos": total_videos,
        "total_webcam": total_webcam,
        "total_workers": total_workers_sum,
        "total_ppe_items": total_ppe_items,
        "total_violations": total_violations_sum,
        "compliance_rate": compliance_rate,
        "compliant_scans": compliant_scans,
        "violation_scans": violation_scans,
        "indeterminate_scans": indeterminate_scans,
        "machinery_detections": machinery_detections,
        "equipment_stats": equipment_stats,
        "scan_trend": scan_trend,
        "violation_distribution": violation_distribution,
        "class_distribution": class_distribution,
        "model_breakdown": model_breakdown,
    }
