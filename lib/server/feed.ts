import { highlights } from "../highlights.ts";
import type { Env } from "./context";
import type { UserRow, VideoRow } from "./db";

// ---------------------------------------------------------------------------
// "For You" ranking, remix edition
// ---------------------------------------------------------------------------
//
// Every feed session (seed) rolls its own personality, so refreshes feel
// different instead of replaying one global leaderboard:
//
//   1. ARCHETYPE — the seed picks one of four scoring moods:
//        bangers    engagement-heavy, mild recency decay
//        fresh      strong recency bias
//        deep-cuts  boosts low-view videos (hidden gems)
//        chaos      near-uniform lottery
//   2. TEMPERATURE — the seed also draws t in [0.65, 1.45]; weights are raised
//      to 1/t, so some sessions are sharp, some mushy.
//   3. WEIGHTED SAMPLING — Efraimidis-Spirakis (sort by u^(1/w)) over the
//      candidate pool: high weights win more often, never deterministically.
//   4. RESURFACING — one early slot, then roughly every 6th slot, is reserved
//      for an older video with proven likes/comments/saves.
//   5. DIVERSITY PASS — never more than 2 consecutive videos from one creator.
//   6. WILDCARDS — every 5th slot is an exploration pick pulled from the
//      below-median-views half of the pool, so new/quiet videos surface.
//
// Everything is a pure function of (seed, pool, viewer signals): pagination
// within one session stays deterministic and duplicate-free, while a refresh
// (no cursor -> new seed) deals a genuinely new hand. Cursor packing is
// unchanged: seed*OFFSET_SPAN + offset. See API-CONTRACT.md.

const RECENT_CANDIDATES = 350;
const EVERGREEN_CANDIDATES = 150;
export const OFFSET_SPAN = 100000; // cursor = seed * OFFSET_SPAN + offset
export const MAX_SEED = 89999;

export function newFeedSeed(): number {
  return 1 + Math.floor(Math.random() * MAX_SEED);
}

/** Deterministic PRNG (mulberry32) so one seed yields one stable ordering. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface CandidateRow extends VideoRow {
  like_count: number;
  comment_count: number;
  save_count: number;
  age_hours: number;
}

interface SessionMood {
  archetype: "bangers" | "fresh" | "deep-cuts" | "chaos";
  temperature: number;
}

/** The seed rolls the session's scoring personality. Exported for tests. */
export function sessionMood(rand: () => number): SessionMood {
  const roll = rand();
  const archetype =
    roll < 0.35 ? "bangers" : roll < 0.6 ? "fresh" : roll < 0.85 ? "deep-cuts" : "chaos";
  const temperature = 0.65 + rand() * 0.8; // [0.65, 1.45)
  return { archetype, temperature };
}

interface Signals {
  followed: Set<number>;
  viewed: Set<number>;
}

function weigh(row: CandidateRow, mood: SessionMood, signals: Signals): number {
  const likes = row.like_count ?? 0;
  const comments = row.comment_count ?? 0;
  const saves = row.save_count ?? 0;
  const views = row.views ?? 0;
  const ageHours = Math.max(row.age_hours ?? 0, 0);
  const engagement = 4 * likes + 6 * comments + 5 * saves + Math.log10(views + 1);

  let w: number;
  switch (mood.archetype) {
    case "bangers":
      w = Math.pow(engagement + 0.5, 1.2) / Math.pow(ageHours + 8, 0.9);
      break;
    case "fresh":
      w = (engagement + 2) / Math.pow(ageHours + 4, 1.8);
      break;
    case "deep-cuts":
      w = (engagement + 60 / (views + 12)) / Math.pow(ageHours + 8, 1.0);
      break;
    case "chaos":
      w = 1 + (0.15 * engagement) / Math.pow(ageHours + 8, 1.1);
      break;
  }

  if (signals.followed.has(row.user_id)) w *= 1.5;
  if (signals.viewed.has(row.id)) w *= 0.2;
  return w;
}

/** Social proof used to identify older posts that are worth resurfacing. */
function socialProof(row: CandidateRow): number {
  return (
    4 * (row.like_count ?? 0) +
    7 * (row.comment_count ?? 0) +
    5 * (row.save_count ?? 0) +
    Math.log10((row.views ?? 0) + 1)
  );
}

const MAX_CREATOR_RUN = 2;
const WILDCARD_EVERY = 5; // every 5th slot is an exploration pick
const RESURFACE_EVERY = 6;
const RESURFACE_MIN_AGE_HOURS = 24;

/**
 * Build the session's full ordering of the pool: sample -> resurfacing ->
 * diversity pass -> wildcard injection. Pure in (seed via rand, pool, signals).
 * Exported for tests.
 */
