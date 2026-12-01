// The shared scripts/lib code the page and the refresh scripts both use.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const { summarizeWeek, mergeExtras, isWeekFinal } = require("../scripts/lib/sleeper-scores");
const snapshots = require("../scripts/lib/snapshots");
const { ROOT } = require("./load-app");

const row = (id, first, last, position, team, stats, opponent = "BUF") => ({
  player_id: id, team, opponent, stats, player: { first_name: first, last_name: last, position },
});

test("summarizeWeek: scores, OUT and extras", () => {
  const players = [
    { id: "gibbs", name: "Jahmyr Gibbs", team: "DET", position: "RB" },
    { id: "lap", name: "Sam LaPorta", team: "DET", position: "TE" },
    { id: "allen", name: "Josh Allen", team: "BUF", position: "QB" },
  ];
  const rows = [
    row("9221", "Jahmyr", "Gibbs", "RB", "DET", { gp: 1, pts_ppr: 21.34, off_snp: 40, tm_off_snp: 60, rush_att: 15, rec_tgt: 4 }),
    row("1", "Sam", "LaPorta", "TE", "DET", {}),                         // DET played, he didn't: OUT
    row("2", "Backup", "Back", "RB", "WAS", { gp: 1, pts_ppr: 5 }, "DET"), // not in the pool: an extra, WAS → WSH
  ];
  const wk = summarizeWeek(rows, players);
  assert.equal(wk.scores.gibbs, 21.3);
  assert.deepEqual(wk.dnp, ["lap"]);
  assert.equal(wk.scores.allen, undefined); // BUF hasn't played: blank, not OUT
  assert.ok(!wk.dnp.includes("allen"));
  assert.deepEqual(wk.details.gibbs, { opp: "BUF", snap: 67, tgt: 4, car: 15 });
  assert.equal(wk.extras["2"].team, "WSH");
  assert.equal(wk.allowed.BUF.RB, 21.3);
});

test("isWeekFinal: last week stays live until display_week moves on too", () => {
  // The Tuesday after Monday night: Sleeper's week is 8, display_week still 7.
  const tuesday = { season_type: "regular", week: 8, display_week: 7 };
  assert.equal(isWeekFinal(tuesday, 6), true);
  assert.equal(isWeekFinal(tuesday, 7), false);
  assert.equal(isWeekFinal({ ...tuesday, display_week: 8 }, 7), true);
  assert.equal(isWeekFinal({ season_type: "regular", week: 8 }, 7), true); // no display_week
  assert.equal(isWeekFinal({ season_type: "post", week: 1, display_week: 1 }, 18), true);
});

test("trimPlayers keeps two-way players under their skill position", () => {
  const { trimPlayers } = require("../scripts/lib/sleeper-players");
  const t = trimPlayers({
    12530: { full_name: "Travis Hunter", position: "DB", fantasy_positions: ["DB", "WR"], team: "JAX" },
    1379: { full_name: "Kyle Juszczyk", position: "FB", fantasy_positions: ["RB"], team: "SF" },
    5: { full_name: "Just A Corner", position: "CB", fantasy_positions: ["DB"], team: "JAX" },
    6: { full_name: "Free Agent", position: "WR", team: null },
  });
  assert.deepEqual(Object.keys(t).sort(), ["12530", "1379"]);
  assert.equal(t[12530].position, "WR");
  assert.equal(t[1379].position, "RB");
});

