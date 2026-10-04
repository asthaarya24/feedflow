/**
 * engine.js — Core simulation logic
 *
 * Implements:
 *   1. LRU Cache (OS concept — page replacement)
 *   2. DAA Benchmark (hash index vs linear scan)
 */

/**
 * LRU Cache implementation using a Map (insertion-order preserved).
 * The Map's key order tracks recency — oldest at front, newest at back.
 */
class LRUCache {
  constructor(capacity) {
    this.capacity = capacity;
    this.cache = new Map();  // key = userId, value = feed
    this.hits = 0;
    this.misses = 0;
    this.log = [];           // full trace of every request
  }

  /**
   * Attempt to retrieve a user's feed from cache.
   * Returns { feed, result: "HIT"|"MISS" }
   */
  get(userId) {
    if (this.cache.has(userId)) {
      // Move to end (most recently used)
      const feed = this.cache.get(userId);
      this.cache.delete(userId);
      this.cache.set(userId, feed);
      this.hits++;
      return { feed, result: "HIT" };
    }
    this.misses++;
    return { feed: null, result: "MISS" };
  }

  /**
   * Insert a new feed into cache.
   * If full, evict the LRU entry (first key in Map).
   * Returns the evicted userId, or null if no eviction.
   */
  put(userId, feed) {
    let evicted = null;
    if (!this.cache.has(userId) && this.cache.size >= this.capacity) {
      // Evict LRU — first key inserted
      const lruKey = this.cache.keys().next().value;
      this.cache.delete(lruKey);
      evicted = lruKey;
    }
    // If already exists, refresh position
    if (this.cache.has(userId)) this.cache.delete(userId);
    this.cache.set(userId, feed);
    return evicted;
  }

  /** Current frame state (userId array, LRU → MRU order) */
  frames() {
    return [...this.cache.keys()];
  }

  get hitRatio() {
    const total = this.hits + this.misses;
    return total ? this.hits / total : 0;
  }
}

/**
 * Run the full LRU simulation over a reference string.
 *
 * @param {number[]} refStr - Sequence of userId requests
 * @param {number}   capacity - Cache size (N frames)
 * @param {Object}   index - Pre-built article index
 * @param {Array}    users - User objects array
 * @returns {{ cache: LRUCache, trace: Array }}
 */
function runLRUSimulation(refStr, capacity, index, users) {
  const cache = new LRUCache(capacity);
  const trace = [];

  refStr.forEach((userId, i) => {
    const { feed, result } = cache.get(userId);
    let evicted = null;

    if (result === "MISS") {
      const computedFeed = computeFeedIndexed(index, users[userId].prefs);
      evicted = cache.put(userId, computedFeed);
    }

    trace.push({
      req: i + 1,
      userId,
      result,
      evicted,
      frames: cache.frames(),
    });
  });

  return { cache, trace };
}

/**
 * Benchmark: compare linear scan vs hash index over many requests.
 *
 * @param {Array}    articles
 * @param {Array}    users
 * @param {Object}   index
 * @param {number}   runs - How many requests to time
 * @param {Function} rand - Seeded RNG
 * @returns {{ linearMs, indexMs, speedup }}
 */
function benchmarkDAA(articles, users, index, runs, rand) {
  // Warm up
  for (let i = 0; i < 5; i++) {
    const u = users[Math.floor(rand() * users.length)];
    computeFeedLinear(articles, u.prefs);
    computeFeedIndexed(index, u.prefs);
  }

  // Time linear scan
  const t0 = performance.now();
  for (let i = 0; i < runs; i++) {
    const u = users[Math.floor(rand() * users.length)];
    computeFeedLinear(articles, u.prefs);
  }
  const linearMs = performance.now() - t0;

  // Time hash index
  const t1 = performance.now();
  for (let i = 0; i < runs; i++) {
    const u = users[Math.floor(rand() * users.length)];
    computeFeedIndexed(index, u.prefs);
  }
  const indexMs = performance.now() - t1;

  const speedup = linearMs / Math.max(indexMs, 0.001);
  return { linearMs, indexMs, speedup };
}

/**
 * Master simulation runner — called by the UI.
 *
 * @param {Object} params - { cacheSize, numArticles, numRequests, numUsers, userTopics }
 * @returns {Object} All simulation results for the UI to render.
 */
function runSimulationEngine(params) {
  const { cacheSize, numArticles, numRequests, numUsers, userTopics } = params;

  // Seeded random for reproducibility
  const rand = createRNG(42);

  // 1. Generate data
  const articles = generateArticles(numArticles, rand);
  const users    = generateUsers(numUsers, rand);
  const index    = buildIndex(articles);

  // 2. Reference string
  const refStr = generateReferenceString(numRequests, numUsers, rand);

  // 3. LRU simulation
  const { cache, trace } = runLRUSimulation(refStr, cacheSize, index, users);

  // 4. DAA benchmark (300 runs)
  const benchRand = createRNG(99);
  const bench = benchmarkDAA(articles, users, index, 300, benchRand);

  // 5. Personalised feed for the "you" user
  const myFeed = computeFeedIndexed(index, userTopics);

  // 6. Index bucket stats
  const bucketStats = TOPICS.map(t => ({
    topic: t,
    count: index[t].length,
    topScore: index[t][0] ? index[t][0].score : 0,
  }));

  return {
    cache,
    trace,
    refStr,
    bench,
    myFeed,
    bucketStats,
    numRequests,
  };
}
