"""
api/status.py
=============
Blueprint: /api/status
Server health check and capability report.
"""

import time
import os
import logging
from flask import Blueprint, jsonify

logger    = logging.getLogger("NoteAI.Status")
status_bp = Blueprint("status", __name__)

_START_TIME      = time.time()
_REQUEST_COUNTER = 0   # incremented externally via analyze_bp


@status_bp.route("/status", methods=["GET"])
def status():
    uptime_secs = int(time.time() - _START_TIME)
    h, rem      = divmod(uptime_secs, 3600)
    m           = rem // 60

    has_key = bool(os.getenv("ANTHROPIC_API_KEY", ""))

    try:
        import nltk
        nltk_ok = True
    except ImportError:
        nltk_ok = False

    return jsonify({
        "status":          "online",
        "version":         "2.1.0",
        "uptime":          f"{h}h {m}m",
        "engines": {
            "claude":      "available" if has_key else "no_api_key",
            "nltk":        "available" if nltk_ok  else "not_installed",
            "hybrid":      "available" if (has_key and nltk_ok) else "partial"
        },
        "models": {
            "claude":      os.getenv("CLAUDE_MODEL", "claude-sonnet-4-20250514"),
            "max_tokens":  int(os.getenv("MAX_TOKENS", 1800))
        },
        "endpoints": [
            "POST /api/analyze",
            "POST /api/nlp/extract",
            "POST /api/nlp/stats",
            "POST /api/nlp/keywords",
            "POST /api/nlp/sentences",
            "GET  /api/status"
        ]
    })