test("pickNbaWaivers: hot, available and opportunity picks, skipping the drafted and the injured", () => {
  const { pickNbaWaivers } = require("../scripts/lib/nba-waivers");
  const points = (s) => s.pts || 0;
  const game = (date, pts, min = 30) => ({ date, stats: { pts, sp: min * 60 } });
  const two = (pts, min) => [game("2026-10-25", pts, min), game("2026-10-26", pts, min)];
  const player = (id, team, status = null) => ({ name: `P${id}`, position: "PG", positions: ["PG"], team, status });
  const players = {
    1: player(1, "LAL"), 2: player(2, "LAL"), 3: player(3, "BOS"), 4: player(4, "BOS", "Out"),
    5: player(5, "GSW"), 6: player(6, "GSW", "Out"), 7: player(7, "MIA"), 8: player(8, "MIA"),
  };
  const weeks = [[
    { id: "1", games: two(34) },     // hot and widely added: Must Add
    { id: "2", games: two(40) },     // drafted early: assumed rostered
    { id: "3", games: two(45) },     // fine, but...
    { id: "4", games: two(45) },     // ...this one is Out
    { id: "5", games: two(24) },     // teammate 6 (a 35-point player) is out: Speculative
    { id: "7", games: two(25) },     // 3+ games left: Streamer
    { id: "8", games: two(40, 12) }, // too few minutes
  ]];
  const targets = pickNbaWaivers({
    state: { season_type: "regular", week: 2 }, weeks, players, points, today: "2026-10-27",
    season: [{ id: "6", gp: 4, stats: { pts: 140 } }], previous: [],
    projections: [{ id: "2", adp: 40 }], adds: [{ player_id: "1", count: 9000 }],
    schedule: ["2026-10-28", "2026-10-29", "2026-10-31"].map((date) => ({ date, week: 2, home: "MIA", away: "NYK", done: false })),
  });
  const by = Object.fromEntries(targets.map((t) => [t.id, t.priority]));
  assert.deepEqual(by, { 1: "Must Add", 3: "Must Add", 5: "Speculative", 7: "Streamer" });
  assert.match(targets.find((t) => t.id === "5").note, /P6 is out/);
  assert.match(targets.find((t) => t.id === "1").note, /9,000 adds/);
  assert.deepEqual(pickNbaWaivers({ state: { season_type: "pre" } }), []);
});

test("mergeExtras: players who only logged zeros are left out", () => {
  const byWeek = {
    1: { scores: { a: 1 }, extras: { 10: { name: "Ten", team: "X", position: "WR", pts: 4 }, 11: { name: "Zero", team: "X", position: "QB", pts: 0 } } },
    2: { scores: { a: 2 }, extras: { 10: { name: "Ten", team: "Y", position: "WR", pts: 6 } } },
  };
  const { scores, players } = mergeExtras(byWeek);
  assert.deepEqual(players.map((p) => p.id), ["sl-10"]);
  assert.equal(players[0].team, "Y"); // latest team
  assert.equal(scores[2]["sl-10"], 6);
  assert.equal(scores[1]["sl-11"], undefined);
});

test("snapshot files read back exactly as written", () => {
  for (const [file, header, format] of [
    ["data/nfl-scores.js", snapshots.SCORES_HEADER, snapshots.formatScores],
    ["data/dynasty-values.js", snapshots.DYNASTY_HEADER, snapshots.formatDynasty],
  ]) {
    const full = path.join(ROOT, file);
    const data = snapshots.readSnapshot(fs, full, header);
    assert.ok(data, `${file} didn't parse`);
    assert.equal(format(data), fs.readFileSync(full, "utf8"), `${file} doesn't round-trip`);
  }
});

test("the dynasty snapshot's fields match its rows", () => {
  global.window = {};
  require("../data/dynasty-values.js");
  const snap = global.window.DYNASTY_SNAPSHOT;
  assert.deepEqual(snap.fields, snapshots.DYNASTY_FIELDS);
  for (const qb of ["1qb", "sf"]) {
    assert.ok(snap[qb].length > 100);
    for (const r of snap[qb]) assert.equal(r.length, snap.fields.length);
  }
});

