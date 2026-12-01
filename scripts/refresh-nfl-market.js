#!/usr/bin/env node
// The football Trade Market: the site's own dynasty and redraft values, fit
// from completed trades in public Sleeper football leagues with the same
// formula as the basketball market (see lib/nfl-market.js and
// lib/nba-market.js). Writes:
// - data/nfl-market.js: today's values (0-9999) per format and QB setting,
//   keyed like data/market-values.js so the page's rankings, trade
//   calculator and league tools use them directly, plus each player's model
//   value, effective trade count and 30-day change.
// - data/nfl-market-history.js: one point a week per player (dynasty), for
//   the value graph on player profiles.
// - data/nfl-trades.js: the Trade Database, every trade the fit used (see
//   tradeDatabase in lib/nfl-market.js).
// data/nfl-market.js also carries the IDP formats (dynasty only): idp holds
// "1qb" and "sf" value sets fit from IDP leagues' trades, offense and
// defenders together, idpModel and idpTrades each listed player's model value
// and effective trades in those fits, and idpPlayers the defenders' name,
// position, team and age (they aren't in data/nfl-players.js). The Trade
// Database has the IDP formats' trades too.
// and keeps its working state in cache/ (committed, not deployed):
// - cache/nfl-market-crawl.json: the leagues found and how far each has been read.
// - cache/nfl-trades.json: every trade collected (a year's worth).
//
// Usage: node scripts/refresh-nfl-market.js [--budget N] [--concurrency N] [--backfill] [--no-crawl] [--dry-run]
// (--no-crawl refits from the trades already collected, reading no leagues.)
//
// Each run spends at most --budget Sleeper requests (default 6000): first
// finding new leagues (up to MAX_LEAGUES), then reading trades, leagues read
// longest ago first. --backfill also rebuilds the weekly history from the
// trades collected, so trends work right away (and with a bigger default
// budget, also reads last season's leagues).
// The values are refit from scratch on every run.

const fs = require("fs");
const path = require("path");
const M = require("./lib/nfl-market");
const C = require("./lib/sleeper-crawl");

const ROOT = path.join(__dirname, "..");
const CRAWL = path.join(ROOT, "cache", "nfl-market-crawl.json");
const TRADES = path.join(ROOT, "cache", "nfl-trades.json");
const PLAYERS = path.join(ROOT, "data", "nfl-players.js");
const OUT = path.join(ROOT, "data", "nfl-market.js");
const HISTORY_OUT = path.join(ROOT, "data", "nfl-market-history.js");
const DB_OUT = path.join(ROOT, "data", "nfl-trades.js");

const SEED_USER = "asterisk387";
const args = process.argv.slice(2);
const flag = (name) => { const i = args.indexOf(name); return i >= 0 ? Number(args[i + 1]) : null; };
const DRY_RUN = args.includes("--dry-run");
const BACKFILL = args.includes("--backfill");
const NO_CRAWL = args.includes("--no-crawl");
const BUDGET = flag("--budget") || (BACKFILL ? 30000 : 6000);
const CONCURRENCY = flag("--concurrency") || 5;
const DISCOVER_SHARE = 0.25;    // of the budget, for finding new leagues
const MAX_LEAGUES = 2500;
const KEEP_DAYS = 365;
const MIN_TRADES = 300;         // below this a format's values are the model's
const HISTORY_WEEKS = 53;
const SEASON_WEEKS = 18;
const DAY = C.DAY;
const HISTORY_FORMATS = ["dynasty-1qb", "dynasty-sf"];
const IDP_TAG_SHARE = 0.5;      // of the budget, for finding which known leagues are IDP
const IDP_KEEP = 400;           // defenders listed per IDP format
// The model scores defenders by Sleeper's default IDP scoring, which makes an
// elite pass rusher look like a top receiver while most defenders sit at the
// floor; managers pay less for the best and more for the rest. So defenders'
// model values are reshaped, v = scale × top × (p / top)^curve (top: the best
// defender's model value), with whichever scale and curve best explain the
// IDP trades that have a defender in them (see idpShape).
const IDP_SCALES = [0.1, 0.15, 0.2, 0.25, 0.3, 0.4, 0.5, 0.65, 0.8, 1];
const IDP_CURVES = [0.2, 0.3, 0.4, 0.5, 0.6, 0.8, 1];

const today = new Date().toISOString().slice(0, 10);
// The next draft's picks get a slot from their original team's standing
// (one rosters request per league per run, for leagues with such trades).
const slotCache = new Map();
const crawler = C.createCrawler({
  sport: "nfl", budget: BUDGET, parseTrade: M.parseTrade, leagueExtra: M.leagueExtra,
  enrich: (t, league, get, old) => M.addPickSlots(t, league, get, slotCache, old),
  concurrency: CONCURRENCY, maxLeagues: MAX_LEAGUES,
});

