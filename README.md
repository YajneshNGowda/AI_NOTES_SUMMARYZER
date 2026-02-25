# NoteAI v2.1 — Intelligent Study Summarizer

> AI-powered study notes analysis with Python, Flask, AIML/NLTK, and Claude LLM.

---

## Project Structure

```
noteai/
│
├── app.py                      ← Flask app factory + entry point
│
├── api/                        ← REST API blueprints
│   ├── __init__.py
│   ├── analyze.py              ← POST /api/analyze  (main endpoint)
│   ├── nlp.py                  ← POST /api/nlp/*    (local NLTK routes)
│   └── status.py               ← GET  /api/status   (health check)
│
├── config/                     ← Configuration
│   ├── __init__.py
│   └── settings.py             ← Config class (env vars)
│
├── utils/                      ← Shared utilities
│   ├── __init__.py
│   ├── nlp_processor.py        ← AIML/NLTK pipeline (AIMLProcessor class)
│   └── prompts.py              ← All Claude prompt templates
│
├── templates/
│   └── index.html              ← Main frontend HTML
│
├── static/
│   ├── css/
│   │   └── style.css           ← All styling
│   └── js/
│       └── app.js              ← Frontend logic
│
├── requirements.txt            ← Python dependencies
├── .env.example                ← Environment variable template
└── README.md
```

---

## Quick Start

```bash
# 1. Install Python dependencies
pip install -r requirements.txt

# 2. Set up environment
cp .env.example .env
# Edit .env → add your ANTHROPIC_API_KEY

# 3. Download NLTK data
python -c "
import nltk
nltk.download('punkt')
nltk.download('stopwords')
nltk.download('averaged_perceptron_tagger')
print('NLTK ready')
"

# 4. Start Flask server
python app.py
# → Running on http://localhost:5000

# 5. Open browser → http://localhost:5000
```

---

## API Endpoints

| Method | Path                  | Description                         |
|--------|-----------------------|-------------------------------------|
| GET    | `/api/status`         | Server health + engine availability |
| POST   | `/api/analyze`        | Main AI analysis (all modes)        |
| POST   | `/api/nlp/extract`    | Local NLTK extraction (no LLM)      |
| POST   | `/api/nlp/stats`      | Text statistics only                |
| POST   | `/api/nlp/keywords`   | Keyword extraction                  |
| POST   | `/api/nlp/sentences`  | Scored sentence extraction          |

### POST `/api/analyze` — Body
```json
{
  "notes":       "Your study content...",
  "mode":        "summary",
  "length":      "standard",
  "temperature": 0.7,
  "engine":      "claude"
}
```

**mode:** `summary | keypoints | flashcards | mindmap | quiz | eli5 | exam | timeline`  
**length:** `concise | standard | detailed`  
**engine:** `claude | nltk | hybrid`

---

## Technology Stack

| Layer       | Technology                          |
|-------------|-------------------------------------|
| Frontend    | HTML5, CSS3 (custom), Vanilla JS    |
| Animation   | Canvas API (neural network viz)     |
| Backend     | Python 3.11, Flask 3.x              |
| AI / LLM    | Anthropic Claude Sonnet             |
| NLP / AIML  | NLTK — tokenization, TF scoring,    |
|             | extractive summarization            |
| Config      | python-dotenv                       |
| CORS        | flask-cors                          |

---

## AIML / NLP Pipeline (utils/nlp_processor.py)

The `AIMLProcessor` class implements a local NLP pipeline:

1. **clean()** — Strip markdown, collapse whitespace
2. **sentences()** — NLTK `sent_tokenize` or regex fallback
3. **words()** — Tokenize + filter stopwords + punctuation
4. **keywords()** — NLTK `FreqDist` frequency analysis
5. **score_sentences()** — TF-weighted sentence importance scoring with heuristic boosts (numbers, named entities, length)
6. **summarize()** — Top-N sentence extractive summarization
7. **key_points()** — Most informative sentences
8. **stats()** — Full text statistics (word count, read time, keywords)

This runs completely offline — no API key needed when using `engine: "nltk"`.

---

## Features

- 8 Analysis Modes (Summary, Key Points, Flashcards, Mind Map, Quiz, ELI5, Exam Prep, Timeline)
- 3 Processing Engines (Claude LLM, local NLTK, Hybrid)
- Adjustable temperature and output length
- File upload (.txt / .md)
- 4 built-in example datasets
- Session history with localStorage
- Export results to .txt
- Full REST API with Blueprints architecture
- Works as a standalone frontend (direct API calls) or full-stack (Flask serves everything)
