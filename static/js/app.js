/**
 * NoteAI — static/js/app.js
 * ===========================
 * Frontend application logic.
 * Modules: NeuralCanvas · State · Tabs · Metrics ·
 *          Examples · FileUpload · Analysis · Renderer ·
 *          History · CopyExport
 */

'use strict';

/* ═══════════════════════════════════════════════
   1. NEURAL CANVAS — animated background
═══════════════════════════════════════════════ */
const NeuralCanvas = (() => {
  const canvas = document.getElementById('bg-canvas');
  if (!canvas) return;

  const ctx    = canvas.getContext('2d');
  const TEAL   = '0,230,190';
  const BLUE   = '77,166,255';
  const N      = 55;
  const DIST   = 155;
  let nodes    = [], W, H, raf;

  const resize = () => {
    W = canvas.width  = window.innerWidth;
    H = canvas.height = window.innerHeight;
  };

  const node = () => ({
    x:  Math.random() * W,
    y:  Math.random() * H,
    vx: (Math.random() - 0.5) * 0.38,
    vy: (Math.random() - 0.5) * 0.38,
    r:  Math.random() * 1.8 + 0.8,
    c:  Math.random() > 0.5 ? TEAL : BLUE,
    p:  Math.random() * Math.PI * 2
  });

  const init = () => { nodes = Array.from({ length: N }, node); };

  const frame = () => {
    ctx.clearRect(0, 0, W, H);

    nodes.forEach(n => {
      n.x += n.vx; n.y += n.vy; n.p += 0.018;
      if (n.x < 0 || n.x > W) n.vx *= -1;
      if (n.y < 0 || n.y > H) n.vy *= -1;
    });

    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i], b = nodes[j];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d < DIST) {
          ctx.beginPath();
          ctx.strokeStyle = `rgba(${a.c},${(1 - d / DIST) * 0.22})`;
          ctx.lineWidth = 0.55;
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }
    }

    nodes.forEach(n => {
      const g = 0.5 + Math.sin(n.p) * 0.5;
      ctx.beginPath();
      ctx.arc(n.x, n.y, n.r * (1 + g * 0.28), 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${n.c},${0.45 + g * 0.45})`;
      ctx.fill();
    });

    raf = requestAnimationFrame(frame);
  };

  window.addEventListener('resize', () => { resize(); init(); });
  resize(); init(); frame();
})();


/* ═══════════════════════════════════════════════
   2. STATE
═══════════════════════════════════════════════ */
const State = {
  mode:        'summary',
  length:      'standard',
  temperature: 0.7,
  engine:      'claude',
  count:       0,
  history:     JSON.parse(localStorage.getItem('noteai_v2_history') || '[]'),

  save() {
    localStorage.setItem('noteai_v2_history', JSON.stringify(this.history));
  }
};


/* ═══════════════════════════════════════════════
   3. DOM SHORTCUTS
═══════════════════════════════════════════════ */
const $ = id => document.getElementById(id);

const els = {
  input:       $('notesInput'),
  runBtn:      $('runBtn'),
  runLabel:    $('runLabel'),
  runIcon:     $('runIcon'),
  spinIcon:    $('spinIcon'),
  terminal:    $('terminal'),
  termBody:    $('termBody'),
  termCmd:     $('termCmd'),
  termInfo:    $('termInfo'),
  errorPanel:  $('errorPanel'),
  errorText:   $('errorText'),
  charInfo:    $('charInfo'),
  fileInput:   $('fileInput'),
  tempSlider:  $('tempSlider'),
  tempDisplay: $('tempDisplay'),
  engineSel:   $('engineSel'),
  histEmpty:   $('histEmpty'),
  histList:    $('histList'),
  mWords:      $('mWords'),
  mSents:      $('mSents'),
  mRead:       $('mRead'),
  mCompress:   $('mCompress'),
  mCount:      $('mCount'),
};


/* ═══════════════════════════════════════════════
   4. TABS
═══════════════════════════════════════════════ */
document.querySelectorAll('.nav-pill').forEach(pill => {
  pill.addEventListener('click', () => {
    document.querySelectorAll('.nav-pill').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    pill.classList.add('active');
    const tab = $('tab-' + pill.dataset.tab);
    if (tab) tab.classList.add('active');
  });
});


/* ═══════════════════════════════════════════════
   5. MODE SELECTOR
═══════════════════════════════════════════════ */
document.querySelectorAll('.mode-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.mode-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    State.mode = btn.dataset.mode;
  });
});


/* ═══════════════════════════════════════════════
   6. LENGTH SEGMENTED CONTROL
═══════════════════════════════════════════════ */
document.querySelectorAll('.seg-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.seg-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    State.length = btn.dataset.val;
  });
});


/* ═══════════════════════════════════════════════
   7. TEMPERATURE SLIDER
═══════════════════════════════════════════════ */
els.tempSlider?.addEventListener('input', () => {
  State.temperature       = +(els.tempSlider.value / 10).toFixed(1);
  els.tempDisplay.textContent = State.temperature.toFixed(1);
});


/* ═══════════════════════════════════════════════
   8. ENGINE SELECT
═══════════════════════════════════════════════ */
els.engineSel?.addEventListener('change', () => {
  State.engine = els.engineSel.value;
});


/* ═══════════════════════════════════════════════
   9. LIVE METRICS (textarea input)
═══════════════════════════════════════════════ */
function updateMetrics() {
  const text  = els.input?.value || '';
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const sents = text.split(/[.!?]+/).filter(s => s.trim().length > 3).length;
  const read  = Math.max(1, Math.ceil(words / 200));
  const chars = text.length;

  if (els.charInfo)   els.charInfo.textContent   = `${chars.toLocaleString()} chars`;
  if (els.mWords)     els.mWords.textContent      = words.toLocaleString();
  if (els.mSents)     els.mSents.textContent      = sents;
  if (els.mRead)      els.mRead.textContent       = read + 'm';
}

els.input?.addEventListener('input', updateMetrics);


/* ═══════════════════════════════════════════════
   10. EXAMPLE DATA
═══════════════════════════════════════════════ */
const EXAMPLES = {
  biology: `# Cell Biology — Mitosis & Meiosis\n\nMitosis is the process by which eukaryotic cells divide to produce two genetically identical daughter cells. It occurs in somatic (body) cells and is essential for growth, tissue repair, and asexual reproduction.\n\nPhases of Mitosis:\n- Interphase: DNA replication occurs (S-phase). Cell grows. Chromatin loosely packed.\n- Prophase: Chromosomes condense and become visible. Nuclear envelope breaks down. Spindle fibers form from centrosomes.\n- Metaphase: Chromosomes align along the metaphase plate (equator). Spindle fibers attach to kinetochores.\n- Anaphase: Sister chromatids pulled to opposite poles by shortening spindle fibers. Motor proteins (kinesin, dynein) drive movement.\n- Telophase: Two sets of chromosomes reach poles. Nuclear envelopes reform. Chromosomes decondense.\n- Cytokinesis: Cytoplasm divides. Animal cells: cleavage furrow. Plant cells: cell plate.\n\nMeiosis produces haploid gametes through two sequential divisions:\n- Meiosis I (reductive): Homologous chromosomes separate. Crossing over at chiasmata creates genetic variation.\n- Meiosis II (equational): Sister chromatids separate, similar to mitosis.\n- Result: 4 genetically unique haploid cells.\n\nKey Differences — Mitosis vs Meiosis:\n- Mitosis: 2 diploid identical daughters | Meiosis: 4 haploid unique daughters\n- Mitosis: somatic cells | Meiosis: reproductive cells\n- Mitosis: no crossing over | Meiosis: crossing over occurs`,

  history: `# World War II — Causes, Key Events, Legacy\n\nCauses:\n- Treaty of Versailles (1919): harsh reparations on Germany. Hyperinflation, mass unemployment, deep resentment.\n- Rise of Fascism: Hitler/Nazi Party (1933), Mussolini Italy, Japanese militarism.\n- Great Depression (1929): economic collapse weakened democratic governments.\n- Appeasement: Britain and France repeatedly conceded to Hitler (Rhineland 1936, Anschluss 1938, Munich 1938).\n\nKey Events:\n1939: Germany invades Poland (Sept 1) — Blitzkrieg. Britain and France declare war.\n1940: Fall of France. Dunkirk evacuation (338,000 troops). Battle of Britain. Churchill becomes PM.\n1941: Operation Barbarossa — Germany invades USSR (June 22). Pearl Harbor (Dec 7) — USA enters war.\n1942: Stalingrad begins — Eastern Front turning point. Battle of Midway — decisive US Pacific victory.\n1944: D-Day (June 6) — 156,000 Allied troops land in Normandy. Liberation of Paris (Aug 25). Battle of the Bulge.\n1945: Germany surrenders May 8 (V-E Day). Hiroshima (Aug 6), Nagasaki (Aug 9). Japan surrenders Sept 2 (V-J Day).\n\nLegacy:\n- ~70–85 million total deaths. Holocaust: 6 million Jews.\n- United Nations founded 1945.\n- Marshall Plan ($13B) rebuilds Western Europe.\n- Cold War begins. Decolonisation accelerates.\n- Nuremberg Trials establish international war crimes law.`,

  physics: `# Quantum Mechanics — Core Principles\n\nHistorical foundation:\n- 1900: Planck — energy quantisation E=hf (blackbody problem)\n- 1905: Einstein — photoelectric effect using photons\n- 1924: de Broglie — matter waves λ=h/p\n- 1925-26: Heisenberg (matrix mechanics) + Schrödinger (wave mechanics)\n- 1927: Copenhagen interpretation\n\nCore Principles:\n\nWave-Particle Duality: All matter shows both wave and particle properties. Double-slit experiment: electrons create interference pattern (wave) when unobserved; act as particles when measured.\n\nHeisenberg Uncertainty Principle: Δx · Δp ≥ ℏ/2. Cannot simultaneously know exact position and momentum. Intrinsic property of nature, not a measurement limitation.\n\nQuantum Superposition: System exists in multiple states simultaneously until measured. Measurement collapses the superposition. Schrödinger's Cat — macroscopic illustration of superposition paradox.\n\nWave Function ψ: Completely describes quantum state. |ψ|² = probability density of finding particle. Schrödinger equation: iℏ ∂ψ/∂t = Ĥψ.\n\nQuantum Entanglement: Two particles correlated — measuring one instantly determines the other regardless of distance. "Spooky action at a distance" (Einstein). Used in quantum cryptography and teleportation.\n\nApplications: transistors, integrated circuits, lasers, MRI, LED lights, solar cells, electron microscopes.`,

  cs: `# Data Structures & Algorithms — Reference\n\nArrays: Contiguous memory. O(1) random access. O(n) insert/delete middle. Fixed or dynamic size.\n\nLinked Lists: Nodes + pointers. O(n) access. O(1) insert/delete at known position. Types: Singly, Doubly, Circular.\n\nStacks (LIFO): push/pop/peek — O(1). Implementations: array or linked list. Uses: call stack, undo/redo, expression parsing, DFS.\n\nQueues (FIFO): enqueue/dequeue — O(1). Variants: Priority Queue (heap), Deque, Circular. Uses: BFS, scheduling, buffering.\n\nHash Tables: Key→value via hash function. Average O(1) insert/search/delete. Collision: chaining or open addressing. Load factor α=n/m — rehash when α>0.7.\n\nBinary Search Tree: left < node < right. Average O(log n). Worst O(n) if unbalanced.\nAVL Tree: |height difference| ≤ 1 — guaranteed O(log n).\nRed-Black Tree: used in Java TreeMap, C++ std::map.\n\nHeap: Complete binary tree. Min-heap or Max-heap. Insert O(log n). Extract O(log n). Build O(n). Priority queues, heap sort, Dijkstra.\n\nGraphs: Vertices + Edges. Directed/Undirected, Weighted/Unweighted.\nAdjacency Matrix: O(V²) space, O(1) edge lookup.\nAdjacency List: O(V+E) space.\n\nAlgorithms:\n- BFS: Queue-based, shortest path unweighted, O(V+E)\n- DFS: Stack/recursive, topological sort, O(V+E)\n- Dijkstra: Non-negative weights, O((V+E) log V)\n- Merge Sort: O(n log n) stable\n- Quick Sort: O(n log n) avg, O(n²) worst\n\nBig O: O(1) < O(log n) < O(n) < O(n log n) < O(n²) < O(2ⁿ)`
};

document.querySelectorAll('.example-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const data = EXAMPLES[btn.dataset.key];
    if (data && els.input) {
      els.input.value = data;
      updateMetrics();
      els.input.focus();
    }
  });
});


