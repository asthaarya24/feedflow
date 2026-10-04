/**
 * ui.js — UI controller
 *
 * Handles:
 *   - Tab navigation
 *   - Topic tag toggles
 *   - Calling the simulation engine
 *   - Rendering all result panels
 */

/* ── State ── */
let selectedTopics = ["tech", "science"];

/* ── Init ── */
document.addEventListener("DOMContentLoaded", () => {
  renderTopicTags();
  setupNavTabs();
});

/* ── Topic Tags ── */
function renderTopicTags() {
  const grid = document.getElementById("topicGrid");
  grid.innerHTML = "";
  TOPICS.forEach(topic => {
    const tag = document.createElement("span");
    tag.className = "topic-tag" + (selectedTopics.includes(topic) ? " active" : "");
    tag.textContent = topic;
    tag.addEventListener("click", () => toggleTopic(topic, tag));
    grid.appendChild(tag);
  });
}

function toggleTopic(topic, el) {
  if (selectedTopics.includes(topic)) {
    if (selectedTopics.length > 1) {
      selectedTopics = selectedTopics.filter(t => t !== topic);
      el.classList.remove("active");
    }
  } else {
    if (selectedTopics.length < 4) {
      selectedTopics.push(topic);
      el.classList.add("active");
    }
  }
}

/* ── Tab Navigation ── */
function setupNavTabs() {
  document.querySelectorAll(".nav-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const tabId = btn.dataset.tab;

      document.querySelectorAll(".nav-btn").forEach(b => b.classList.remove("active"));
      document.querySelectorAll(".tab-panel").forEach(p => p.classList.remove("active"));

      btn.classList.add("active");
      document.getElementById("tab-" + tabId).classList.add("active");
    });
  });
}

/* ── Main Simulation Entry Point ── */
function runSimulation() {
  const btn = document.getElementById("runBtn");
  btn.textContent = "Running…";
  btn.disabled = true;

  // Small delay so button updates before heavy computation
  setTimeout(() => {
    const params = {
      cacheSize:   parseInt(document.getElementById("cacheSize").value)   || 5,
      numArticles: parseInt(document.getElementById("numArticles").value) || 200,
      numRequests: parseInt(document.getElementById("numRequests").value) || 60,
      numUsers:    parseInt(document.getElementById("numUsers").value)    || 15,
      userTopics:  [...selectedTopics],
    };

    const results = runSimulationEngine(params);

    renderOverview(results, params);
    renderDAA(results);
    renderLRU(results, params.cacheSize);
    renderFeed(results);

    btn.textContent = "Run Simulation";
    btn.disabled = false;
  }, 30);
}

/* ── Render: Overview ── */
function renderOverview(results, params) {
  const { cache, trace, refStr } = results;
  const total = params.numRequests;

  // Hide intro, show metrics
  document.getElementById("intro-state").classList.add("hidden");
  document.getElementById("metrics-grid").classList.remove("hidden");
  document.getElementById("ref-section").classList.remove("hidden");
  document.getElementById("cache-visual").classList.remove("hidden");

  // Metric values
  setText("m-hits",  cache.hits);
  setText("m-miss",  cache.misses);
  setText("m-ratio", (cache.hitRatio * 100).toFixed(1) + "%");
  setText("m-speed", results.bench.speedup.toFixed(1) + "×");

  // Metric bars (animate width)
  setBar("m-hits-bar", cache.hits / total * 100);
  setBar("m-miss-bar", cache.misses / total * 100);
  setBar("m-ratio-bar", cache.hitRatio * 100);
  setBar("m-speed-bar", Math.min(results.bench.speedup / 10 * 100, 100));

  // Reference string pills
  const refEl = document.getElementById("refString");
  refEl.innerHTML = trace.map(r =>
    `<span class="ref-pill ${r.result === "HIT" ? "hit" : "miss"}" title="User_${r.userId} — ${r.result}">U${r.userId}</span>`
  ).join("");

  // Final cache frame slots
  const frames = trace[trace.length - 1]?.frames || [];
  const slotsEl = document.getElementById("cacheSlots");
  const allSlots = Array.from({ length: params.cacheSize }, (_, i) => frames[i]);
  slotsEl.innerHTML = allSlots.map(f =>
    f !== undefined
      ? `<div class="cache-slot">U${f}<br><span style="font-size:10px;color:var(--text3)">User_${f}</span></div>`
      : `<div class="cache-slot empty">—<br><span style="font-size:10px">empty</span></div>`
  ).join("");
}

