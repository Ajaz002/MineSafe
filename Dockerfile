# MineSafe Industrial AI Vision Platform
# Production Multi-Stage Container Image for FastAPI & Ultralytics YOLO

FROM python:3.11-slim

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    OMP_NUM_THREADS=1 \
    MKL_NUM_THREADS=1 \
    OPENBLAS_NUM_THREADS=1 \
    VECLIB_MAXIMUM_THREADS=1 \
    NUMEXPR_NUM_THREADS=1 \
    TORCH_NUM_THREADS=1 \
    MINESAFE_DEVICE=auto \
    MINESAFE_DISABLE_RTDETR=false \
    PORT=8000

WORKDIR /app

# Install minimal runtime system libraries for OpenCV and multimedia processing
RUN apt-get update && apt-get install -y --no-install-recommends \
    ffmpeg \
    libglib2.0-0 \
    libsm6 \
    libxext6 \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Install PyTorch CPU and Python dependencies
COPY backend/requirements.txt /app/requirements.txt
RUN pip install --no-cache-dir --upgrade pip && \
    pip install --no-cache-dir torch torchvision --index-url https://download.pytorch.org/whl/cpu && \
    pip install --no-cache-dir -r requirements.txt

# Copy source code and all three verified production model weights
COPY main.py /app/main.py
COPY backend /app/backend
COPY models/minesafe_yolo11s_best.pt /app/models/minesafe_yolo11s_best.pt
COPY models/minesafe_rtdetr_v2_best.pt /app/models/minesafe_rtdetr_v2_best.pt
COPY models/minesafe_rtdetr_best.pt /app/models/minesafe_rtdetr_best.pt

# Ensure writeable directories for uploads, annotated outputs, and SQLite database
RUN mkdir -p /app/backend/uploads /app/backend/annotated /app/models

EXPOSE 8000

CMD ["sh", "-c", "uvicorn backend.app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]