/* ═══════════════════════════════════════════════
   11. FILE UPLOAD
═══════════════════════════════════════════════ */
els.fileInput?.addEventListener('change', e => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = ev => { els.input.value = ev.target.result; updateMetrics(); };
  reader.readAsText(file);
  els.fileInput.value = '';
});

// Clear button
$('clearBtn')?.addEventListener('click', () => {
  els.input.value = '';
  updateMetrics();
  hideTerminal();
});


/* ═══════════════════════════════════════════════
   12. KEYBOARD SHORTCUT — Ctrl/Cmd + Enter
═══════════════════════════════════════════════ */
document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
    e.preventDefault();
    runAnalysis();
  }
});


/* ═══════════════════════════════════════════════
   13. ANALYSIS — main function
═══════════════════════════════════════════════ */
els.runBtn?.addEventListener('click', runAnalysis);

async function runAnalysis() {
  const notes = (els.input?.value || '').trim();

  if (!notes)           return showError('Please paste your study notes first.');
  if (notes.length < 80) return showError('Too short — add at least a few paragraphs.');

  const t0   = Date.now();
  const wIn  = notes.trim().split(/\s+/).length;

  setLoading(true);
  hideError();
  showShimmer();

  // Update terminal command label
  if (els.termCmd) {
    els.termCmd.textContent =
      `${State.mode} --length ${State.length} --temp ${State.temperature} --engine ${State.engine}`;
  }

  try {
    const result = await callAPI(notes);
    const elapsed = Date.now() - t0;
    const wOut    = result.trim().split(/\s+/).length;
    const ratio   = wIn > 0 ? Math.round((1 - wOut / wIn) * 100) : 0;

    // Update metrics
    if (ratio > 0 && els.mCompress) els.mCompress.textContent = ratio + '%';
    State.count++;
    if (els.mCount) els.mCount.textContent = State.count;

    renderOutput(result, wIn, wOut, elapsed);

    // Save history
    addHistory({
      mode:      State.mode,
      length:    State.length,
      engine:    State.engine,
      preview:   result.replace(/#+/g, '').split('\n').find(l => l.trim()) || 'Analysis',
      result,
      notes:     notes.slice(0, 300),
      ts:        new Date().toLocaleString()
    });

  } catch (err) {
    hideTerminal();
    showError('Error: ' + err.message);
  } finally {
    setLoading(false);
  }
}


/* ─── API call — routes through Flask backend ─── */
async function callAPI(notes) {
  // All requests go to the Flask backend at /api/analyze
  // Flask holds the ANTHROPIC_API_KEY securely in .env — never exposed to browser
  const res = await fetch('/api/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      notes,
      mode:        State.mode,
      length:      State.length,
      temperature: State.temperature,
      engine:      State.engine
    })
  });

  const data = await res.json();

  if (!res.ok) {
    throw new Error(data.error || `Server error (HTTP ${res.status})`);
  }

  return data.result || '';
}