test("espn-college: seasons, games, team shares and breakout", () => {
  const E = require("../scripts/lib/espn-college");
  const seasons = E.parseSeasons({
    teams: { "ohio-state-buckeyes": { id: "194", shortDisplayName: "Ohio State" } },
    categories: [
      { name: "receiving", names: ["receptions", "receivingYards", "yardsPerReception", "receivingTouchdowns"],
        statistics: [
          { season: { year: 2025 }, teamSlug: "ohio-state-buckeyes", stats: ["87", "1,243", "14.3", "12"] },
          { season: { year: 2024 }, teamSlug: "ohio-state-buckeyes", stats: ["20", "200", "10.0", "1"] },
        ] },
      { name: "defensive", names: ["totalTackles"], statistics: [{ season: { year: 2025 }, teamSlug: "ohio-state-buckeyes", stats: ["1"] }] },
    ],
  });
  assert.deepEqual(seasons.map((s) => [s.year, s.team, s.rec, s.recYds, s.recTd]), [[2024, "Ohio State", 20, 200, 1], [2025, "Ohio State", 87, 1243, 12]]);
  assert.equal(seasons[1].totalTackles, undefined);

  const log = E.parseGamelog({
    names: ["passingYards", "adjQBR"], events: { a: {}, b: {}, c: {} },
    seasonTypes: [{ displayName: "2025 Postseason", categories: [{ totals: ["300", "50.0"] }] }, { displayName: "2025 Regular Season", categories: [{ totals: ["3,000", "78.0"] }] }],
  });
  assert.deepEqual(log, { g: 3, qbr: 78 });

  const team = E.parseTeamTotals({ results: { stats: { categories: [
    { name: "receiving", stats: [{ name: "receivingYards", value: 3755 }, { name: "receivingTouchdowns", value: 33 }] },
    { name: "rushing", stats: [{ name: "rushingYards", value: 2161 }, { name: "totalYards", value: 5916 }] },
    { name: "general", stats: [{ name: "gamesPlayed", value: 14 }] },
  ] } } });
  const sh = E.shares(seasons[1], team);
  assert.equal(sh.recYds, 33.1);
  assert.equal(sh.recTd, 36.4);
  assert.equal(sh.dominator, 34.8);
  assert.equal(sh.rushYds, null);
  assert.equal(E.breakoutYear([{ year: 2024, shares: { dominator: 12 } }, { year: 2025, shares: sh }]), 2025);
});

test("prospects-2027.js has every CLASS_2027 espnId", () => {
  const src = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  const ids = [...src.matchAll(/espnId: "(\d+)"/g)].map((m) => m[1]);
  const sandbox = { window: {} };
  require("vm").runInNewContext(fs.readFileSync(path.join(ROOT, "data/prospects-2027.js"), "utf8"), sandbox);
  for (const id of ids) assert.ok(sandbox.window.PROSPECTS_2027.players[id], `no college stats for espnId ${id}`);
});

const market = require("../scripts/lib/nba-market");

test("nba-market parseTrade: who got what, picks by drafts away, redraft drops picks", () => {
  const tx = {
    type: "trade", status: "complete", transaction_id: "9", status_updated: 1000, roster_ids: [2, 13],
    adds: { 4001: 2, 4002: 13, 4003: 13 },
    draft_picks: [
      { season: "2027", round: 1, roster_id: 13, owner_id: 2, previous_owner_id: 13 },
      { season: "2026", round: 2, roster_id: 2, owner_id: 13, previous_owner_id: 2 }, // already made
    ],
  };
  const t = market.parseTrade(tx, { id: "L", type: 2, size: 12, season: "2026" });
  assert.equal(t.format, "dynasty");
  assert.deepEqual(t.sides, [["4001", "pick-1-1"], ["4002", "4003"]]);
  assert.equal(market.pickInfo("pick-1-1", "2026").label, "2027 1st");
  const r = market.parseTrade(tx, { id: "L", type: 0, size: 12, season: "2026" });
  assert.deepEqual(r.sides, [["4001"], ["4002", "4003"]]);
  assert.equal(market.parseTrade({ ...tx, status: "failed" }, { id: "L", type: 2, season: "2026" }), null);
  assert.equal(market.parseTrade({ ...tx, roster_ids: [1, 2, 3] }, { id: "L", type: 2, season: "2026" }), null);
});

