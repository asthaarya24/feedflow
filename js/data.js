/**
 * data.js — Simulated articles and user generation
 * Uses a seeded PRNG for reproducible results.
 */

const TOPICS = ["tech", "sports", "finance", "health", "politics", "science", "entertainment"];

const TOPIC_COLORS = {
  tech:          { bg: "#1a2d4a", fg: "#60a5fa" },
  sports:        { bg: "#1a3d28", fg: "#4ade80" },
  finance:       { bg: "#3d2e0a", fg: "#fbbf24" },
  health:        { bg: "#3d1a1a", fg: "#f87171" },
  politics:      { bg: "#2d1f5a", fg: "#a78bfa" },
  science:       { bg: "#0d2d2d", fg: "#2dd4bf" },
  entertainment: { bg: "#3d1a2d", fg: "#f472b6" },
};

const ARTICLE_TEMPLATES = [
  "Breaking: {t} update shakes the world",
  "Why {t} matters more than ever",
  "Top trends in {t} this week",
  "How {t} is changing everything",
  "Experts weigh in on {t}",
  "The future of {t} revealed",
  "{t} crisis deepens: what you need to know",
  "New study on {t} surprises scientists",
  "Inside the world of {t}",
  "{t} roundup: what you missed",
  "The hidden side of {t}",
  "Is {t} overrated? A deep dive",
  "{t} 2025: predictions and analysis",
  "How AI is transforming {t}",
  "Global leaders debate {t} policy",
];

/**
 * Seeded pseudo-random number generator (LCG).
 * Returns a function that produces floats in [0, 1).
 */
function createRNG(seed) {
  let s = seed;
  return () => {
    s = (s * 16807 + 0) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Generate an array of article objects.
 * @param {number} n - Number of articles to generate.
 * @param {Function} rand - Seeded RNG function.
 * @returns {Array} Array of article objects.
 */
function generateArticles(n, rand) {
  return Array.from({ length: n }, (_, i) => {
    const topic = TOPICS[Math.floor(rand() * TOPICS.length)];
    const template = ARTICLE_TEMPLATES[Math.floor(rand() * ARTICLE_TEMPLATES.length)];
    return {
      id: i,
      title: template.replace("{t}", topic),
      topic,
      score: Math.round(rand() * 90 + 10) / 10,   // 1.0 – 10.0
      recency: Math.floor(rand() * 30) + 1,         // 1 – 30 days old
    };
  });
}

/**
 * Generate an array of user objects with random topic preferences.
 * @param {number} n - Number of users.
 * @param {Function} rand - Seeded RNG function.
 * @returns {Array} Array of user objects.
 */
function generateUsers(n, rand) {
  return Array.from({ length: n }, (_, i) => {
    const count = Math.floor(rand() * 3) + 2; // 2–4 preferred topics
    const shuffled = [...TOPICS].sort(() => rand() - 0.5);
    return { id: i, name: `User_${i}`, prefs: shuffled.slice(0, count) };
  });
}

/**
 * Build a hash-based article index (DAA concept).
 * Maps topic -> pre-sorted list of articles.
 * O(n log n) setup; O(1) per lookup.
 * @param {Array} articles
 * @returns {Object} Index object keyed by topic.
 */
function buildIndex(articles) {
  const index = {};
  TOPICS.forEach(t => (index[t] = []));
  articles.forEach(a => index[a.topic].push(a));
  TOPICS.forEach(t => index[t].sort((a, b) => b.score - a.score));
  return index;
}

/**
 * Compute a feed using LINEAR SCAN (no index).
 * O(n) per call — scans all articles every time.
 */
function computeFeedLinear(articles, prefs, k = 10) {
  const prefSet = new Set(prefs);
  return articles
    .filter(a => prefSet.has(a.topic))
    .sort((a, b) => b.score - a.score)
    .slice(0, k);
}

/**
 * Compute a feed using the HASH INDEX.
 * O(|prefs| * k) — constant w.r.t. total article count.
 */
function computeFeedIndexed(index, prefs, k = 10) {
  let results = [];
  prefs.forEach(t => results.push(...(index[t] || []).slice(0, k)));
  results.sort((a, b) => b.score - a.score);
  return results.slice(0, k);
}

/**
 * Generate a skewed request sequence (reference string).
 * Some users are "popular" and appear more frequently.
 */
function generateReferenceString(numRequests, numUsers, rand) {
  const popular = Array.from({ length: Math.min(5, numUsers) }, (_, i) => i);
  return Array.from({ length: numRequests }, () => {
    if (rand() < 0.6) return popular[Math.floor(rand() * popular.length)];
    return Math.floor(rand() * numUsers);
  });
}