export function orderPool(
  pool: CandidateRow[],
  rand: () => number,
  mood: SessionMood,
  signals: Signals,
  guest = false
): CandidateRow[] {
  if (pool.length === 0) return [];

  // 1-3. Weighted sampling without replacement, temperature applied.
  const keyed = pool.map((row) => {
    const w = Math.pow(Math.max(weigh(row, mood, signals), 0) + 0.01, 1 / mood.temperature);
    return { row, key: Math.pow(rand(), 1 / w) };
  });
  keyed.sort((a, b) => b.key - a.key);
  let order = keyed.map((k) => k.row);

  // 4. Give proven older posts predictable chances near the top without
  // turning the feed into a static leaderboard. We draw from the strongest
  // fifth of eligible older posts, but shuffle that shortlist per session.
  const eligible = pool
    .filter((row) => row.age_hours >= RESURFACE_MIN_AGE_HOURS && socialProof(row) > 0)
    .sort((a, b) => socialProof(b) - socialProof(a));
  const shortlistSize = Math.max(1, Math.ceil(eligible.length / 5));
  const resurfacing = eligible.slice(0, shortlistSize);
  for (let i = resurfacing.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [resurfacing[i], resurfacing[j]] = [resurfacing[j], resurfacing[i]];
  }
  if (resurfacing.length > 0) {
    const resurfacingIds = new Set(resurfacing.map((row) => row.id));
    const rest = order.filter((row) => !resurfacingIds.has(row.id));
    const merged: CandidateRow[] = [];
    let ri = 0;
    let ei = 0;
    for (let slot = 0; ri < rest.length || ei < resurfacing.length; slot++) {
      const resurfacingSlot = slot === 1 || (slot > 1 && (slot - 1) % RESURFACE_EVERY === 0);
      if (resurfacingSlot && ei < resurfacing.length) merged.push(resurfacing[ei++]);
      else if (ri < rest.length) merged.push(rest[ri++]);
      else if (ei < resurfacing.length) merged.push(resurfacing[ei++]);
    }
    order = merged;
  }

  // 5. Diversity: cap consecutive same-creator runs at MAX_CREATOR_RUN.
  order = diversify(order);

  // 6. Wildcards: every 5th slot becomes an exploration pick from the
  // below-median-views half, shuffled by the same seeded rng.
  const sortedViews = order.map((r) => r.views ?? 0).sort((a, b) => a - b);
  const median = sortedViews[Math.floor(sortedViews.length / 2)] ?? 0;
  const quiet = order.filter((r) => (r.views ?? 0) <= median);
  for (let i = quiet.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [quiet[i], quiet[j]] = [quiet[j], quiet[i]];
  }
  const quietIds = new Set<number>();
  const picks: CandidateRow[] = [];
  for (const q of quiet) {
    if (picks.length >= Math.floor(order.length / WILDCARD_EVERY)) break;
    picks.push(q);
    quietIds.add(q.id);
  }
  if (picks.length > 0) {
    const rest = order.filter((r) => !quietIds.has(r.id));
    const merged: CandidateRow[] = [];
    let ri = 0;
    let pi = 0;
    for (let slot = 0; ri < rest.length || pi < picks.length; slot++) {
      const wildcardSlot = slot % WILDCARD_EVERY === WILDCARD_EVERY - 2; // slots 3, 8, 13...
      if (wildcardSlot && pi < picks.length) merged.push(picks[pi++]);
      else if (ri < rest.length) merged.push(rest[ri++]);
      else if (pi < picks.length) merged.push(picks[pi++]);
    }
    order = diversify(merged);
  }

  return mixHighlights(order, rand, guest, signals);
}

// Interleave fast portrait clips with ranked discovery picks. Choose from
// the existing order so follows and engagement still influence the mix.
// Avoid putting the same creator or subject in adjacent slots.
function mixHighlights(order: CandidateRow[], rand: () => number, guest: boolean, signals: Signals) {
  const picks = order.filter(row => highlights[row.r2_key] && !signals.viewed.has(row.id));
  if (!picks.length) return order;
  const result: CandidateRow[] = [];
  const used = new Set<number>();
  let cursor = 0;
  const comedyFirst = rand() < 0.75;
  for (let slot = 0; slot < order.length; slot++) {
    const last = result.at(-1);
    const lastTopic = last && highlights[last.r2_key]?.[0];
    const fresh = (row: CandidateRow) => !used.has(row.id) && row.user_id !== last?.user_id &&
      (!lastTopic || highlights[row.r2_key]?.[0] !== lastTopic);
    let chosen: CandidateRow | undefined;
    if (guest && slot < 2) {
      const comedy = slot === 0 ? comedyFirst : !comedyFirst;
      const choices = picks.filter(row => fresh(row) && (highlights[row.r2_key][0] === "comedy") === comedy);
      if (choices.length) chosen = choices[Math.floor(rand() * choices.length)];
    }
    if (!chosen && (slot < 2 || slot % 3 === 0)) chosen = picks.find(fresh);
    while (cursor < order.length && used.has(order[cursor].id)) cursor++;
    if (!chosen) {
      const nearby = order.slice(cursor, cursor + 12);
      const recent = result.slice(-3);
      chosen = nearby.find(row => fresh(row) && !recent.some(r => r.user_id === row.user_id))
        ?? nearby.find(fresh) ?? order[cursor];
    }
    used.add(chosen.id);
    result.push(chosen);
  }
  return diversify(result);
}

