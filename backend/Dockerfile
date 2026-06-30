# syntax=docker/dockerfile:1
# ---- Backend: FastAPI + reportlab + Twilio/Razorpay SDKs ----
FROM python:3.11-slim AS base

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /app

# reportlab needs libfreetype + libjpeg for embedded fonts/images
RUN apt-get update && apt-get install -y --no-install-recommends \
        build-essential libfreetype6 libjpeg62-turbo \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --upgrade pip && pip install -r requirements.txt

COPY . .

EXPOSE 8001
CMD ["uvicorn", "server:app", "--host", "0.0.0.0", "--port", "8001"]