/* ─── Prompt builder ─────────────────────────  */
function buildPrompt(notes, mode, length) {
  const c = { concise: [5,6,4], standard: [8,9,6], detailed: [12,14,8] }[length] || [8,9,6];
  const [bullets, cards, questions] = c;

  const T = {
    summary:    `Analyze and summarize the following study notes.\n\nFormat EXACTLY:\n### [Topic Title]\n\n[2–3 sentence overview]\n\nKEY CONCEPTS\n[${bullets} bullet points starting with -]\n\nBOTTOM LINE\n[1–2 sentence takeaway]\n\nKEYWORDS\n[10 comma-separated terms]\n\nNOTES:\n${notes}`,
    keypoints:  `Extract the ${bullets} most important key points.\n\nFormat EXACTLY:\n### Key Points: [Topic]\n\n[1-sentence context]\n\nESSENTIAL POINTS\n[Numbered list of ${bullets} points]\n\nCRITICAL INSIGHT\n[Most important single concept]\n\nNOTES:\n${notes}`,
    flashcards: `Create ${cards} study flashcards.\n\nFormat EXACTLY for each:\nCARD N:\nQ: [question]\nA: [answer in 1–3 sentences]\n\nMix definition, application, comparison, cause-effect questions.\n\nNOTES:\n${notes}`,
    mindmap:    `Create a text mind map.\n\nFormat EXACTLY:\n### Mind Map: [Topic]\n\nCENTRAL CONCEPT\n[one sentence]\n\nMAIN BRANCHES\n1. [Name]\n   → [sub-concept — explanation]\n   → [sub-concept]\n\n[Continue for ${Math.ceil(bullets/2)} branches]\n\nCONNECTIONS\n[2–3 cross-links between branches]\n\nNOTES:\n${notes}`,
    quiz:       `Create a ${questions}-question multiple-choice quiz.\n\nFormat EXACTLY:\nQ1. [question]\nA) [option]\nB) [option]\nC) [option]\nD) [option]\n✓ Answer: [Letter] — [explanation]\n\n[Continue Q2–Q${questions}]\n\nSCORE GUIDE\n${questions}/${questions} = Mastery | ${questions-2}–${questions-1} = Strong | Below ${questions-2} = Review\n\nNOTES:\n${notes}`,
    eli5:       `Explain simply for a complete beginner.\n\nFormat EXACTLY:\n### Simply Explained: [Topic]\n\nTHE BIG IDEA\n[core concept with everyday analogy]\n\nBREAKING IT DOWN\n[${bullets} simple bullet points — plain language]\n\nA SIMPLE ANALOGY\n[one memorable comparison]\n\nWHY IT MATTERS\n[practical relevance in 2–3 plain sentences]\n\nNOTES:\n${notes}`,
    exam:       `Create an exam preparation guide.\n\nFormat EXACTLY:\n### Exam Prep: [Topic]\n\nMOST LIKELY TESTED\n[Top ${Math.min(bullets,8)} concepts ranked]\n\nDEFINITIONS TO KNOW\n[key terms with precise definitions]\n\nCONCEPTS REQUIRING DEEP UNDERSTANDING\n[ideas needing true comprehension]\n\nCOMMON MISTAKES TO AVOID\n[4 specific student errors]\n\nPRACTICE QUESTIONS\n[${Math.floor(questions/2)} short-answer Q&A]\n\nNOTES:\n${notes}`,
    timeline:   `Extract and organize chronological information.\n\nFormat EXACTLY:\n### Timeline: [Topic]\n\nCONTEXT\n[1-sentence overview]\n\nCHRONOLOGICAL ORDER\n[DATE/STEP] → [Event] — [1–2 sentence significance]\n\nTURNING POINTS\n[2–3 most pivotal moments and why]\n\nLEGACY & IMPACT\n[consequences and lasting effects]\n\nNOTES:\n${notes}`
  };

  return T[mode] || T.summary;
}