test("nba-market cleanTrades: drops lopsided, oversized, unknown and past a league's cap", () => {
  const prior = { a: 100, b: 90, c: 10, d: 5 };
  const t = (id, sides, league = "L", ts = 1e12) => ({ id, ts, sides, league, weight: 1 });
  const kept = market.cleanTrades([
    t("fair", [["a"], ["b"]]),
    t("lopsided", [["a"], ["d"]]),
    t("unknown", [["a"], ["zz"]]),
    t("big", [["a"], ["b", "c", "d", "c", "d", "c", "d"]]),
  ], prior).map((x) => x.id);
  assert.deepEqual(kept, ["fair"]);
  const many = Array.from({ length: market.LEAGUE_CAP + 5 }, (_, i) => t(`t${i}`, [["a"], ["b"]], "busy", 1e12 + i));
  assert.equal(market.cleanTrades(many, prior).length, market.LEAGUE_CAP);
});

test("nba-market fitValues: trades move values, thin assets stay near the model", () => {
  // The model says A and B are even, but managers keep paying B + C for A.
  const prior = { A: 100, B: 100, C: 40, D: 50 };
  const now = Date.now();
  const trades = Array.from({ length: 30 }, (_, i) => ({ id: String(i), ts: now - i * 86400000, weight: 1, league: String(i), sides: [["A"], ["B", "C"]] }));
  const fit = market.fitValues(trades, prior, { now, halfLife: 30 });
  assert.ok(fit.values.A > fit.values.B * 1.15, "A rises above B");
  assert.ok(Math.abs(fit.values.D - 50) < 0.5, "untraded D keeps its model value");
  // One stud beats two half-as-good players (the consolidation premium).
  assert.ok(market.sideValue({ x: 100, y: 50, z: 50 }, ["y", "z"]) < 100);
  // A single strange trade barely moves anything.
  const one = market.fitValues([{ id: "x", ts: now, weight: 1, league: "q", sides: [["D"], ["A"]] }], prior, { now, halfLife: 30 });
  assert.ok(one.values.A > one.values.D, "one trade doesn't flip A and D");
});

test("nba-market scaleValues and tiers: top is 9999, tiers break at big drops", () => {
  const rows = market.scaleValues({ values: { a: 50, b: 49, c: 30 }, n: { a: 3, b: 0, c: 1 } }, { a: 40, b: 49, c: 30 }, ["a", "b", "c"]);
  assert.deepEqual(rows.map((r) => [r.id, r.v]), [["a", 9999], ["b", 9799], ["c", 5999]]);
  assert.deepEqual(market.tiers(rows), [1, 1, 2]);
});

test("nba-market ageFactor and priorValues: young players climb in dynasty", () => {
  assert.ok(market.ageFactor(21, 3) > 1 && market.ageFactor(34, 3) < 0.8);
  const line = (id, name, gp, pts) => ({ id, name, position: "PG", team: "SAC", gp, stats: { pts } });
  const snap = {
    state: { season: "2026", previous_season: "2025" },
    "season-2026": [line("young", "Young", 10, 300), line("old", "Old", 10, 300)],
    "season-2025": [line("young", "Young", 70, 2100), line("old", "Old", 70, 2100)],
    players: { young: { name: "Young", age: 21, team: "SAC" }, old: { name: "Old", age: 34, team: "SAC" } },
  };
  const d = market.priorValues(snap, "dynasty"), r = market.priorValues(snap, "redraft");
  assert.ok(d.young > d.old * 1.3);
  assert.equal(Math.round(r.young), Math.round(r.old));
  assert.ok(d["pick-1-1"] > 0 && r["pick-1-1"] == null);
});

const nfl = require("../scripts/lib/nfl-market");
const crawl = require("../scripts/lib/sleeper-crawl");

