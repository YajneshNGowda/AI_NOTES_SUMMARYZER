"""
config/settings.py
==================
Centralised configuration for NoteAI.
All environment variables are read here.
"""

import os


class Config:
    # ── Flask ──────────────────────────────────
    SECRET_KEY  : str  = os.getenv("SECRET_KEY", "noteai-dev-secret")
    FLASK_ENV   : str  = os.getenv("FLASK_ENV", "development")
    DEBUG       : bool = FLASK_ENV == "development"
    PORT        : int  = int(os.getenv("PORT", 5000))

    # ── Anthropic / Claude ─────────────────────
    ANTHROPIC_API_KEY : str = os.getenv("ANTHROPIC_API_KEY", "")
    CLAUDE_MODEL      : str = os.getenv("CLAUDE_MODEL", "claude-sonnet-4-20250514")
    MAX_TOKENS        : int = int(os.getenv("MAX_TOKENS", 1800))

    # ── NLP ─────────────────────────────────────
    NLTK_DATA_PATH    : str = os.getenv("NLTK_DATA", "")
    MIN_INPUT_LENGTH  : int = 50
    MAX_INPUT_LENGTH  : int = 50_000

    # ── CORS ────────────────────────────────────
    CORS_ORIGINS      : list = ["*"]


class ProductionConfig(Config):
    DEBUG   = False
    FLASK_ENV = "production"


class TestingConfig(Config):
    TESTING = True
    DEBUG   = True
