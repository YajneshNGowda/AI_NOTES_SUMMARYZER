"""
NoteAI — app.py
================
Flask entry point. API key can be set via:
  1. .env file  (ANTHROPIC_API_KEY=sk-ant-...)
  2. POST /api/set-key  { "api_key": "sk-ant-..." }
  3. Runtime UI input in the browser

Run:
    python app.py
    Open http://localhost:5000
"""

import os
import logging
from dotenv import load_dotenv

load_dotenv()  # loads .env if it exists — safe to call even if missing

from flask import Flask, send_from_directory, request, jsonify
from flask_cors import CORS

# In-memory key store (set via UI or .env)
_runtime_api_key = os.getenv("ANTHROPIC_API_KEY", "").strip()


def get_api_key():
    return _runtime_api_key


def set_api_key(key: str):
    global _runtime_api_key
    _runtime_api_key = key.strip()


logging.basicConfig(
    level   = logging.INFO,
    format  = "%(asctime)s [%(levelname)s] %(name)s — %(message)s",
    datefmt = "%H:%M:%S"
)
logger = logging.getLogger("NoteAI")


def create_app() -> Flask:
    app = Flask(__name__, template_folder="templates", static_folder="static")
    CORS(app, resources={r"/api/*": {"origins": "*"}})

    from api.analyze import analyze_bp
    from api.nlp     import nlp_bp
    from api.status  import status_bp

    app.register_blueprint(analyze_bp, url_prefix="/api")
    app.register_blueprint(nlp_bp,     url_prefix="/api/nlp")
    app.register_blueprint(status_bp,  url_prefix="/api")

    # ── Key management endpoints ───────────────
    @app.route("/api/set-key", methods=["POST"])
    def api_set_key():
        data = request.get_json(silent=True) or {}
        key  = (data.get("api_key") or "").strip()
        if not key:
            return jsonify({"error": "api_key is required"}), 400
        if not key.startswith("sk-ant-"):
            return jsonify({"error": "Invalid key format — must start with sk-ant-"}), 400
        set_api_key(key)
        logger.info("API key set via UI (%s...)", key[:14])
        return jsonify({"status": "ok", "message": "API key saved for this session"})

    @app.route("/api/key-status", methods=["GET"])
    def api_key_status():
        key = get_api_key()
        return jsonify({"has_key": bool(key), "preview": key[:14] + "..." if key else ""})

    # ── Frontend ───────────────────────────────
    @app.route("/")
    def index():
        return send_from_directory("templates", "index.html")

    @app.errorhandler(404)
    def not_found(_):
        return jsonify({"error": "Not found"}), 404

    @app.errorhandler(500)
    def server_error(e):
        logger.exception("Unhandled error")
        return jsonify({"error": "Internal server error"}), 500

    return app


if __name__ == "__main__":
    key = get_api_key()
    if key:
        logger.info("✓ API key loaded from .env (%s...)", key[:14])
    else:
        logger.info("ℹ  No API key in .env — enter it in the browser UI at http://localhost:5000")

    app  = create_app()
    port = int(os.getenv("PORT", 5000))
    logger.info("NoteAI → http://localhost:%d", port)
    app.run(host="0.0.0.0", port=port, debug=True)