function loadPlayers() {
  const text = fs.readFileSync(PLAYERS, "utf8");
  return JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)).players;
}

// Season totals by Sleeper id: { id: { gp, pts, idp } }, PPR and IDP points.
async function seasonTotals(season) {
  const out = {};
  for (const group of [["QB", "RB", "WR", "TE"], ["DL", "LB", "DB"]]) {
    const url = `https://api.sleeper.com/stats/nfl/${season}?season_type=regular&${group.map((p) => `position[]=${p}`).join("&")}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(60000) });
    if (!res.ok) throw new Error(`Sleeper season stats ${season}: ${res.status}`);
    for (const r of await res.json()) {
      if (r?.stats?.gp && !out[r.player_id]) out[r.player_id] = { gp: r.stats.gp, pts: r.stats.pts_ppr || 0, idp: r.stats.pts_idp || 0 };
    }
  }
  return out;
}

// Rostered defenders from Sleeper's full player list: { id: { name, position, team, age, exp } }.
async function defenders() {
  const res = await fetch("https://api.sleeper.app/v1/players/nfl", { signal: AbortSignal.timeout(120000) });
  if (!res.ok) throw new Error(`Sleeper players: ${res.status}`);
  const out = {};
  for (const [id, p] of Object.entries(await res.json())) {
    const position = M.idpPosition(p);
    if (position && p.team && p.full_name) out[id] = { name: p.full_name, position, team: p.team, age: p.age || null, exp: p.years_exp ?? null };
  }
  return out;
}

// Leagues found before IDP was tracked: look each up once for its lineup.
async function tagIdp(crawl, share) {
  const todo = Object.entries(crawl.leagues).filter(([, l]) => l.idp === undefined);
  const stop = crawler.spent() + share;
  let n = 0;
  await crawler.pool(todo, async ([id, l]) => {
    if (crawler.spent() >= stop) return;
    const full = await crawler.get(`/league/${id}`);
    if (full === undefined) return;
    l.idp = full ? M.leagueExtra(full).idp : false;
    n++;
  });
  const left = Object.values(crawl.leagues).filter((l) => l.idp === undefined).length;
  console.log(`IDP: tagged ${n} leagues (${Object.values(crawl.leagues).filter((l) => l.idp).length} IDP), ${left} left`);
}

// Values for one format from the trades up to `asOf`. Trades are cleaned
// twice: against the model, then against the first fit, so a trade the model
// alone calls lopsided (a rookie it doesn't know yet) still counts.
function fitFormat(format, trades, prior, keep, asOf) {
  const mode = M.modeOf(format);
  const pool = trades.filter((t) => t.format === format && t.ts <= asOf && asOf - t.ts < KEEP_DAYS * DAY);
  const opts = { now: asOf, halfLife: M.HALF_LIFE[mode] };
  let usable = M.cleanTrades(pool, prior);
  const building = usable.length < MIN_TRADES;
  let fit = M.fitValues(building ? [] : usable, prior, opts);
  if (!building) {
    usable = M.cleanTrades(pool, fit.values);
    fit = M.fitValues(usable, prior, opts);
  }
  const rows = M.scaleValues(fit, prior, keep);
  const tierOf = M.tiers(rows);
  return { rows: rows.map((r, i) => ({ ...r, tier: tierOf[i] })), usable, trades: usable.length, leagues: new Set(usable.map((t) => t.league)).size, building };
}

// The defender scale and curve (IDP_SCALES × IDP_CURVES) whose model values
// make the trades with a defender in them look fairest: the least
// recency-weighted squared ln-ratio between the two sides (capped, so one odd
// trade can't decide it), offense and picks at their model values.
function idpShape(format, trades, prior, isDefender, now) {
  const halfLife = M.HALF_LIFE[M.modeOf(format)];
  const pool = trades.filter((t) => t.format === format && now - t.ts < KEEP_DAYS * DAY && t.sides.some((s) => s.some(isDefender))
    && t.sides.every((s) => s.length > 0 && s.length <= 6 && s.every((id) => prior[id] > 0)));
  const top = Math.max(...Object.keys(prior).filter(isDefender).map((id) => prior[id]));
  const shape = (p, scale, curve) => scale * top * Math.pow(p / top, curve);
  let best = { scale: 1, curve: 1, loss: Infinity, trades: pool.length, top, shape };
  for (const scale of IDP_SCALES) for (const curve of IDP_CURVES) {
    const v = (id) => (isDefender(id) ? shape(prior[id], scale, curve) : prior[id]);
    let loss = 0;
    for (const t of pool) {
      const [a, b] = t.sides.map((side) => Math.pow(side.reduce((sum, id) => sum + Math.pow(v(id), 1.4), 0), 1 / 1.4));
      loss += t.weight * Math.pow(0.5, Math.max(0, now - t.ts) / (halfLife * DAY)) * Math.min(Math.log(a / b) ** 2, 4);
    }
    if (loss < best.loss) best = { ...best, scale, curve, loss };
  }
  return best;
}

async function main() {
  const state = await (await fetch("https://api.sleeper.app/v1/state/nfl")).json();
  const season = state.league_season || state.season;
  const week = state.season_type === "regular" ? state.week : state.season_type === "post" ? SEASON_WEEKS + 1 : 0;
  const crawl = C.readJson(CRAWL, { leagues: {}, frontier: [], usersDone: [] });
  const store = Object.fromEntries(C.readJson(TRADES, []).map((t) => [t.id, t]));
  const before = Object.keys(store).length;

  // A new season starts the walk over (the league ids change each season).
  if (crawl.season && crawl.season !== season) { crawl.leagues = {}; crawl.usersDone = []; }
  crawl.season = season;
  if (!crawl.frontier.length && !crawl.usersDone.length) {
    const me = await crawler.get(`/user/${SEED_USER}`);
    if (me) crawl.frontier.push(me.user_id);
  }

  if (!NO_CRAWL) {
    await tagIdp(crawl, Math.round(BUDGET * IDP_TAG_SHARE));
    await crawler.discover(crawl, season, Math.round(BUDGET * DISCOVER_SHARE));
    const order = Object.entries(crawl.leagues).sort((a, b) => a[1].at - b[1].at);
    await crawler.pool(order, ([id, l]) => crawler.scanLeague(id, l, week, store));
    if (BACKFILL) await crawler.backfillPrevious(crawl, store, SEASON_WEEKS + 1);
  }
  console.log(`${crawler.spent()} requests. Trades: ${before} → ${Object.keys(store).length}`);

  const cutoff = Date.now() - KEEP_DAYS * DAY;
  const trades = Object.values(store).filter((t) => t.ts >= cutoff).sort((a, b) => a.ts - b.ts);

  const players = loadPlayers();
  const defense = await defenders();
  const [cur, prev] = await Promise.all([seasonTotals(state.season), seasonTotals(state.previous_season)]);
  const inputs = M.playerInputs({ players: { ...defense, ...players }, cur, prev });
  const allFormats = [...M.FORMATS, ...M.IDP_FORMATS];
  const priors = Object.fromEntries(allFormats.map((f) => [f, M.priorValues(inputs, f, { week })]));
  const ids = Object.keys(inputs.players).filter((id) => !M.IDP.includes(inputs.players[id].position));
  const keep = (f) => {
    const own = Object.keys(priors[f]).filter((id) => !M.isPick(id));
    const players_ = M.isIdpFormat(f) ? own : ids;
    return M.modeOf(f) === "dynasty" ? [...players_, ...Object.keys(priors[f]).filter(M.isPick)] : players_;
  };

  const now = Date.now();
  // IDP leagues' dynasty trades, again, as their IDP format.
  const idpTrades = trades.filter((t) => crawl.leagues[t.league]?.idp && M.modeOf(t.format) === "dynasty").map((t) => ({ ...t, format: `${t.format}-idp` }));
  // Defenders' model values, scaled to what IDP managers pay for them.
  for (const f of M.IDP_FORMATS) {
    const best = idpShape(f, idpTrades, priors[f], (id) => !!defense[id], now);
    for (const id of Object.keys(priors[f])) if (defense[id]) priors[f][id] = best.shape(priors[f][id], best.scale, best.curve);
    console.log(`${f}: defenders' model reshaped, scale ${best.scale}, curve ${best.curve} (from ${best.trades} trades with a defender)`);
  }
  const fits = {};
  for (const f of allFormats) {
    fits[f] = fitFormat(f, M.isIdpFormat(f) ? idpTrades : trades, priors[f], keep(f), now);
    const top = fits[f].rows.slice(0, 12).map((r) => `${M.isPick(r.id) ? M.pickInfo(r.id).label : inputs.players[r.id]?.name} ${r.v}`);
    console.log(`${f}: ${fits[f].trades} trades from ${fits[f].leagues} leagues${fits[f].building ? " (building: model values)" : ""}\n  ${top.join(", ")}`);
  }

  let history = BACKFILL ? { dates: [] } : C.readGlobal(HISTORY_OUT, "NFL_MARKET_HISTORY", { dates: [] });
  if (BACKFILL) {
    // Refit at each past week from the trades known then.
    const first = trades.length ? trades[0].ts : now;
    const points = [];
    for (let t = now - 7 * DAY; t > first + 28 * DAY && points.length < HISTORY_WEEKS - 1; t -= 7 * DAY) points.unshift(t);
    for (const t of points) {
      const point = {};
      for (const f of HISTORY_FORMATS) {
        const fit = fitFormat(f, trades, priors[f], ids, t);
        if (!fit.building) point[f] = fit.rows;
      }
      C.addPoint(history, new Date(t).toISOString().slice(0, 10), point, HISTORY_FORMATS, HISTORY_WEEKS);
    }
    console.log(`Backfilled ${points.length} history points`);
  }
  const todayPoint = Object.fromEntries(HISTORY_FORMATS.filter((f) => !fits[f].building).map((f) => [f, fits[f].rows.filter((r) => !M.isPick(r.id))]));
  history = C.addPoint(history, today, todayPoint, HISTORY_FORMATS, HISTORY_WEEKS);

  // { dynasty: { "1qb": { id: v } }, redraft: {...} }, with picks as
  // "2027-1-mid" (and early/late) like data/market-values.js.
  const values = { dynasty: {}, redraft: {} }, model = { dynasty: {}, redraft: {} }, trades_ = { dynasty: {}, redraft: {} };
  const trends = { dynasty: {}, redraft: {} }, stats = {};
  for (const f of M.FORMATS) {
    const [mode, qb] = f.split("-");
    const v = (values[mode][qb] = {}), mv = (model[mode][qb] = {}), n = (trades_[mode][qb] = {});
    for (const r of fits[f].rows) {
      if (M.isPick(r.id)) Object.assign(v, M.pagePickValues(r.id, r.v, now));
      else { v[r.id] = r.v; mv[r.id] = r.prior; n[r.id] = r.n; }
    }
    if (HISTORY_FORMATS.includes(f)) {
      const t30 = C.trend(history, f, 30);
      trends[mode][qb] = Object.fromEntries(Object.entries(t30).filter(([, d]) => d));
    }
    stats[f] = { trades: fits[f].trades, leagues: fits[f].leagues, building: fits[f].building };
  }
  stats.leaguesKnown = Object.keys(crawl.leagues).length;
  stats.idpLeaguesKnown = Object.values(crawl.leagues).filter((l) => l.idp).length;

  // IDP: each format's values (offense and the top defenders; picks as above),
  // and who the defenders are.
  const idp = {}, idpModel = {}, idpCounts = {}, idpPlayers = {};
  for (const f of M.IDP_FORMATS) {
    const qb = f.split("-")[1];
    const v = (idp[qb] = {}), mv = (idpModel[qb] = {}), n = (idpCounts[qb] = {});
    let d = 0;
    for (const r of fits[f].rows) {
      if (M.isPick(r.id)) { Object.assign(v, M.pagePickValues(r.id, r.v, now)); continue; }
      if (defense[r.id] && d++ >= IDP_KEEP) continue;
      v[r.id] = r.v; mv[r.id] = r.prior; n[r.id] = r.n;
      if (defense[r.id]) idpPlayers[r.id] = [defense[r.id].name, defense[r.id].position, defense[r.id].team, defense[r.id].age];
    }
    stats[f] = { trades: fits[f].trades, leagues: fits[f].leagues, building: fits[f].building };
  }

  const opts = { dryRun: DRY_RUN, by: "scripts/refresh-nfl-market.js" };
  C.writeIfChanged(OUT, "NFL_MARKET", { updatedOn: today, season, stats, values, model, trades: trades_, trends, idp, idpModel, idpTrades: idpCounts, idpPlayers },
    { ...opts, compareOn: (d) => ({ values: d.values, stats: d.stats, idp: d.idp }) });
  C.writeIfChanged(HISTORY_OUT, "NFL_MARKET_HISTORY", history, opts);
  const names = Object.fromEntries(Object.entries({ ...defense, ...players }).map(([id, p]) => [id, p.name]));
  const db = M.tradeDatabase(Object.fromEntries(allFormats.map((f) => [f, fits[f].usable])), names, now, allFormats);
  C.writeIfChanged(DB_OUT, "NFL_TRADES", db, { ...opts, compareOn: (d) => d.trades });
  if (!DRY_RUN) {
    fs.mkdirSync(path.dirname(CRAWL), { recursive: true });
    fs.writeFileSync(CRAWL, JSON.stringify(crawl));
    fs.writeFileSync(TRADES, JSON.stringify(trades));
  }
}

main().catch((err) => {
  console.error(err.stack || err.message);
  process.exit(1);
});