/* ── Render: DAA Benchmark ── */
function renderDAA(results) {
  const { bench, bucketStats } = results;

  document.getElementById("daa-empty").classList.add("hidden");
  document.getElementById("daa-content").classList.remove("hidden");

  // Bar chart
  const maxT = Math.max(bench.linearMs, bench.indexMs, 0.01);
  const linH = Math.max(8, Math.round((bench.linearMs / maxT) * 90));
  const idxH = Math.max(8, Math.round((bench.indexMs  / maxT) * 90));

  document.getElementById("barChart").innerHTML = `
    <div class="bar-group">
      <div class="bar-val">${bench.linearMs.toFixed(2)} ms</div>
      <div class="bar red-bar" style="height:${linH}px"></div>
      <div class="bar-lbl">Linear scan</div>
    </div>
    <div class="bar-group">
      <div class="bar-val">${bench.indexMs.toFixed(2)} ms</div>
      <div class="bar blue-bar" style="height:${idxH}px"></div>
      <div class="bar-lbl">Hash index</div>
    </div>`;

  document.getElementById("speedupBanner").innerHTML =
    `<strong>${bench.speedup.toFixed(2)}× faster</strong> — hash index eliminated redundant article scans across 300 requests`;

  // Bucket grid
  document.getElementById("bucketGrid").innerHTML = bucketStats.map(b => `
    <div class="bucket">
      <div class="bucket-name">${b.topic}</div>
      <div class="bucket-count">${b.count}</div>
      <div class="bucket-sub">articles · top score ${b.topScore}</div>
    </div>`).join("");
}

/* ── Render: LRU Frame Trace ── */
function renderLRU(results, cacheSize) {
  document.getElementById("lru-empty").classList.add("hidden");
  document.getElementById("lru-content").classList.remove("hidden");

  const tbody = document.getElementById("lruTableBody");
  tbody.innerHTML = results.trace.map(row => {
    // Build frame pills — mark the evicted slot if any
    const framePills = row.frames.map(f =>
      `<span class="frame-pill occupied">U${f}</span>`
    ).join("");

    const evictedCell = row.evicted !== null
      ? `<span class="frame-pill evicted">U${row.evicted}</span>`
      : `<span style="color:var(--text3)">—</span>`;

    return `
      <tr>
        <td style="color:var(--text3)">${row.req}</td>
        <td>User_${row.userId}</td>
        <td><span class="badge ${row.result === "HIT" ? "hit" : "miss"}">${row.result}</span></td>
        <td>${evictedCell}</td>
        <td><div class="frame-pills">${framePills}</div></td>
      </tr>`;
  }).join("");
}

/* ── Render: Personalised Feed ── */
function renderFeed(results) {
  document.getElementById("feed-empty").classList.add("hidden");
  document.getElementById("feed-content").classList.remove("hidden");

  const list = document.getElementById("feedList");

  if (!results.myFeed.length) {
    list.innerHTML = `<div style="color:var(--text3);text-align:center;padding:3rem">No articles found for selected topics.</div>`;
    return;
  }

  list.innerHTML = results.myFeed.map((article, i) => {
    const color = TOPIC_COLORS[article.topic] || { bg: "#222", fg: "#aaa" };
    const scoreWidth = Math.round(article.score * 10);
    return `
      <div class="feed-item">
        <div class="feed-rank">${String(i + 1).padStart(2, "0")}</div>
        <div class="feed-body">
          <div class="feed-title-text">${article.title}</div>
          <div class="feed-meta">
            <span class="feed-topic" style="background:${color.bg};color:${color.fg}">${article.topic}</span>
            <span class="feed-recency">${article.recency}d ago</span>
            <div class="score-track">
              <div class="score-fill" style="width:${scoreWidth}%"></div>
            </div>
            <span class="score-val">${article.score}</span>
          </div>
        </div>
      </div>`;
  }).join("");
}

/* ── Helpers ── */
function setText(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val;
}

function setBar(id, pct) {
  const el = document.getElementById(id);
  if (!el) return;
  el.style.width = "0%";
  requestAnimationFrame(() => {
    setTimeout(() => { el.style.width = Math.min(pct, 100) + "%"; }, 50);
  });
}