/* ═══════════════════════════════════════════════
   14. OUTPUT RENDERER
═══════════════════════════════════════════════ */
function renderOutput(raw, wIn, wOut, ms) {
  const lines = raw.split('\n');
  let html = '', inList = false, inQuiz = false;
  const cards = [];
  let card = null;

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (!trimmed) { if (inList) { html += '</ul>'; inList = false; } continue; }

    // H3 title
    if (trimmed.startsWith('###')) {
      if (inList)  { html += '</ul>'; inList = false; }
      if (inQuiz)  { html += '</div>'; inQuiz = false; }
      html += `<div class="out-h1">${esc(trimmed.replace(/^###\s*/, ''))}</div>`;
      continue;
    }

    // CARD marker
    if (/^CARD\s*\d+:/i.test(trimmed)) {
      if (inList) { html += '</ul>'; inList = false; }
      card = { q: '', a: '' }; continue;
    }
    if (card) {
      if (trimmed.startsWith('Q:')) { card.q = trimmed.slice(2).trim(); continue; }
      if (trimmed.startsWith('A:')) { card.a = trimmed.slice(2).trim(); cards.push({...card}); card = null; continue; }
    }

    // ALL CAPS section label
    if (/^[A-Z][A-Z &()\-\/:.]{3,}$/.test(trimmed) && trimmed.length < 55) {
      if (inList) { html += '</ul>'; inList = false; }
      if (inQuiz) { html += '</div>'; inQuiz = false; }
      html += `<div class="out-section">${esc(trimmed)}</div>`;
      continue;
    }

    // Quiz Q line
    if (/^Q\d+\./.test(trimmed)) {
      if (inList) { html += '</ul>'; inList = false; }
      if (inQuiz) html += '</div>';
      html += `<div class="quiz-block"><div class="quiz-q">${esc(trimmed)}</div>`;
      inQuiz = true; continue;
    }

    // Quiz options
    if (/^[ABCD]\)/.test(trimmed)) {
      html += `<div class="quiz-opt">${esc(trimmed)}</div>`; continue;
    }

    // Quiz answer / score guide
    if (trimmed.startsWith('✓') || /^Answer:/i.test(trimmed)) {
      if (inQuiz) { html += `<div class="quiz-ans">${esc(trimmed)}</div></div>`; inQuiz = false; }
      continue;
    }
    if (/^SCORE GUIDE/i.test(trimmed)) {
      if (inList) { html += '</ul>'; inList = false; }
      html += `<div class="out-section">Score Guide</div><div class="out-p" style="color:var(--muted)">${esc(trimmed.replace(/^SCORE GUIDE\s*[:\-]?\s*/i,''))}</div>`;
      continue;
    }

    // Bullet / numbered / arrow list
    if (/^[-•]/.test(trimmed) || /^\d+\.\s/.test(trimmed) || /^\[.+?\]\s*→/.test(trimmed) || /^→/.test(trimmed)) {
      if (!inList) { html += '<ul class="out-list">'; inList = true; }
      const text = trimmed.replace(/^[-•]\s*/, '').replace(/^\d+\.\s*/, '').replace(/^→\s*/, '');
      html += `<li>${inline(text)}</li>`;
      continue;
    }

    // Indented sub-point (mind map)
    if (lines[i].startsWith('   →') || lines[i].startsWith('\t→')) {
      if (!inList) { html += '<ul class="out-list">'; inList = true; }
      html += `<li style="color:var(--muted);padding-left:16px">${esc(trimmed.replace(/^→\s*/,''))}</li>`;
      continue;
    }

    if (inList) { html += '</ul>'; inList = false; }

    // Tag cloud — lots of commas, no periods
    const parts = trimmed.split(',');
    if (parts.length >= 4 && !trimmed.includes('.') && trimmed.length < 350) {
      html += '<div class="tag-cloud">' +
        parts.map(t => t.trim()).filter(Boolean)
             .map(t => `<span class="out-tag">${esc(t)}</span>`).join('') +
        '</div>';
      continue;
    }

    // Paragraph
    html += `<div class="out-p">${inline(trimmed)}</div>`;
  }

  if (inList) html += '</ul>';
  if (inQuiz) html += '</div>';

  // Inject flashcards
  if (cards.length > 0) {
    html += '<div class="out-section">Flashcards</div><div class="fc-grid">' +
      cards.map((fc, i) => `
        <div class="fc-card">
          <div class="fc-q-label">Question ${i+1}</div>
          <div class="fc-question">${esc(fc.q)}</div>
          <div class="fc-a-label">Answer</div>
          <div class="fc-answer">${esc(fc.a)}</div>
        </div>`).join('') +
      '</div>';
  }

  els.termBody.innerHTML = html;
  els.terminal.style.display = 'block';

  const ratio = wIn > 0 ? Math.round((1 - wOut / wIn) * 100) : 0;
  if (els.termInfo) {
    els.termInfo.textContent =
      `✓ ${(ms/1000).toFixed(1)}s · ${wIn}→${wOut} words · ${ratio > 0 ? ratio+'% compressed' : 'expanded'} · ${State.engine}`;
  }

  els.terminal.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

