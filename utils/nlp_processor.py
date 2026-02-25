"""
utils/nlp_processor.py
=======================
AIML-inspired NLP processor using NLTK.
Handles keyword extraction, sentence scoring,
extractive summarization and text statistics.
No LLM required — runs fully offline.
"""

import re
import string
import logging
from typing import List, Tuple, Dict

logger = logging.getLogger("NoteAI.NLP")

# ── Try importing NLTK ────────────────────────
try:
    import nltk
    from nltk.tokenize import sent_tokenize, word_tokenize
    from nltk.corpus   import stopwords
    from nltk.probability import FreqDist
    from nltk.stem     import PorterStemmer

    for resource in ("punkt", "punkt_tab", "stopwords", "averaged_perceptron_tagger"):
        try:
            nltk.download(resource, quiet=True)
        except Exception:
            pass

    NLTK_OK = True
    logger.info("NLTK loaded successfully")

except ImportError:
    NLTK_OK = False
    logger.warning("NLTK not installed — falling back to regex tokenizer")


# ════════════════════════════════════════════════
class AIMLProcessor:
    """
    Local NLP pipeline for study-note analysis.

    Pipeline:
        raw text → clean → tokenize → score → extract → structure
    """

    ACADEMIC_STOPWORDS = {
        "also", "however", "therefore", "thus", "furthermore",
        "moreover", "additionally", "nevertheless", "although",
        "example", "examples", "including", "since", "often",
        "many", "several", "various", "used", "use", "using",
        "make", "makes", "made", "first", "second", "third",
        "one", "two", "three", "another", "different", "new",
        "important", "note", "see", "given", "consider"
    }

    def __init__(self):
        self.stemmer    = PorterStemmer() if NLTK_OK else None
        self.stop_words = (
            set(stopwords.words("english")) | self.ACADEMIC_STOPWORDS
            if NLTK_OK else self.ACADEMIC_STOPWORDS
        )

    # ── 1. Clean ──────────────────────────────
    def clean(self, text: str) -> str:
        text = re.sub(r"#+ *",        "",  text)   # markdown headers
        text = re.sub(r"\*{1,3}",     "",  text)   # bold/italic
        text = re.sub(r"\[.*?\]\(.*?\)", "", text)  # links
        text = re.sub(r"`{1,3}.*?`{1,3}", "", text, flags=re.S)  # code
        text = re.sub(r"\s+",         " ", text)   # whitespace
        return text.strip()

    # ── 2. Tokenize ───────────────────────────
    def sentences(self, text: str) -> List[str]:
        if NLTK_OK:
            return [s.strip() for s in sent_tokenize(text) if len(s.strip()) > 15]
        return [s.strip() for s in re.split(r"(?<=[.!?])\s+", text) if len(s.strip()) > 15]

    def words(self, text: str) -> List[str]:
        raw = word_tokenize(text.lower()) if NLTK_OK else re.findall(r"\b[a-z]{3,}\b", text.lower())
        return [
            w for w in raw
            if w not in self.stop_words
            and w not in string.punctuation
            and len(w) > 2
            and not w.isdigit()
        ]

    # ── 3. Keyword extraction ─────────────────
    def keywords(self, text: str, n: int = 12) -> List[str]:
        tokens = self.words(self.clean(text))
        if NLTK_OK:
            return [w for w, _ in FreqDist(tokens).most_common(n)]
        freq: Dict[str, int] = {}
        for w in tokens:
            freq[w] = freq.get(w, 0) + 1
        return sorted(freq, key=freq.get, reverse=True)[:n]

    # ── 4. Sentence scoring (TF-weighted) ─────
    def score_sentences(self, text: str) -> List[Tuple[str, float]]:
        sents    = self.sentences(text)
        tokens   = self.words(self.clean(text))
        freq: Dict[str, int] = {}
        for t in tokens:
            freq[t] = freq.get(t, 0) + 1

        scored = []
        for sent in sents:
            ws = self.words(sent.lower())
            if not ws:
                scored.append((sent, 0.0))
                continue
            score = sum(freq.get(w, 0) for w in ws) / len(ws)
            # Heuristic boosts
            if re.search(r"\d",             sent): score *= 1.25   # numbers
            if re.search(r"[A-Z][a-z]{4,}", sent): score *= 1.15   # named entities
            if len(sent.split()) < 8:              score *= 0.70   # too short
            if len(sent.split()) > 50:             score *= 0.85   # too long
            scored.append((sent, round(score, 4)))

        return scored

    # ── 5. Extractive summarisation ───────────
    def summarize(self, text: str, n: int = 5) -> str:
        scored = self.score_sentences(text)
        order  = [s[0] for s in scored]
        top    = sorted(scored, key=lambda x: x[1], reverse=True)[:n]
        result = sorted(top, key=lambda x: order.index(x[0]))
        return " ".join(s[0] for s in result)

    # ── 6. Key points ─────────────────────────
    def key_points(self, text: str, n: int = 8) -> List[str]:
        scored = self.score_sentences(text)
        return [
            s[0].strip()
            for s in sorted(scored, key=lambda x: x[1], reverse=True)[:n]
            if len(s[0].strip()) > 20
        ]

    # ── 7. Full statistics ────────────────────
    def stats(self, text: str) -> Dict:
        w = text.strip().split()
        s = self.sentences(text)
        return {
            "word_count":       len(w),
            "sentence_count":   len(s),
            "char_count":       len(text),
            "read_time_min":    max(1, round(len(w) / 200)),
            "avg_sent_length":  round(len(w) / max(len(s), 1), 1),
            "top_keywords":     self.keywords(text, n=10),
            "nltk_available":   NLTK_OK
        }
