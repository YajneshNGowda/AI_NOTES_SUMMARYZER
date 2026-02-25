"""
utils/prompts.py
================
All Claude prompt templates for each analysis mode.
Keeps prompt logic separate from API route handlers.
"""

from typing import Literal

Mode   = Literal["summary", "keypoints", "flashcards", "mindmap", "quiz", "eli5", "exam", "timeline"]
Length = Literal["concise", "standard", "detailed"]


SYSTEM_PROMPT = (
    "You are NoteAI, an expert academic study assistant powered by an AIML and NLP pipeline. "
    "You transform raw study notes into clear, structured, educationally rich content. "
    "Always produce well-formatted, precise output that directly helps students learn. "
    "Use the formatting structure given in each prompt exactly."
)

# Bullet / card / question counts per length
_COUNTS = {
    "concise":  dict(bullets=5,  cards=6,  questions=4),
    "standard": dict(bullets=8,  cards=9,  questions=6),
    "detailed": dict(bullets=12, cards=14, questions=8),
}


def build_prompt(notes: str, mode: Mode, length: Length) -> str:
    c = _COUNTS.get(length, _COUNTS["standard"])

    templates = {

        "summary": f"""Analyze and summarize the following study notes.

Format your response EXACTLY as shown:

### [Descriptive Topic Title]

[2–3 sentence overview of what this material covers and its academic significance]

KEY CONCEPTS
- [concept with brief explanation]
[repeat for {c['bullets']} concepts total]

BOTTOM LINE
[The single most important takeaway in 1–2 sentences]

KEYWORDS
[10 comma-separated subject-specific terms]

─────────────────────────────────────────
STUDY NOTES:
{notes}""",

        "keypoints": f"""Extract and rank the most critical points from these study notes.

Format EXACTLY:

### Key Points: [Topic]

[1-sentence context for why these points matter]

ESSENTIAL POINTS
[Numbered list of {c['bullets']} key points ranked by importance.
Each point: 1–2 sentences that stand alone as a study fact.]

CRITICAL INSIGHT
[The single concept a student must understand above all else]

─────────────────────────────────────────
NOTES:
{notes}""",

        "flashcards": f"""Create {c['cards']} high-quality study flashcards from these notes.

Format EXACTLY (repeat for every card):

CARD 1:
Q: [Question testing genuine understanding, not just recall]
A: [Clear, complete answer in 1–3 sentences]

CARD 2:
Q: ...
A: ...

[Continue through CARD {c['cards']}]

Mix question types: definition, application, comparison, cause-effect.

─────────────────────────────────────────
NOTES:
{notes}""",

        "mindmap": f"""Create a structured text mind map from these notes.

Format EXACTLY:

### Mind Map: [Central Topic]

CENTRAL CONCEPT
[One precise sentence describing the core idea]

MAIN BRANCHES
1. [Branch Name]
   → [sub-concept — brief explanation]
   → [sub-concept — brief explanation]
   → [sub-concept — brief explanation]

2. [Branch Name]
   → [sub-concept]
   → [sub-concept]

[Continue for all major themes — aim for {c['bullets'] // 2 + 1} branches]

CONNECTIONS
[2–3 important relationships or cross-links between branches]

─────────────────────────────────────────
NOTES:
{notes}""",

        "quiz": f"""Create a {c['questions']}-question multiple-choice quiz from these notes.

Format EXACTLY for each question:

Q1. [Clear question testing comprehension]
A) [option]
B) [option]
C) [option]
D) [option]
✓ Answer: [Letter] — [1-sentence explanation of why this is correct]

[Continue Q2 through Q{c['questions']}]

SCORE GUIDE
{c['questions']}/{c['questions']} = Mastery | {c['questions']-2}–{c['questions']-1} = Strong | Below {c['questions']-2} = Review needed

─────────────────────────────────────────
NOTES:
{notes}""",

        "eli5": f"""Explain these study notes simply for someone with no prior knowledge.

Format EXACTLY:

### Simply Explained: [Topic]

THE BIG IDEA
[Explain the core concept using a relatable everyday analogy]

BREAKING IT DOWN
[{c['bullets']} simple bullet points. Plain language only.
Define any technical term immediately when you use it.]

A SIMPLE ANALOGY
[One memorable comparison that makes the whole topic click]

WHY IT MATTERS
[Real-world relevance in 2–3 plain sentences]

─────────────────────────────────────────
NOTES:
{notes}""",

        "exam": f"""Create a comprehensive exam preparation guide from these notes.

Format EXACTLY:

### Exam Prep: [Topic]

MOST LIKELY TESTED
[Top {min(c['bullets'], 8)} concepts most likely to appear — ranked 1 to {min(c['bullets'], 8)}]

DEFINITIONS TO KNOW
[Key terms with precise, exam-ready definitions]

CONCEPTS REQUIRING DEEP UNDERSTANDING
[Ideas that require real comprehension, not memorization]

COMMON MISTAKES TO AVOID
[4 specific errors students typically make on this topic]

PRACTICE QUESTIONS
[{c['questions'] // 2} short-answer questions with model answers]

─────────────────────────────────────────
NOTES:
{notes}""",

        "timeline": f"""Extract and organize all chronological or sequential information from these notes.

Format EXACTLY:

### Timeline: [Topic]

CONTEXT
[1-sentence overview of the time period or sequence]

CHRONOLOGICAL ORDER
[DATE or STEP] → [Event or Development] — [1–2 sentence significance]
[Repeat for every chronological item — most specific to least if mixed]

TURNING POINTS
[2–3 most pivotal moments and exactly why they changed things]

LEGACY & IMPACT
[What this sequence led to — consequences and lasting effects]

─────────────────────────────────────────
NOTES:
{notes}"""
    }

    return templates.get(mode, templates["summary"])