// Inline markdown: **bold** and `code`
function inline(str) {
  return esc(str)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/`(.+?)`/g,       '<code style="background:rgba(0,230,190,0.1);color:var(--teal);padding:1px 5px;border-radius:3px;font-size:11px">$1</code>');
}

function esc(s) {
  return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

/* ── Shimmer skeleton ───────────────────────── */
function showShimmer() {
  els.terminal.style.display = 'block';
  els.termBody.innerHTML = [
    [60, 28, 20], [90, 14, 10], [75, 14, 10], [82, 14, 10],
    [30, 10, 24], [88, 14, 10], [70, 14, 10], [80, 14, 10], [65, 14, 10]
  ].map(([w,h,mt]) =>
    `<div class="shimmer" style="width:${w}%;height:${h}px;margin-top:${mt}px"></div>`
  ).join('');
  if (els.termInfo) els.termInfo.textContent = 'Processing with NLP engine...';
}

function hideTerminal() { els.terminal.style.display = 'none'; }


/* ═══════════════════════════════════════════════
   15. UI STATE HELPERS
═══════════════════════════════════════════════ */
function setLoading(on) {
  els.runBtn.disabled = on;
  els.runIcon?.classList.toggle('hidden', on);
  els.spinIcon?.classList.toggle('hidden', !on);
  if (els.runLabel) els.runLabel.textContent = on ? 'Processing...' : 'Run Analysis';
}

function showError(msg) {
  if (els.errorText)  els.errorText.textContent = msg;
  if (els.errorPanel) els.errorPanel.style.display = 'flex';
}

function hideError() {
  if (els.errorPanel) els.errorPanel.style.display = 'none';
}

$('closeError')?.addEventListener('click', hideError);


/* ═══════════════════════════════════════════════
   16. COPY + EXPORT
═══════════════════════════════════════════════ */
$('copyBtn')?.addEventListener('click', () => {
  navigator.clipboard.writeText(els.termBody?.innerText || '').then(() => {
    const btn = $('copyBtn');
    btn.textContent = '✓ Copied!';
    setTimeout(() => btn.textContent = '⎘ Copy', 2000);
  });
});

$('exportBtn')?.addEventListener('click', () => {
  const blob = new Blob([els.termBody?.innerText || ''], { type: 'text/plain' });
  const a    = Object.assign(document.createElement('a'), {
    href:     URL.createObjectURL(blob),
    download: `noteai_${State.mode}_${Date.now()}.txt`
  });
  a.click();
  URL.revokeObjectURL(a.href);
});

$('closeTermBtn')?.addEventListener('click', hideTerminal);


/* ═══════════════════════════════════════════════
   17. HISTORY
═══════════════════════════════════════════════ */
function addHistory(item) {
  State.history.unshift(item);
  if (State.history.length > 25) State.history.pop();
  State.save();
  renderHistory();
}

function renderHistory() {
  if (!els.histList) return;

  if (State.history.length === 0) {
    els.histEmpty.style.display = 'block';
    els.histList.innerHTML = '';
    return;
  }

  els.histEmpty.style.display = 'none';
  els.histList.innerHTML = State.history.map((h, i) => `
    <div class="history-card" data-i="${i}">
      <span class="history-mode">${h.mode.toUpperCase()}</span>
      <div class="history-info">
        <div class="history-title">${esc(h.preview.slice(0, 85))}</div>
        <div class="history-meta">${h.ts} · ${h.length} · ${h.engine}</div>
      </div>
    </div>`).join('');

  els.histList.querySelectorAll('.history-card').forEach(card => {
    card.addEventListener('click', () => {
      const h = State.history[+card.dataset.i];
      if (!h) return;
      els.input.value = h.notes;
      updateMetrics();
      renderOutput(h.result, 0, 0, 0);
      // Switch to analyze tab
      document.querySelector('[data-tab="analyze"]')?.click();
    });
  });
}

renderHistory();


/* ═══════════════════════════════════════════════
   API KEY MODAL — set key via UI, sent to Flask
═══════════════════════════════════════════════ */
const KeyManager = (() => {
  const overlay    = document.getElementById('keyModalOverlay');
  const input      = document.getElementById('apiKeyInput');
  const saveBtn    = document.getElementById('saveApiKey');
  const feedback   = document.getElementById('keyFeedback');
  const toggleBtn  = document.getElementById('toggleKeyVis');
  const openBtn    = document.getElementById('openKeyModal');
  const closeBtn   = document.getElementById('closeKeyModal');
  const keyDot     = document.getElementById('keyDot');
  const keyText    = document.getElementById('keyStatusText');
  const keyBtn     = document.getElementById('openKeyModal');
  const banner     = document.getElementById('keyBanner');
  const bannerBtn  = document.getElementById('keyBannerBtn');

  function open()  { overlay?.classList.add('open'); input?.focus(); }
  function close() { overlay?.classList.remove('open'); clearFeedback(); }

  function clearFeedback() {
    if (feedback) { feedback.textContent = ''; feedback.className = 'key-modal-feedback'; }
  }

  function setFeedback(msg, type) {
    if (!feedback) return;
    feedback.textContent = msg;
    feedback.className   = 'key-modal-feedback ' + type;
  }

  function setConnected(preview) {
    if (keyDot) { keyDot.style.background = '#00e6be'; keyDot.style.boxShadow = '0 0 7px #00e6be'; }
    if (keyText) keyText.textContent = preview || 'Key Connected';
    if (keyBtn)  { keyBtn.textContent = '🔑 Change Key'; keyBtn.className = 'key-btn connected'; }
    if (banner)  banner.style.display = 'none';
  }

  function setDisconnected() {
    if (keyDot) { keyDot.style.background = '#ff4d6d'; keyDot.style.boxShadow = '0 0 7px #ff4d6d'; }
    if (keyText) keyText.textContent = 'API Key Not Set';
    if (keyBtn)  { keyBtn.textContent = '🔑 Set Key'; keyBtn.className = 'key-btn'; }
    if (banner)  banner.style.display = 'flex';
  }

  async function checkStatus() {
    try {
      const res  = await fetch('/api/key-status');
      const data = await res.json();
      if (data.has_key) setConnected(data.preview);
      else              setDisconnected();
    } catch { setDisconnected(); }
  }

  async function save() {
    const key = (input?.value || '').trim();
    if (!key) { setFeedback('Please paste your API key', 'error'); return; }
    if (!key.startsWith('sk-ant-')) { setFeedback('Key must start with sk-ant-', 'error'); return; }

    saveBtn.disabled    = true;
    saveBtn.textContent = 'Connecting...';
    clearFeedback();

    try {
      const res  = await fetch('/api/set-key', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ api_key: key })
      });
      const data = await res.json();

      if (res.ok) {
        setFeedback('✓ Key saved — Claude engine ready!', 'success');
        setConnected(key.slice(0, 14) + '...');
        if (input) input.value = '';
        setTimeout(close, 1400);
      } else {
        setFeedback('✗ ' + (data.error || 'Failed to save key'), 'error');
      }
    } catch (e) {
      setFeedback('✗ Could not reach Flask server', 'error');
    } finally {
      saveBtn.disabled    = false;
      saveBtn.textContent = 'Save & Connect';
    }
  }

  // Events
  openBtn?.addEventListener('click',  open);
  closeBtn?.addEventListener('click', close);
  bannerBtn?.addEventListener('click', open);
  saveBtn?.addEventListener('click',  save);

  overlay?.addEventListener('click', e => { if (e.target === overlay) close(); });

  toggleBtn?.addEventListener('click', () => {
    if (!input) return;
    input.type = input.type === 'password' ? 'text' : 'password';
  });

  input?.addEventListener('keydown', e => { if (e.key === 'Enter') save(); });

  // Check key status on page load
  checkStatus();

  return { open, close, checkStatus, setConnected, setDisconnected };
})();
