"""
api/analyze.py — POST /api/analyze
Uses key from app.get_api_key() (set via .env or UI)
"""

import os
import time
import logging
import anthropic
from flask import Blueprint, request, jsonify
from utils.nlp_processor import AIMLProcessor
from utils.prompts       import build_prompt, SYSTEM_PROMPT

logger     = logging.getLogger("NoteAI.Analyze")
analyze_bp = Blueprint("analyze", __name__)
nlp        = AIMLProcessor()

VALID_MODES   = {"summary","keypoints","flashcards","mindmap","quiz","eli5","exam","timeline"}
VALID_LENGTHS = {"concise","standard","detailed"}
VALID_ENGINES = {"claude","nltk","hybrid"}


def get_client():
    # Import here to always get the latest runtime key
    from app import get_api_key
    key = get_api_key()
    if not key:
        raise RuntimeError("NO_KEY")
    return anthropic.Anthropic(api_key=key)


@analyze_bp.route("/analyze", methods=["POST"])
def analyze():
    data = request.get_json(silent=True)
    if not data:
        return jsonify({"error": "Request body must be JSON"}), 400

    notes  = (data.get("notes") or "").strip()
    mode   = data.get("mode",   "summary")
    length = data.get("length", "standard")
    temp   = float(data.get("temperature", 0.7))
    engine = data.get("engine", "claude")

    if not notes:
        return jsonify({"error": "Field 'notes' is required"}), 400
    if len(notes) < 50:
        return jsonify({"error": "Notes too short — add more content (min 50 chars)"}), 400
    if mode   not in VALID_MODES:   return jsonify({"error": f"Invalid mode '{mode}'"}), 400
    if length not in VALID_LENGTHS: return jsonify({"error": f"Invalid length '{length}'"}), 400
    if engine not in VALID_ENGINES: return jsonify({"error": f"Invalid engine '{engine}'"}), 400

    t0    = time.perf_counter()
    stats = nlp.stats(notes)

    try:
        result, label = _dispatch(notes, mode, length, temp, engine, stats)

    except RuntimeError as e:
        if "NO_KEY" in str(e):
            return jsonify({
                "error": "API key not set. Click the key icon (🔑) in the top bar and enter your Anthropic API key."
            }), 503
        return jsonify({"error": str(e)}), 503

    except anthropic.AuthenticationError:
        return jsonify({"error": "API key is invalid. Check that you copied it correctly from console.anthropic.com"}), 401

    except anthropic.RateLimitError:
        return jsonify({"error": "Rate limit reached — wait a moment and try again"}), 429

    except anthropic.APIError as e:
        return jsonify({"error": f"Claude API error: {e}"}), 502

    except Exception as e:
        logger.exception("Unexpected error")
        return jsonify({"error": f"Server error: {e}"}), 500

    ms   = int((time.perf_counter() - t0) * 1000)
    wout = len(result.split())
    comp = max(0, round((1 - wout / max(stats["word_count"], 1)) * 100))

    logger.info("mode=%-12s engine=%-8s in=%4dw out=%4dw %dms", mode, engine, stats["word_count"], wout, ms)

    return jsonify({
        "status": "success",
        "mode":   mode,
        "result": result,
        "meta":   {"input_words": stats["word_count"], "output_words": wout,
                   "compression": f"{comp}%", "model": label, "processing_ms": ms,
                   "top_keywords": stats["top_keywords"]}
    })


def _dispatch(notes, mode, length, temp, engine, stats):
    if engine == "nltk":
        return _nltk(notes, mode, stats), "NLTK (local)"

    prompt = build_prompt(notes, mode, length)

    if engine == "hybrid":
        kws    = ", ".join(stats["top_keywords"])
        prompt = f"[NLP: words={stats['word_count']}, keywords={kws}]\n\n" + prompt
        label  = "Hybrid (NLTK + Claude)"
    else:
        label  = "Claude Sonnet"

    resp = get_client().messages.create(
        model      = os.getenv("CLAUDE_MODEL", "claude-sonnet-4-20250514"),
        max_tokens = int(os.getenv("MAX_TOKENS", 1800)),
        system     = SYSTEM_PROMPT,
        messages   = [{"role": "user", "content": prompt}]
    )
    return resp.content[0].text, label


def _nltk(notes, mode, stats):
    kws    = stats["top_keywords"]
    points = nlp.key_points(notes, n=8)
    summ   = nlp.summarize(notes, n=4)
    bullets = "\n".join(f"- {p}" for p in points)

    if mode == "keypoints":
        return f"### Key Points (NLTK)\n\nESSENTIAL POINTS\n" + \
               "\n".join(f"{i+1}. {p}" for i,p in enumerate(points)) + \
               f"\n\nKEYWORDS\n{', '.join(kws)}"
    if mode == "summary":
        return f"### Summary (NLTK)\n\n{summ}\n\nKEY CONCEPTS\n{bullets}\n\nKEYWORDS\n{', '.join(kws)}"
    return f"### {mode.title()} — NLTK\n\n{summ}\n\nKEY CONCEPTS\n{bullets}\n\nKEYWORDS\n{', '.join(kws)}\n\nNote: Use Claude engine for full '{mode}' output."