/** Stable pass that defers items to keep same-creator runs <= MAX_CREATOR_RUN. */
function diversify(order: CandidateRow[]): CandidateRow[] {
  const out: CandidateRow[] = [];
  const deferred: CandidateRow[] = [];
  const runOk = (row: CandidateRow) => {
    const n = out.length;
    return !(
      n >= MAX_CREATOR_RUN &&
      out[n - 1].user_id === row.user_id &&
      out[n - 2].user_id === row.user_id
    );
  };
  for (const row of order) {
    // Deferred items get first shot once the run breaks.
    while (deferred.length > 0 && runOk(deferred[0])) out.push(deferred.shift()!);
    if (runOk(row)) out.push(row);
    else deferred.push(row);
  }
  while (deferred.length > 0) {
    const i = deferred.findIndex(runOk);
    if (i === -1) {
      out.push(...deferred); // pool is dominated by one creator; give up gracefully
      break;
    }
    out.push(deferred.splice(i, 1)[0]);
  }
  return out;
}

/**
 * Rank the candidate pool and return the [offset, offset+limit) slice as
 * VideoRow[] in scored order. `viewer` is null for anonymous visitors.
 */
export async function scoredForYou(
  env: Env,
  viewer: UserRow | null,
  seed: number,
  offset: number,
  limit: number
): Promise<VideoRow[]> {
  const poolSql = `
    WITH ranked_videos AS (
      SELECT
      v.*,
      (SELECT COUNT(*) FROM likes l WHERE l.video_id = v.id) AS like_count,
      (SELECT COUNT(*) FROM comments c WHERE c.video_id = v.id AND c.status = 'live') AS comment_count,
      (SELECT COUNT(*) FROM saves s WHERE s.video_id = v.id) AS save_count,
      (julianday('now') - julianday(v.created_at)) * 24.0 AS age_hours
      FROM videos v
      WHERE v.status = 'live' AND v.visibility = 'public'
        -- This legacy seed is 288x640 despite its name. Preserve direct links.
        AND v.r2_key <> 'videos/27/subway-surfers-hd.mp4'
        ${viewer ? "AND v.user_id != ?" : ""}
    ), candidate_ids AS (
      SELECT id FROM (
        SELECT id FROM ranked_videos
        ORDER BY id DESC
        LIMIT ${RECENT_CANDIDATES}
      )
      UNION
      SELECT id FROM (
        SELECT id FROM ranked_videos
        WHERE age_hours >= ${RESURFACE_MIN_AGE_HOURS}
          AND (like_count > 0 OR comment_count > 0 OR save_count > 0)
        ORDER BY (4 * like_count + 7 * comment_count + 5 * save_count + views / 1000.0) DESC
        LIMIT ${EVERGREEN_CANDIDATES}
      )
    )
    SELECT ranked_videos.*
    FROM ranked_videos
    JOIN candidate_ids USING (id)
  `;

  const poolStmt = viewer
    ? env.DB.prepare(poolSql).bind(viewer.id)
    : env.DB.prepare(poolSql);
  const { results } = await poolStmt.all<CandidateRow>();
  const pool = results ?? [];

  // Logged-in signals: followed creators + already-viewed videos.
  let followed = new Set<number>();
  let viewed = new Set<number>();
  if (viewer) {
    const [followRes, viewRes] = await Promise.all([
      env.DB.prepare("SELECT followee_id FROM follows WHERE follower_id = ?")
        .bind(viewer.id)
        .all<{ followee_id: number }>(),
      env.DB.prepare("SELECT DISTINCT video_id FROM video_views WHERE user_id = ?")
        .bind(viewer.id)
        .all<{ video_id: number }>(),
    ]);
    followed = new Set((followRes.results ?? []).map((r) => r.followee_id));
    viewed = new Set((viewRes.results ?? []).map((r) => r.video_id));
  }

  const rand = mulberry32(seed);
  const mood = sessionMood(rand);
  const order = orderPool(pool, rand, mood, { followed, viewed }, !viewer);

  return order.slice(offset, offset + limit).map(stripCandidate);
}

/** Drop the score-only columns so the return matches VideoRow. */
function stripCandidate(row: CandidateRow): VideoRow {
  const { like_count, comment_count, save_count, age_hours, ...videoRow } = row;
  void like_count;
  void comment_count;
  void save_count;
  void age_hours;
  return videoRow;
}