test("nfl-market leagueExtra and formatOf: Superflex from the lineup, TE premium from scoring", () => {
  assert.deepEqual(nfl.leagueExtra({ roster_positions: ["QB", "RB", "SUPER_FLEX"], scoring_settings: { bonus_rec_te: 0.5 } }), { qb: "sf", tep: 0.5, idp: false });
  assert.deepEqual(nfl.leagueExtra({ roster_positions: ["QB", "QB", "WR"], scoring_settings: {} }), { qb: "sf", tep: 0, idp: false });
  assert.equal(nfl.leagueExtra({ roster_positions: ["QB", "WR", "DL", "LB", "DB"] }).idp, true);
  assert.equal(nfl.leagueExtra({ roster_positions: ["QB", "WR", "IDP_FLEX"] }).idp, true);
  assert.equal(nfl.leagueExtra({ roster_positions: ["QB", "FLEX"] }).qb, "1qb");
  assert.equal(nfl.formatOf({ type: 2, qb: "sf" }), "dynasty-sf");
  assert.equal(nfl.formatOf({ type: 0, qb: "1qb" }), "redraft-1qb");
  assert.equal(nfl.formatOf({ type: 3, qb: "1qb" }), null);
});

test("nfl-market parseTrade: picks by rookie drafts away, redraft drops picks, TEP and keepers count half", () => {
  const inSeason = Date.UTC(2026, 9, 15), offseason = Date.UTC(2026, 3, 1);
  const tx = (ts) => ({
    type: "trade", status: "complete", transaction_id: 7, status_updated: ts, roster_ids: [1, 2], adds: { 100: 1, 200: 2 },
    draft_picks: [{ season: "2027", round: 1, owner_id: 1 }, { season: "2026", round: 2, owner_id: 2 }, { season: "2027", round: 5, owner_id: 2 }],
  });
  const league = { id: "L", type: 2, size: 12, season: "2026", qb: "sf", tep: 0 };
  const t = nfl.parseTrade(tx(inSeason), league);
  assert.equal(t.format, "dynasty-sf");
  assert.deepEqual(t.sides, [["100", "pick-1-1"], ["200"]]); // 2026 picks are made by October; no 5th rounds
  const pre = nfl.parseTrade(tx(offseason), league);
  assert.deepEqual(pre.sides, [["100", "pick-2-1"], ["200", "pick-1-2"]]); // before the 2026 draft, it's next
  assert.deepEqual(nfl.parseTrade(tx(inSeason), { ...league, type: 0 }).sides, [["100"], ["200"]]);
  assert.equal(nfl.parseTrade(tx(inSeason), { ...league, tep: 1 }).weight, 0.5);
  assert.equal(nfl.parseTrade(tx(inSeason), { ...league, type: 1, tep: 1 }).weight, 0.25);
  assert.equal(nfl.parseTrade({ ...tx(inSeason), roster_ids: [1, 2, 3] }, league), null);
  assert.equal(nfl.pickInfo("pick-1-1", inSeason).label, "2027 1st");
  assert.equal(nfl.pickInfo("pick-1-1", offseason).label, "2026 1st");
});

test("nfl-market priorValues: young players climb in dynasty, Superflex lifts QBs, picks are dynasty-only", () => {
  const players = {
    qb: { name: "QB", position: "QB", age: 27 }, wr: { name: "WR", position: "WR", age: 26 },
    young: { name: "Young", position: "RB", age: 22 }, old: { name: "Old", position: "RB", age: 29 },
  };
  for (let i = 0; i < 60; i++) players[`f${i}`] = { name: `F${i}`, position: ["QB", "RB", "WR", "TE"][i % 4], age: 27 };
  const cur = { qb: { gp: 9, pts: 200 }, wr: { gp: 9, pts: 160 }, young: { gp: 9, pts: 150 }, old: { gp: 9, pts: 150 } };
  for (let i = 0; i < 60; i++) cur[`f${i}`] = { gp: 9, pts: 40 + i };
  const inputs = nfl.playerInputs({ players, cur, prev: {} });
  const d1 = nfl.priorValues(inputs, "dynasty-1qb"), dsf = nfl.priorValues(inputs, "dynasty-sf"), r = nfl.priorValues(inputs, "redraft-1qb");
  assert.ok(d1.young > d1.old * 1.2);
  assert.equal(Math.round(r.young), Math.round(r.old));
  assert.ok(dsf.qb / dsf.wr > d1.qb / d1.wr);
  assert.ok(d1["pick-1-1"] > 0 && r["pick-1-1"] == null);
  assert.deepEqual(nfl.pagePickValues("pick-1-1", 4000, Date.UTC(2026, 9, 15)), { "2027-1-early": 5000, "2027-1-mid": 4000, "2027-1-late": 3200 });
});

