"""
api/nlp.py
==========
Blueprint: /api/nlp
Local NLTK endpoints — no LLM calls, runs fully offline.
"""

import logging
from flask import Blueprint, request, jsonify
from utils.nlp_processor import AIMLProcessor

logger = logging.getLogger("NoteAI.NLP")
nlp_bp = Blueprint("nlp", __name__)
nlp    = AIMLProcessor()


def _require_notes(data):
    """Helper: extract and validate 'notes' field."""
    notes = (data.get("notes") or "").strip()
    if not notes:
        return None, jsonify({"error": "Field 'notes' is required"}), 400
    if len(notes) < 20:
        return None, jsonify({"error": "Notes too short (min 20 characters)"}), 400
    return notes, None, None


# ── POST /api/nlp/extract ──────────────────────
@nlp_bp.route("/extract", methods=["POST"])
def extract():
    """
    Extractive keyword + sentence extraction.
    No LLM required — pure NLTK pipeline.
    """
    data          = request.get_json(silent=True) or {}
    notes, err, code = _require_notes(data)
    if err:
        return err, code

    n_keywords = int(data.get("n_keywords", 12))
    n_points   = int(data.get("n_points",   8))
    n_summary  = int(data.get("n_summary",  4))

    return jsonify({
        "status":     "success",
        "engine":     "NLTK (local)",
        "keywords":   nlp.keywords(notes, n=n_keywords),
        "key_points": nlp.key_points(notes, n=n_points),
        "summary":    nlp.summarize(notes, n=n_summary),
        "stats":      nlp.stats(notes)
    })


# ── POST /api/nlp/stats ────────────────────────
@nlp_bp.route("/stats", methods=["POST"])
def stats():
    """Return text statistics only."""
    data             = request.get_json(silent=True) or {}
    notes, err, code = _require_notes(data)
    if err:
        return err, code

    return jsonify({"status": "success", "stats": nlp.stats(notes)})


# ── POST /api/nlp/keywords ────────────────────
@nlp_bp.route("/keywords", methods=["POST"])
def keywords():
    """Return top N keywords."""
    data             = request.get_json(silent=True) or {}
    notes, err, code = _require_notes(data)
    if err:
        return err, code

    n = int(data.get("n", 15))
    return jsonify({
        "status":   "success",
        "keywords": nlp.keywords(notes, n=n)
    })


# ── POST /api/nlp/sentences ───────────────────
@nlp_bp.route("/sentences", methods=["POST"])
def sentences():
    """Return top N scored sentences."""
    data             = request.get_json(silent=True) or {}
    notes, err, code = _require_notes(data)
    if err:
        return err, code

    n      = int(data.get("n", 5))
    scored = nlp.score_sentences(notes)
    top    = sorted(scored, key=lambda x: x[1], reverse=True)[:n]

    return jsonify({
        "status":    "success",
        "sentences": [{"text": s, "score": sc} for s, sc in top]
    })
