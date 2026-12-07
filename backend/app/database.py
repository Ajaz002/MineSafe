"""
SQLite Database Connection and Session Management
"""
from sqlalchemy import create_engine, text
from sqlalchemy.orm import declarative_base, sessionmaker
from .config import DATABASE_URL

engine = create_engine(
    DATABASE_URL, 
    connect_args={"check_same_thread": False}
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

def ensure_schema():
    """Safely apply non-destructive schema updates to existing SQLite databases."""
    Base.metadata.create_all(bind=engine)
    with engine.begin() as conn:
        cols = [row[1] for row in conn.execute(text("PRAGMA table_info(detection_events)")).fetchall()]
        if "model_name" not in cols:
            conn.execute(text("ALTER TABLE detection_events ADD COLUMN model_name VARCHAR DEFAULT 'YOLO11s'"))

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