test("nfl-market IDP: defenders by group, two-way players stay on offense, IDP formats value defenders", () => {
  assert.equal(nfl.idpPosition({ position: "CB", fantasy_positions: ["DB"] }), "DB");
  assert.equal(nfl.idpPosition({ position: "DE" }), "DL");
  assert.equal(nfl.idpPosition({ position: "OLB", fantasy_positions: ["LB"] }), "LB");
  assert.equal(nfl.idpPosition({ position: "DB", fantasy_positions: ["DB", "WR"] }), null, "Travis Hunter is a WR here");
  assert.equal(nfl.idpPosition({ position: "WR" }), null);
  const players = { qb: { name: "QB", position: "QB", age: 27 }, lb: { name: "LB", position: "LB", age: 25 } };
  for (let i = 0; i < 60; i++) players[`o${i}`] = { name: `O${i}`, position: ["QB", "RB", "WR", "TE"][i % 4], age: 27 };
  for (let i = 0; i < 120; i++) players[`d${i}`] = { name: `D${i}`, position: ["DL", "LB", "DB"][i % 3], age: 27 };
  const cur = { qb: { gp: 9, pts: 200 }, lb: { gp: 9, pts: 0, idp: 150 } };
  for (let i = 0; i < 60; i++) cur[`o${i}`] = { gp: 9, pts: 40 + i };
  for (let i = 0; i < 120; i++) cur[`d${i}`] = { gp: 9, pts: 0, idp: 30 + i / 2 };
  const inputs = nfl.playerInputs({ players, cur, prev: {} });
  assert.ok(Math.abs(inputs.players.lb.ppg - 150 / 9) < 0.01, "defenders use IDP points");
  const plain = nfl.priorValues(inputs, "dynasty-sf"), idp = nfl.priorValues(inputs, "dynasty-sf-idp");
  assert.equal(plain.lb, undefined, "no defenders outside IDP formats");
  assert.ok(idp.lb > 0 && idp.qb > 0 && idp["pick-1-1"] > 0);
  assert.ok(nfl.isIdpFormat("dynasty-1qb-idp") && !nfl.isIdpFormat("dynasty-1qb"));
});

test("nfl-market tradeDatabase: IDP formats index into the list given", () => {
  const now = Date.UTC(2026, 10, 1);
  const t = (format) => ({ ts: now - 1000, format, size: 12, sides: [["1"], ["2"]] });
  const formats = [...nfl.FORMATS, ...nfl.IDP_FORMATS];
  const db = nfl.tradeDatabase({ "dynasty-sf": [t("dynasty-sf")], "dynasty-sf-idp": [t("dynasty-sf-idp")] }, { 1: "A", 2: "B" }, now, formats);
  assert.deepEqual(db.formats, formats);
  assert.deepEqual(db.trades.map((x) => db.formats[x[1]]).sort(), ["dynasty-sf", "dynasty-sf-idp"]);
  assert.deepEqual(nfl.tradeDatabase({ "dynasty-sf-idp": [t("dynasty-sf-idp")] }, {}, now).trades, [], "without the IDP formats, none");
});

test("sleeper-crawl addPoint and trend: one point a week, the newest moves forward", () => {
  const h = { dates: [] };
  crawl.addPoint(h, "2026-10-01", { a: [{ id: "x", v: 100 }] }, ["a"], 53);
  crawl.addPoint(h, "2026-10-08", { a: [{ id: "x", v: 110 }] }, ["a"], 53);
  crawl.addPoint(h, "2026-10-10", { a: [{ id: "x", v: 120 }] }, ["a"], 53);
  crawl.addPoint(h, "2026-10-12", { a: [{ id: "x", v: 130 }] }, ["a"], 53);
  assert.deepEqual(h.dates, ["2026-10-01", "2026-10-08", "2026-10-12"]);
  assert.deepEqual(h.a.x, [100, 110, 130]);
  assert.deepEqual(crawl.trend(h, "a", 11), { x: 30 });
});

