# app/routers/__init__.py
# Expose all routers for clean imports in main.py
from app.routers import auth, attendance, leave, fees, results, announcements, exams, chatbot

__all__ = ["auth", "attendance", "leave", "fees", "results", "announcements", "exams", "chatbot"]