test("nfl-market tradeDatabase: newest first, picks become their draft year, names only for players used", () => {
  const dec = Date.UTC(2025, 11, 10), apr = Date.UTC(2026, 3, 1), oct = Date.UTC(2026, 9, 1);
  const usable = {
    "dynasty-sf": [
      { ts: dec, size: 10, sides: [["100"], ["pick-1-1"]] },  // the 2026 1st
      { ts: oct, size: 12, sides: [["200"], ["pick-1-2", "100"]] }, // the 2027 2nd
    ],
    "redraft-1qb": [{ ts: apr, sides: [["300"], ["100"]] }],
    "bogus": [{ ts: apr, sides: [["9"], ["9"]] }],
  };
  const db = nfl.tradeDatabase(usable, { 100: "A", 200: "B", 400: "Unused" }, Date.UTC(2026, 10, 17));
  assert.equal(db.draftYear, 2027);
  assert.deepEqual(db.trades, [
    [oct, 1, 12, ["200"], ["p2027-2", "100"]],
    [apr, 2, 12, ["300"], ["100"]],
    [dec, 1, 10, ["100"], ["p2026-1"]],
  ]);
  assert.deepEqual(db.names, { 100: "A", 200: "B", 300: "Unknown player" });
});

test("nfl-market pick slots: thirds by record, the right season's standings, one request per league", async () => {
  const roster = (id, wins, losses, fpts) => ({ roster_id: id, settings: { wins, losses, ties: 0, fpts } });
  const rosters = [roster(1, 8, 2, 1500), roster(2, 2, 8, 1100), roster(3, 5, 5, 1300), roster(4, 5, 5, 1200), roster(5, 7, 3, 1400), roster(6, 3, 7, 1000)];
  assert.deepEqual(nfl.pickSlots(rosters), { 6: "early", 2: "early", 4: "mid", 3: "mid", 5: "late", 1: "late" });
  assert.equal(nfl.pickSlots(rosters.map((r) => roster(r.roster_id, 1, 1, 100))), null); // too early in the season

  const league = { id: "L", type: 2, size: 12, season: "2026", qb: "sf", tep: 0, prev: "P" };
  assert.equal(nfl.slotLeague(league, Date.UTC(2026, 3, 1)), "P"); // renewed, before its draft: last season's final standings
  assert.equal(nfl.slotLeague(league, Date.UTC(2026, 10, 1)), "L"); // in season
  assert.equal(nfl.slotLeague({ ...league, season: "2025" }, Date.UTC(2026, 1, 1)), "L"); // offseason, not yet renewed

  const tx = { type: "trade", status: "complete", transaction_id: 9, status_updated: Date.UTC(2026, 10, 1), roster_ids: [1, 2], adds: { 100: 1 },
    draft_picks: [{ season: "2027", round: 1, roster_id: 6, owner_id: 2 }, { season: "2028", round: 1, roster_id: 1, owner_id: 2 }] };
  const t = nfl.parseTrade(tx, league);
  assert.deepEqual(t.sides, [["100"], ["pick-1-1", "pick-2-1"]]);
  assert.deepEqual(t.picks, [[1, 0, 6]]); // only the next draft's pick
  const calls = [];
  const get = async (url) => { calls.push(url); return rosters; };
  const cache = new Map();
  await nfl.addPickSlots(t, league, get, cache);
  assert.deepEqual(t.slots, [[null], ["early", null]]);
  const again = nfl.parseTrade(tx, league);
  await nfl.addPickSlots(again, league, get, cache);
  assert.deepEqual(calls, ["/league/L/rosters"]);
  const kept = nfl.parseTrade(tx, league);
  await nfl.addPickSlots(kept, league, async () => { throw new Error("no request"); }, new Map(), { slots: [[null], ["late", null]] });
  assert.deepEqual(kept.slots, [[null], ["late", null]]); // the stored slot stays
  const db = nfl.tradeDatabase({ "dynasty-sf": [t] }, {}, Date.UTC(2026, 10, 17));
  assert.deepEqual(db.trades[0][4], ["p2027-1-early", "p2028-1"]);
});

test("nba-market tradeDatabase: picks become the draft after the trade's season, newest first", () => {
  const nba = require("../scripts/lib/nba-market");
  const usable = {
    dynasty: [{ ts: 2, size: 10, season: "2025", sides: [["1"], ["pick-1-1"]] }], // last season's: the 2026 1st
    redraft: [{ ts: 5, season: "2026", sides: [["2"], ["3"]] }],
  };
  const db = nba.tradeDatabase(usable, { 1: "A", 2: "B" }, Date.UTC(2026, 10, 17));
  assert.equal(db.draftYear, 2027);
  assert.deepEqual(db.trades, [[5, 1, 12, ["2"], ["3"]], [2, 0, 10, ["1"], ["p2026-1"]]]);
  assert.deepEqual(db.names, { 1: "A", 2: "B", 3: "Unknown player" });
  assert.equal(nba.nextDraftYear(Date.UTC(2027, 5, 1)), 2027); // before the June draft
});

test("check-data: stale, too small, off-season and unreadable files", () => {
  const { runChecks } = require("../scripts/check-data");
  const checks = [
    { file: "fresh.js", maxDays: 3, count: (d) => d.rows.length, min: 2 },
    { file: "stale.js", maxDays: 3, count: (d) => d.rows.length, min: 2 },
    { file: "small.js", maxDays: 3, count: (d) => d.rows.length, min: 2 },
    { file: "summer.js", maxDays: 3, months: [10, 11], count: () => 0, min: 1 },
    { file: "broken.js", maxDays: 3, count: () => 0, min: 0 },
  ];
  const files = {
    "fresh.js": { updatedOn: "2026-11-19", rows: [1, 2] },
    "stale.js": { updatedOn: "2026-11-10", rows: [1, 2] },
    "small.js": { updatedOn: "2026-11-20", rows: [1] },
  };
  const read = (f) => { if (!files[f]) throw new Error("missing"); return files[f]; };
  const byFile = Object.fromEntries(runChecks("2026-11-20", checks, read).map((r) => [r.file, r]));
  assert.equal(byFile["fresh.js"].ok, true);
  assert.match(byFile["stale.js"].message, /10 days ago/);
  assert.equal(byFile["stale.js"].ok, false);
  assert.match(byFile["small.js"].message, /only 1 entries/);
  assert.equal(byFile["broken.js"].ok, false);
  assert.equal(runChecks("2026-07-01", checks, read).find((r) => r.file === "summer.js").skipped, true);
});

test("check-data: the hand-kept lists' dates in index.html", () => {
  const { CHECKS, runChecks, readDataFile } = require("../scripts/check-data");
  const lists = CHECKS.filter((c) => c.file.startsWith("index.html#"));
  assert.deepEqual(lists.map((c) => c.file.split("#")[1]), ["WAIVER_TARGETS_UPDATED_ON", "INJURED_RESERVE_UPDATED_ON", "CLASS_2027_UPDATED_ON"]);
  // Each date really is in index.html.
  for (const c of lists) assert.match(readDataFile(c.file).updatedOn, /^\d{4}-\d{2}-\d{2}$/);
  const read = () => ({ updatedOn: "2026-11-23" });
  const at = (today) => Object.fromEntries(runChecks(today, lists, read).map((r) => [r.file.split("#")[1], r]));
  assert.equal(at("2026-12-01").WAIVER_TARGETS_UPDATED_ON.ok, true); // 8 days
  assert.equal(at("2026-12-02").WAIVER_TARGETS_UPDATED_ON.ok, false); // 9 days
  assert.equal(at("2026-12-02").CLASS_2027_UPDATED_ON.ok, true);
  assert.equal(at("2027-03-01").INJURED_RESERVE_UPDATED_ON.skipped, true); // off-season
  assert.equal(at("2027-03-01").CLASS_2027_UPDATED_ON.ok, false); // checked all year
});
