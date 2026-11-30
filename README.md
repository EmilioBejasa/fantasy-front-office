# Fantasy Front Office

*Run your fantasy team like a GM.* (Formerly FF ValueDiff. The local repo
folder and the `ff-valuediff:` browser-storage keys still use the old name,
so saved settings carry over.)

A fantasy football companion. Three tabs cover this season, on one shared player pool:
**Weekly Scores** (real results by week, or a full-season grid),
**Waiver Wire Targets** (live Sleeper trending activity, live picks worked
out from this season's usage, and a hand-picked pickup list), and **Injuries** (a live weekly injury report, plus who's out for the season or on IR/PUP,
and the earliest week each player can return). Three more cover dynasty
leagues: **Player Values** (live trade values for every player and rookie
pick, as a mock draft board or a searchable list), a **Trade Calculator** (starting from this month's biggest
risers and fallers), and a **2027 Class** preview of next year's rookies.

There's also a **basketball** side for points leagues, with eight rooms:
Scoreboard, Waiver Desk, Training Room, Boardroom, Big Board, War Room, Trade
Desk and Trading Floor (a KTC-style dynasty and redraft trade market built from
real Sleeper trades). See "Basketball" below. A Football | Basketball switch in
the header moves between the two sports.

## Running it

**Live site:** https://emiliobejasa.github.io/fantasy-front-office/ — hosted free on
GitHub Pages and deployed by `.github/workflows/deploy.yml` (Pages' source is
set to "GitHub Actions"). It runs `scripts/build.js`, which writes `dist/`:
the same files, except `index.html`'s JSX is compiled and minified ahead of
time with esbuild and Tailwind is a prebuilt `tailwind.css`. Visitors don't
download Babel (~630KB) or the Tailwind Play CDN script, or wait for them to
run. Local scripts get a content hash in their URL (`?v=`), and the data
files the page loads on demand get the deploy's `BUILD_ID`, so an update is
never stuck behind a cached copy. The deploy runs on every push to `master`
and after each data-refresh Action (a push made by a workflow's own token
doesn't start other workflows, so it listens for them with `workflow_run`).
So the live site picks up new scores and values on its own.

`index.html` itself is never rewritten by the build. It still runs as is
(in-browser Babel and the Tailwind CDN) when double-clicked or served
locally, and the hand-kept lists (`WAIVER_TARGETS`, `INJURED_RESERVE`, `CLASS_2027`) are edited in place; the refresh scripts write to `data/`. To
try the built version locally: `npm install --no-save esbuild@0.24.0
tailwindcss@3.4.17`, `node scripts/build.js`, then serve `dist/`.

**On a phone:** open the live site, then Share → **Add to Home Screen**
(Safari) or ⋮ → **Install app** (Chrome). It opens full screen like an
app, with the FFO icon. That's set up by `manifest.webmanifest` and the
`icon-*.png` / `apple-touch-icon.png` files; there's no service worker, since
the site needs live data anyway.

**Link previews:** the Open Graph tags in `<head>` give the link a title card
with `og-image.png` (1200×630) when it's pasted in Discord, iMessage or X.
The tags use absolute URLs to the live site, so update them if the address
ever changes.

To run it locally instead: no build step, no install. Just open `index.html` in a browser (double-click it,
or drag it into a browser window). It loads React and Babel from a CDN and
transforms the JSX in-browser.

The live data (the basketball side, and the "Trending on Sleeper" panel on
Waiver Wire Targets) needs the page served over http(s) with network
access, since `fetch` calls from a `file://` page hit browser restrictions
that a real server doesn't. From a double-clicked file the basketball pages
fall back to the daily snapshot in `data/nba-snapshot.js` instead. Any static file server
works, e.g. `python -m http.server` from this directory, then open
`http://localhost:8000/index.html`. Everything else in the app (Weekly
Scores, the hand-picked Waiver Wire list, Injured Reserve) works fine from a
plain double-clicked file too.

**Data health check:** `.github/workflows/check-data.yml` runs
`scripts/check-data.js` every day at 14:00 UTC, after the morning refreshes.
It fails (and GitHub emails you) if any `data/` file is older than its limit
or holds suspiciously few players or trades, so a refresh Action that quietly
breaks doesn't leave the site stale. Season-only files (NFL scores, NBA
stats and waivers) are skipped in their off-season. It also checks the
hand-kept lists in `index.html` by their `*_UPDATED_ON` dates, since nothing
refreshes those on their own: `WAIVER_TARGETS` and `INJURED_RESERVE` fail
after 8 days (September-December only), `CLASS_2027` after 45. Run it locally with
`node scripts/check-data.js`.

**About, Privacy and Terms** (`#/about`, `#/privacy`, `#/terms`, `InfoPage`)
are linked from the footer, with a Feedback link to GitHub Issues. Privacy
lists what the site keeps in the browser and has a button that clears every
`ff-valuediff:` key. Update its text before adding analytics, a backend or
other league platforms.

## Site layout

The page is laid out like a website, themed as an **executive front office**
(the site shell section at the bottom of `index.html`, styles in `<head>`):

- **Look:** navy and brass. There's a navy header with a brass trim line and
  a brass nameplate logo ("FFO"). Light mode uses warm paper tones and dark
  mode a night-office navy. Page and section titles are set in the Fraunces
  serif, body text in Inter (both from Google Fonts).
- **Every tool is a room in the office** (the `short` name in `PAGES`):
  | Room | Tool |
  |---|---|
  | Scoreboard | Weekly Scores |
  | Waiver Desk | Waiver Wire Targets |
  | Training Room | Injuries |
  | Break Room | Fantasy Trivia |
  | Film Room | Weekly Rankings (and Start / Sit) |
  | Boardroom | My Leagues |
  | War Room | Player Values (draft board and value list) |
  | Trade Desk | Trade Calculator |
  | Trade Ledger | Trade Database |
  | Trading Floor | Trade Market |
  | Scouting Dept. | 2027 Rookie Class |
  | Player File | Player Profile (no nav entry; reached from player names) |

  Basketball reuses the football names for its matching rooms (Scoreboard,
  Waiver Desk, Training Room, Break Room, Boardroom, War Room, Trade Desk, Trade Ledger,
  Trading Floor), plus the Big Board (Player Rankings).

  The nav, home folder tabs, page labels and browser tab titles use the room
  name. The page heading still says what the tool is.
- **Home page** (the Lobby, `#/`): a dashboard for the chosen sport. A short
  "Run your fantasy team like a GM" intro with buttons into the Trade Desk and
  waivers, a link to your saved league (or a prompt to connect one), then
  **Today on the Trading Floor** (`HomeDashboard`): the market's 30-day risers
  and fallers, football's Market vs FantasyCalc, and the three latest real
  trades. The trade files (and basketball's market and player list) load only
  for this sport, the trades once their row nears the screen (`useInView`).
  Last, that sport's tools as compact cards (`FeatureCard`) by room group.
- **Sport switch:** a Football | Basketball control next to the logo
  (`SportSwitch`), green for football and orange for basketball like
  Sleeper's sport colors (`color` in `SPORTS`). The same color carries
  through the site as `--sport` (set by `data-sport` on `<html>`): the
  header trim, active nav underline, Trade Desk and other main buttons,
  links, row and menu hovers and focus rings. The logo and home headline
  stay brass. Switching keeps you in the same room when the other sport
  has one (Scoreboard → Scoreboard), otherwise it opens that sport's first
  room. On the home page it just changes which sport the nav shows
  (remembered in `ff-valuediff:sport`).
- **Sticky top navigation** with two dropdowns per sport: *Game week* and
  *Dynasty* for football, *Game week* and *Front office* for basketball
  (`NavDropdown`). Each lists its rooms with an icon and a one-line
  description. They open on hover or click and close on outside click,
  Escape or picking a room. A brass **Trade Desk** button sits on the right.
  Below 768px wide it all becomes a hamburger menu. A sun/moon
  button switches light and dark. It follows the OS until used, then
  remembers the choice (`ff-valuediff:theme`). The choice is applied in
  `<head>` before render, so there's no flash.
- **Every page has its own URL**: `#/scores`, `#/waivers`, `#/injuries`,
  `#/rankings`, `#/leagues`, `#/draftboard` (`#/values` opens its value list),  `#/trade`, `#/2027`, and for
  basketball `#/nba/scores`, `#/nba/waivers`, `#/nba/injuries`, `#/nba/leagues`,
  `#/nba/rankings`, `#/nba/draftboard`, `#/nba/trade`. So the
  back button, bookmarks and reloads all work. A trade link (`#trade=…`, or
  `#nbatrade=…` for basketball) opens that Trade Desk with the trade, and
  leaving and coming back keeps it.
- **Player search (the Front Desk):** a "Search players" box in the header
  (a magnifier icon on smaller screens), also opened with Ctrl/Cmd+K or `/`
  from any page (`PlayerSearch`). Results show a headshot, position, team and
  injury tag; arrow keys and Enter open the player's file. A Football | Basketball
  switch picks which players it searches. Football searches Sleeper's player
  list plus the dynasty values, and valued players rank first. Basketball
  loads the NBA data the first time it's searched, and ranks by points this
  season. A name matches when each word you type starts one of its words
  ("jef", "jus jef"), then when the name just contains it.
- **Phone tab bar:** below 768px a navy bar at the bottom of the screen links
  the rooms people open most (`MobileTabBar`, `TAB_BAR`). Football: Scoreboard,
  Waiver Desk, Film Room, Trade Desk, Boardroom. Basketball: Scoreboard, Waiver
  Desk, Big Board, Trade Desk, Training Room. The hamburger still lists every
  room. On the home page, phones get the Football | Basketball switch under the
  intro (the header one is desktop-only), and the chosen sport's rooms are
  listed first, matching the tab bar.
- **Week pickers** stay on one line and scroll sideways on narrow screens,
  with the selected week scrolled into view (`PillGroup`'s `scroll`).
- A **footer** with links to every room and the data sources (Sleeper,
  FantasyCalc, DraftSharks, Yahoo Sports).
- **Color:** each tool keeps its own color and icon (`PAGE_STYLE`), used on
  its folder, its nav underline and the label above its title.
  - **Controls match their page:** every filter, setting and toggle on a page
    fills with that page's color (`--page-hue` on `<main>`, darkened a little
    as `--page-accent` so white labels stay readable), so no lone switch
    stands out. Only the Football | Basketball switches use the sport colors.
  - The `PosBadge` chips in tables use position colors (QB blue, RB orange,
    WR green, TE gold, picks pink, `POS_PILL_COLOR`). Trade sides are blue (A)
    and orange (B).
  - Value trends are green up and red down.
- **Favicon:** `favicon.svg`, a navy plaque with a brass "F" monogram.
- **Segmented controls:** each group of filter or setting options (format,
  QB, teams, scoring, TE premium, positions, weeks, views, adds/drops) is one
  rounded track. The highlight slides to the selected option (`PillGroup`,
  `.segmented` / `.seg`), in the page's color.
- **Less boxy pages:** the longer "where this data comes from" notes under
  each page title sit behind an **About this data** toggle (`AboutData`).
  The Sleeper league instructions stay visible. Panels have rounder corners,
  lighter edges and a soft shadow, and table headers have a tinted band.
- **Buttons:** standalone toggles (Raw values, Clear trade, +A / +B) use one shared `.pill` style. It
  tints on hover, presses down on click, and when selected fills with its
  color (set through `--pill-accent`) and a soft glow. Main actions are
  polished brass buttons that lift on hover, and table and team rows
  highlight on hover.
- **If a room crashes** (say, a malformed row from a live feed), `RoomBoundary`
  shows a message with Reload and Lobby buttons in place of that room, and the
  rest of the site keeps working. It logs the error to the console as `[FFO]`.
- **Keyboard and screen readers:** a "Skip to content" link (first Tab on any
  page), a focus ring on every link, button, toggle and input, labels on
  icon-only buttons (+A / +B, Start / Sit's +, the bell, theme and menu) and on
  every search box.
- **Roster alerts (the bell):** once a league is connected with your Sleeper
  username (so the site knows which team is yours), a bell in the header lists
  every change in your players' Sleeper designations (Questionable → Out, IR,
  back to active), football and basketball, newest first, with a count of new
  ones (`useRosterAlerts`, `AlertsButton`, kept in `ff-valuediff:alerts-v1`).
  It checks on every visit and every 30 minutes while the site is open.
  **Also notify me in this browser** turns on browser notifications for
  changes found while the site is open. The site has no server, so it can't
  notify while it's closed (that would take a push service); the bell catches
  up on the next visit. Some phone browsers only show notifications from a
  service worker, so there it's the bell only.

## Weekly Scores

Every player in the database for a given week, ranked highest to lowest by
that week's actual PPR fantasy points, or as a full Week 1-18 season grid
with a running total/average, sorted by either one (**Sort**, or the TTL and
AVG headers). The position filter defaults to **RB**, and
its buttons are ordered RB, WR, QB, TE, K, DEF, ALL — skill positions people are
actually checking waivers/streamers for first, the unfiltered view last.
Kickers and team defenses come straight from Sleeper's feed as extra players
(a defense's id is its team code, `sl-SEA`); they have no profile page and
no usage columns.
Each week's by-week view also shows that week's real bye teams (the full
2026 schedule, Weeks 5-14, hard-coded in `BYE_WEEKS` in `index.html`) —
that part is known for the whole season in advance, so it's shown
regardless of whether the week's games have happened.

Scores themselves are **real results, not projections or fabricated
numbers**, from Sleeper's stats API (`https://api.sleeper.com/stats/nfl/2026/<week>`,
the `pts_ppr` field). They **update automatically**: on every page load the
app asks Sleeper for the current week (`/v1/state/nfl`) and pulls every
week played so far, so new weeks, in-progress games and stat corrections
show up without editing anything. Each week's trimmed result is cached in
`localStorage` (finished weeks for 6 hours, the current week for 5 minutes).
While a week is in progress, the by-week view lists the teams **still to
play**; their players stay blank until their game is in. The by-week
selector only offers weeks with real scores and opens on the latest one that
at least 16 teams have played, so from Thursday night until Sunday it stays on
last week (the new week is one click away). It opens on ALL positions. The
season grid still shows all 18 week columns, blank until played.

The fetch-and-match logic lives in `scripts/lib/sleeper-scores.js`, which
the page loads with a plain `<script>` tag. Players are matched to Sleeper by
name and position, plus a short `SLEEPER_ID_OVERRIDES` list for names that
differ (e.g. "Kenny" Gainwell, "Cam" Ward). Sleeper's `WAS` is mapped to this
app's `WSH`. If you add a player whose Sleeper name differs, add them there.

`data/nfl-scores.js` is a **saved snapshot** (scores, did-not-play lists
and the extra players), used only if Sleeper can't be reached. The page
loads it only then (`loadNflScoresSnapshot`), so most visits never download
it. To refresh it, run `node scripts/refresh-scores.js` (Node 18+,
`--dry-run` to preview; the file format is in `scripts/lib/snapshots.js`).
A GitHub Action (`.github/workflows/refresh-scores.yml`) also runs it daily
at 10:00 UTC and commits the file when scores change; it can be run by hand
from the repo's Actions tab too. As of 2026-10-06 it holds all of Weeks 1-4,
including the Monday night NO@ATL game.

**OUT and IR instead of 0.** The weekly scores only list players who
actually played. Players whose team played but who didn't are in the week's
did-not-play list and show **OUT**, both in the grid and at the bottom of the
by-week table. Weeks inside an Injured Reserve stint show **IR** instead,
including future weeks up to the player's earliest possible return (or the
rest of the season for season-ending injuries). OUT and IR weeks don't
count toward AVG.

**Usage columns.** On desktop the by-week table also shows each scorer's
opponent, share of the team's offensive snaps, targets and carries, from the
same live feed (`details` in `summarizeWeek`). They're blank on the saved
snapshot.

## Weekly Rankings (Film Room)

`#/rankings` (`NflRankings`) ranks every QB, RB, WR, TE, K and DEF by Sleeper's
projected points for the week (`fetchWeekProjections`), in the shared
Scoring setting: Sleeper's own `pts_ppr`, `pts_half_ppr` or `pts_std`. TE
premium adds its bonus for each projected TE catch (`projectedPoints`).
Each row shows the position rank, team, matchup and the player's Sleeper
injury designation. The matchup (`Matchup`) is home or away and the game
day, from Sleeper's season schedule (`fetchNflSchedule`, no kickoff times),
plus a tag: **Good** when the opponent is one of the 8 defenses allowing the
most PPR points per game to that position this season, **Tough** for the 8
allowing the least (`defenseRanks`, built from `allowed` in the live weekly
stats; hover for the numbers). Players on bye have no projection, so they aren't
listed. It opens on the current week (`/state/nfl`), with the next week one
click away, and shows the top 150 for the chosen position.

**Start / Sit** sits above the table. Add two to four players, from the
search box or each row's **+**. The best projection among those who can play
gets **Start**. The rest get **Sit**, with how many points they trail by.
Anyone out for the season, on IR, PUP or the suspended list, or ruled Out is
marked to sit with the reason (`sidelinedReason`), whatever their projection.

## Waiver Wire Targets

Two parts, one live and one hand-curated:

**Trending on Sleeper** (top of the page) is a **live** panel — Sleeper's
API sends an open CORS header, so a browser tab can call it directly with no
refresh script or extension needed. It shows the top players being added
(or, via the toggle, dropped) across real Sleeper leagues in the last 24
hours, straight from Sleeper's own trending-add/drop endpoint, refetched on
every page load. This is raw community activity — add/drop counts only, no
reasoning — which is what distinguishes it from the curated list below.

Turning player IDs into names (and the live injury report) needs Sleeper's
`/players/nfl` list: ~15MB, ~2.5MB gzipped. So `scripts/refresh-players.js`
trims it to rostered QB/RB/WR/TE and the fields the app uses
(`scripts/lib/sleeper-players.js`) and writes `data/nfl-players.js` (~150KB,
~30KB gzipped). `.github/workflows/refresh-players.yml` runs it every 3 hours,
since injury designations change through the day. The page loads that file
on demand (`fetchSleeperPlayerMap`) and caches it in `localStorage` for 6
hours (`SLEEPER_PLAYERS_CACHE_KEY`). Only if the file is missing or more
than 12 hours old does it fetch the full list from Sleeper itself.

**League-neutral desks, league-aware league pages.** The Waiver Desks don't
take a league: they show every target, with FAAB bids as a share of the budget
(`LeagueScope` with `league={null}` hides any saved league from them). Each
league's own page in **My Leagues** (both sports) has a **Waiver wire** section
instead (`LeagueWaivers`, `NbaLeagueWaivers`): the same hand-picked and live
picks limited to players nobody in that league has (`rosterIndex`), FAAB bids
from that league's history, and the best available players by the league's own
values (`bestAvailable`: dynasty value in dynasty, this season's value in
redraft). The advice follows the format (`leagueWaiverTips`): dynasty vs
redraft, best ball, superflex, TE premium, league size and FAAB vs waiver
priority. Hand-picked targets are re-tiered for it (`leagueWaiverCall`): up a
tier for a QB in superflex, a TE with TE premium, and in dynasty a player whose
value ranks inside `WAIVER_KEEPER_DEPTH` per team ("Dynasty keeper"; low-value
streamers are tagged "Short-term only"), plus a tag when he'd fill one of your
bottom-third position rooms.

**Your league** (`ff-valuediff:my-league`): **Make this my league** on a
league page saves it per sport (league ID, name, user ID; rosters are fetched
fresh each visit and on the refresh tick, `useMyLeagueState`). It stars
**your** players (★) wherever a player name link appears and puts a "Your
league" link on the home page. Basketball's My Leagues finds a league by
username or ID with `MyLeagueBar`.

**FAAB bids** (`faabMarket`, `faabBid`, `useFaabMarket`, football only) sit under
each target's priority. On a FAAB league's page (Sleeper's
`settings.waiver_type` 2) they're dollars: each tier takes a range of the bids the
league has won this season (Must Add the 75th-95th percentile, Speculative
45th-70th, Streamer 15th-35th, Deep League up to the 15th), or a share of the budget
until there are `FAAB_MIN_HISTORY` bids. Either is multiplied by a pace, the
league's average money left against an even spend to the playoffs (0.75-1.5×), and
capped at what you have left if a username was connected (with a league ID there's
no "you"). A summary shows your money, the most on another team, the league average
and the winning bids so far. On the Waiver Desk, bids are a share of the
budget; in a league without FAAB, none show.

**Live picks** (`LivePicks`, `buildLivePicks`) are worked out on every visit
from the live weekly scores and Sleeper's designations, so the desk is never
without a current list. They're for the waiver week (`waiverWeek`): the
latest week with scores, or the next one once only Monday night is left.
Each candidate's last two games are compared with his games before that
(weeks his team played without him count as zeros, so a player who came off
the bench shows up). The score adds:

- half his recent points per game (a third for QBs);
- his rise in opportunities (carries + 1.5 × targets for RBs, 1.6 × targets
  for WRs and TEs) and in snap share;
- Sleeper adds in the last 48 hours, on a log scale from 1,000;
- 3 points when a 10-point-a-game starter at his position on his team is out
  or on IR, and minus 4 when he's on bye that week.

Players need 7+ points and 35%+ of snaps a game over those two games (QBs 14+
and 50%+). Anyone ruled out, doubtful, suspended or on IR/PUP is left off.
Without a connected league, the top 120 skill players by points per game
(2+ games) in the weeks before the last two count as rostered
(`likelyRosteredIds`), so a breakout still shows up, and so do the top 150
by today's redraft trade value (`valuedIds`), which catches stars back from
injury; with one, availability is exact. A score of 20+ is **Must Add**,
14+ **Speculative**, and below that QBs and TEs are **Streamers** and the
rest **Deep League**. Each row's reason is written from the same numbers
("Jeremiyah Love is out (ankle); snaps up from 4% to 49%; …"). The top 20
are listed.

Below that is the **hand-picked** list, labeled with the week it's for
(`WAIVER_TARGETS_WEEK`) and when it was updated. Once the waiver week moves
past that week, the live picks move to the top and the hand-picked list
folds away under "a week behind", so stale notes don't pass as current. Each entry is tagged with a priority
(Must Add / Speculative / Streamer / Deep League) and a one-line reason.
It's a single **always-current** list (`WAIVER_TARGETS` in `index.html`, a
flat array) meant to reflect this week's best targets, replaced wholesale as
the season moves on rather than accumulating a new dated list every week —
sorted by priority (Must Add first, Deep League last) regardless of the
order entries were added in. There's no live ownership/snap-share source to
pull this part from (that's what the Sleeper panel above is for), so it's
edited by hand — update `WAIVER_TARGETS` (and `WAIVER_TARGETS_WEEK` /
`WAIVER_TARGETS_UPDATED_ON`) as real in-season news (injuries, depth-chart
moves, snap counts) comes in.

If `WAIVER_TARGETS` is ever emptied out, the page shows an explicit
"nothing added yet" state rather than a guess. As of this writing (2026-10-20) it holds
20 Week 7 targets, based on Week 3-6 usage, Sleeper's injury designations
and its most-added list rather than preseason guesses: injury vacancies
(Davante Adams out 6-10 weeks; Pittman, Doubs, Shipley and Bigsby on IR; Barkley,
Monangai and Bateman out; Hurts out for the season), target/snap share winners,
and streamers. BUF, JAX, LAC and WSH are on bye in Week 7, so none of their
players are listed.

## Injuries

**This Week's Injury Report** (top of the tab) is **live**: every player in
the pool, plus the waiver targets, whose current Sleeper designation is
Out, Doubtful, Questionable or not active (e.g. Lamar Jackson, questionable
with an ankle injury), most serious first, with a count of each above the
table (Out red, Doubtful orange, Questionable amber). Each row shows the
injury and how the player's most recent game went. It comes from the same `/players/nfl` payload as the
trending panel, now cached for 6 hours instead of 24 because designations
change daily. Official injury reports come out Wednesday through Friday, so
early in the week a designation may be carried over from the last game.

Below that, the hand-kept IR lists: every fantasy-relevant player who's out for the season or on injured
reserve or reserve/PUP (`INJURED_RESERVE` in `index.html`). Both lists mean
at least four games out. Each entry has the injury, the week the current
absence started (`sinceWeek`, 1 for players who started the season there)
and, unless it's season-ending, the **earliest return** week: four team
games after `sinceWeek`, skipping the team's bye (`irReturnWeek`). That
date is a minimum, and many players take longer.

As of 2026-10-21 it holds 51 players, from Sleeper's injury designations
(IR/PUP) plus team news (newest: Davante Adams, ruptured hamstring and
surgery, back Week 12 at the earliest after the Rams' Week 11 bye). Nine are season-ending: Achane (torn ACL), Dart
(knee surgery), Jayden Higgins (torn ACL), Pearsall (PCL surgery), Hurts
(blood clots), Jayden Reed (neck surgery), Jaylin Lane (ankle fracture),
Durham Smythe (torn Achilles) and Josh Oliver (torn biceps). Entries can
use an extra player's `sl-` id too. The same list drives the IR cells in
Weekly Scores.

**The site keeps it current from Sleeper** (`mergeInjuredList`): anyone in
the pool Sleeper lists on IR or PUP who isn't in `INJURED_RESERVE` yet is
added (marked *from Sleeper*, starting the week after his last game, and out
for the season if the injury is a torn ACL, Achilles, patellar tendon or Lisfranc), and hand-kept
entries Sleeper shows as active again are dropped (season-ending ones stay).
So the hand list only needs editing to add details Sleeper doesn't have: a
better injury description, a stint's real start week, or a season-ending
call for another injury.

**Before editing it, run `node scripts/check-injuries.js`** (after
`node scripts/refresh-players.js` for the newest designations). It changes
nothing. It reads `INJURED_RESERVE`, `data/nfl-players.js` and
`data/nfl-scores.js`, then lists:
- entries Sleeper shows as healthy again;
- entries for players who scored after their `sinceWeek`;
- stints past their earliest return that are still listed;
- pool players Sleeper has on IR/PUP that aren't hand-listed;
- one-word injury descriptions.

`--week N` overrides the upcoming week. The logic is `checkInjuries`, which is tested in `tests/app.test.js`.

The rest of the page:
- **Return watch** (`returnWatch`) lists IR/PUP stints whose earliest return
  is this week or next (`waiverWeek`), plus hand-listed IR players Sleeper
  now has as Questionable or Doubtful (back at practice). Season-ending ones
  are left out.
- **Changed since you last looked** (`useInjuryChanges`) compares Sleeper's
  statuses for the report pool with the ones this browser saved on its last
  visit (`ff-valuediff:injury-seen-v1`, the same `diffStatuses` as the
  roster alerts). It keeps 3 days of changes. Saved statuses are merged, not
  replaced, so players who load later (the scores' extras) keep their
  history.
- **With a Sleeper league connected** (from the Waiver Wire), your players (★)
  come first in every list, other teams' players are tagged *Rostered*, and
  an *All players | My team* toggle (saved per browser) filters everything
  to your roster. Return watch adds a note: "activate from IR when cleared"
  for yours, "stash candidate" for unrostered ones.

## Dynasty tabs

**Values default to the site's own football Trade Market.** Every football
value in the app (War Room, Trade Desk, league pages, profiles, home-page
risers) comes from `data/nfl-market.js` (`marketValueSet` and
`applyMarketValues` in `useDynastyValues`), which
`scripts/refresh-nfl-market.js` rebuilds daily (the Refresh NFL market
Action) from completed trades in public Sleeper football leagues, with the
same formula as the basketball Trading Floor (`scripts/lib/nba-market.js`;
the football parts are in `scripts/lib/nfl-market.js`, the crawl both share
in `scripts/lib/sleeper-crawl.js`):

- four formats: dynasty and redraft, each 1QB and Superflex (a league with a
  SUPER_FLEX slot or two QB slots). Keeper and TE-premium leagues' trades
  count half (TE premium is applied on top by the page, as before);
- the model the fit starts from (and that a rarely traded player stays near)
  is PPR points per game above a positional replacement level (this season
  blended with last), with a per-position age curve over four seasons in
  dynasty; picks are keyed by rookie drafts away and fit one value per round,
  with early/late spread around it;
- dynasty uses the dynasty values, with the redraft values for the
  this-season comparisons (Win-now / Future tags, a team's lean); redraft
  uses redraft for both;
- FantasyCalc still supplies the player list (names, ages, teams, picks).
  Players the market doesn't list keep FantasyCalc's value, rescaled to the
  market's scale by the ratio of the 10 players nearest them in value
  (`marketRescaler`). FantasyCalc's generic "2027 1st" is the mid 1st;
- the 30-day trend is the market's (from `data/nfl-market-history.js`, one
  point a week, which also draws the profile graph's Trade Market line and
  league pages' team sparklines), falling back to FantasyCalc's;
- the values don't change with league size or scoring, so those settings
  only affect the FantasyCalc fallbacks and the trade calculator's
  roster-spot credit;
- KeepTradeCut, DynastyProcess, Dynasty Superflex (`data/market-values.js`)
  and FantasyCalc (`fcValue`, `fcRedraftValue`) stay as comparisons in the
  trade calculator's consensus. If `data/nfl-market.js` is missing, KTC's
  values are used the same way, and without either, FantasyCalc's.

The player list and fallback values are **FantasyCalc's** trade values
(`https://api.fantasycalc.com/values/current?isDynasty=<true|false>&numQbs=<1|2>&numTeams=<8-14>&ppr=<0|0.5|1>`),
built from real trades on fantasy platforms. FantasyCalc sends an open CORS
header, so the page fetches them directly on load, the same way it fetches
Sleeper. Each settings combination's trimmed list (dynasty: about 400
players plus 24 generic rookie picks like "2027 1st (Early)"; redraft: about
200 players, no picks) is cached in `localStorage` for 2 hours, and an open page re-checks
when you return to the tab and every 30 minutes. Players are
keyed by their **Sleeper player_id**, which FantasyCalc includes, so nothing
is matched by name.

**League settings** sit at the top of the War Room and the Trade
Calculator. They're shared between the tabs and remembered in the browser
(`DYNASTY_SETTINGS_KEY`):

| Setting | Options | How it's applied |
|---|---|---|
| Format | Dynasty · Redraft | FantasyCalc's `isDynasty`. Redraft has no picks |
| QB | 1QB · Superflex | `numQbs` |
| Teams | 8 · 10 · 12 · 14 · 16+ | `numTeams` (FantasyCalc stops at 14, so 16+ uses its 14-team values) and the trade calculator's roster-spot credit |
| Scoring | PPR · Half · Std | `ppr` |
| TE premium | None · +0.5 · +1.0 · +1.5 per catch | **An estimate**: FantasyCalc has no TE-premium values, so TE values are boosted by 10% / 20% / 30% for the top TE, scaling down to half that for fringe TEs (`TEP_BOOST`, `applyTePremium`) |

Loading a Sleeper league on the Trade Calculator sets all five from the
league (`settingsFromLeague`). Keeper leagues count as dynasty, and guillotine leagues as redraft. The 2027 Class
tab only uses the QB setting and always uses dynasty values.

The fetch-and-trim logic lives in `scripts/lib/fantasycalc.js`, loaded with
a plain `<script>` tag like `sleeper-scores.js`. `data/dynasty-values.js`
is a **saved snapshot** of the 12-team PPR dynasty values in both QB
formats, loaded only if FantasyCalc can't be reached (for other settings the
page says the snapshot is only an approximation). Until values arrive, the
dynasty pages are empty for a moment, or show the last settings' values when
you switch. Each row is a compact array in the file's `fields` order. To
refresh it, run `node scripts/refresh-dynasty.js` (`--dry-run` to
preview). A GitHub Action (`.github/workflows/refresh-dynasty.yml`) runs
it every Tuesday at 11:00 UTC and commits on change. It shares a
concurrency group with the scores Action so the two never push over each
other.

### Player Values (War Room)

One room, two views (`DraftBoard`, with a Draft board | Value list switch;
the view is kept in the URL as `#/draftboard` or `#/values`). The **draft
board** is a mock draft straight down the values: every team takes the most
valuable player left, so 1.01 is the No. 1, snaking or linear, with rookie
picks on or off in dynasty. The **value list** (`ValueList`, formerly its own
Value Board tab) has every player and pick, ranked by value for the selected league settings,
filterable by position (or Picks, in dynasty) and searchable by name or team. Each row shows position rank, age, value (with a
bar relative to #1) and the 30-day trend. It also shows the player's live Sleeper
injury designation, from the same cached `/players/nfl` map as the
Injuries tab. Two tags compare redraft value (this season
only) with dynasty value, for players worth at least 1,500:
**Win-now** when redraft value is 15%+ higher (older producers a contender
should buy), **Future** when it's under half and the player is 25 or younger
(young stashes, and anyone out for the season).

### Trade Database

Every completed two-team trade the football Trade Market is fit from
(`data/nfl-trades.js`, written by `scripts/refresh-nfl-market.js`; picks are
stored by draft year, so a pick that's since been drafted shows as such),
listed newest first with the date and time, league size and what each side
got. The page shows the last 30 days (`TRADE_DB_DAYS`) in your format, each
player and pick at today's value with each side's plain total (no stud
adjustment or roster spot credit; open the trade on the Trade Desk for the
verdict); a thin two-color bar shows each side's share of the plain total
(`TradeBalanceBar`). Filter by players and picks: the search's dropdown lists every one
in those trades, most traded first, with picks by round in any slot ("2027
1st") or by slot; choose several (a trade must have all of them, on either
side) and take any out again with its ✕. The search is kept in the link
(`#/trades?with=<id>,p2027-1`, `tradeDbHash`), so other pages link straight
to a player's trades. Sleeper doesn't say
where a future pick will land, but each traded pick names its original team,
so the crawl marks the next draft's picks early, mid or late (thirds of the
league) from that team's standing as the trade is first read: the league's
final standings for offseason trades (the previous season's league once it's
been renewed), its standings so far in season once teams average four games
(`pickSlots`, `addPickSlots` in lib/nfl-market.js; one rosters request per
league per run with such trades). Picks further out, and trades collected
before this started, show just the year and round. The market still fits
one value per round; slots only label the trades so far.

The same trades tie the market into the rest of the site
(`useRecentTrades`, the file loads only when needed):

- **Player profiles** (both sports) get a *Recent trades* box: how often
  the player was traded in the last 30 days in your format, the newest
  three, and a link to all of them on the Trade Ledger (`PlayerTrades`).
- **Trade Desk** (both sports): *Real trades like this one* under the
  verdict lists recent trades with any of the deal's players or picks, most
  overlap first, then those that split them the same way, turned so Side A
  got what Team A gets (`tradeDbComparables`). Basketball's needs a market
  picked under Values.
- **Ledger → Trade Desk:** every trade with all its assets still valued
  opens on the Trade Desk. A basketball link ends in its market format
  (`#nbatrade=…~dynasty`), which the Trade Desk switches to.

The **formula check** (`tradeDbCheck`, no longer shown on the page) judges
each trade the way KTC's trade database does (each asset at today's value,
through the Trade Calculator's formula in that trade's league size). Real
trades are deals both managers took, so a formula in line with them calls
most of them close, and the side getting fewer pieces shouldn't come out
ahead or behind on average. The tests keep it that way.

### Fantasy Trivia (Break Room)

`#/trivia` and `#/nba/trivia` (`TriviaRoom`) are quick games made from the
site's own data, so the questions change as values and scores do:

- **Daily Grid** (football only, the default game, `TriviaDailyGrid`): one
  prompt a day, the same for everyone, such as "Every RB with 250+ PPR points
  in 2024", "Every TE with a top-3 finish, 2015–2025", "Every QB who finished
  top 12 in both 2023 and 2024" or "Every KC player with a 225+ PPR point
  season". `triviaGridPrompts` builds every prompt `data/nfl-seasons.js` can
  answer completely (a cutoff must clear each season's #30, since the file
  keeps the top 30) with 6–25 answers. `triviaDailyPrompt` walks a fixed
  shuffle of them one per day, so nothing repeats until the list runs out. The
  grid turns over at midnight ET (`triviaToday`). Players type names, with no
  hints: a slot shows only "?" until it's found. Misses are counted, and today's
  progress is saved in this browser (`ff-valuediff:daily-grid`). A finished grid can be shared as text,
  and there's a random practice grid after the daily.
- **Higher or Lower** (`triviaValueQuestion`): which of two players is worth
  more, from the top 150 by value (football in your league settings,
  basketball in the Trading Floor's format), at least 5% apart.
- **Who Scored More** (football only, `triviaPointsQuestion`): two QBs, RBs,
  WRs or TEs who each scored 8+ PPR points in the same finished week (never
  the newest week, which may still have games left).
- **Name the Team** (`triviaTeamQuestion`): a top-150 player and four teams.
- **Top 20** (football only, `TriviaTopTwenty`): a Sporcle-style grid of a
  season's top 20 RBs, WRs, TEs or QBs by full-PPR points, with no hints:
  each slot shows only its rank until it's found. The current season counts through the last finished week
  (`triviaTopList`); every finished season back to 2015 comes from
  `data/nfl-seasons.js` (`triviaPastList`), the top 30 per position from
  Sleeper's season totals, written by `node scripts/refresh-seasons.js`.
  Past seasons don't change, so run it once a year after the regular season
  ends to add the new one (no Action runs it). A name fills
  its slot as soon as it's typed (`triviaMatchGuess`: full name, suffix
  optional, or a last name no one else in the top 20 has); Enter on a miss
  says whether the player is just outside the top 20, and Give up reveals the
  rest.

Each game keeps a streak (Top 20 keeps a best score per position), saved in
this browser (`ff-valuediff:trivia-best`).

### Trade Market (Trading Floor)

`#/market` (`NflMarket`) puts the football Trade Market, the values the site
uses by default, on its own page like basketball's, in your format (mode, QB
and TE premium from the shared league settings):

- **Table** (`MarketTable`, shared with basketball): value, 30-day change,
  trades behind the value (*thin* under 5; the count links to that asset's
  trades on the Trade Ledger), the fit's model value and the gap to it, and
  **vs FC**: FantasyCalc's rank among players minus the market's, so + means
  managers pay more than FantasyCalc says (`nflMarketRows`). Only what the
  market lists is shown; TE premium lifts values but not the model. A
  **12 wk** sparkline per player (md+ widths; dynasty only, since
  `data/nfl-market-history.js` keeps no redraft history) comes from the
  weekly history (`historyPoints`), green when up over those weeks.
- **Profiles** get a *Trade market* box (`NflMarketProfile`): value, rank,
  30-day change, trades behind the value, the model's value, vs FantasyCalc
  and the 12-week sparkline.
- **Risers and fallers** (`MarketMovers`) and **Market vs FantasyCalc**
  (`MarketVsConsensus`): the biggest 30-day moves and rank gaps among
  players worth 1,500+.
- **Latest trades**: the newest Trade Ledger trades, with a link to the rest.

### Trade Calculator

Add players or picks to what each team gets. Each side shows its plain value,
any adjustments, and an adjusted total. Below the verdict, tabs keep the rest
out of the way: **Real trades (n)** (recent Trade Ledger trades with the
deal's assets), **Other calculators** (`MarketComparison`) and **Movers**
(this month's risers and fallers, with +A / +B buttons). An empty desk opens
on Movers; with a deal it opens on the tab last picked (`tradeDeskTab`,
remembered in `ff-valuediff:trade-desk-tab`), else Real trades. Trades that aren't one-for-one are
adjusted the way the big calculators do it (`evaluateTrade`, constants in
`TRADE_FORMULA`):

- **Stud adjustment** (like KeepTradeCut and DynastyDaddy): each asset
  counts toward a "trade score" at 20% (filler) to 30% (the best player in
  the league) of its value. The share is higher the closer the asset is to
  the best player in the league. The side with the lower score is behind by
  the value of the one extra player it would need to catch up, found by
  bisection as KTC does.
- **Roster spot credit** (like FantasyCalc): the side getting fewer players
  can fill each open spot from waivers. So it's credited with the value of
  about the (teams × 25)th-best player, a slightly better one for each extra
  spot. That's where **league size** matters: in 8 teams the free agent is
  worth about 900, in 14 teams under 100. Bigger leagues credit less, so
  depth matters more.

The constants are fit to real trades with the formula check above: the stud adjustment used to also favor whichever asset was best in
the trade (`trade: 0.1`), which had the calculator saying the side getting
fewer pieces won the typical real 2-for-1 or 3-for-1 by about 20%. Without
it, every trade shape in Superflex reads within about 4% (1QB still leans
about 6% toward the side getting fewer pieces), and four mid players still
don't beat a star on volume. Basketball's (`NBA_TRADE_FORMULA`, one per
Trade Market format) are fit the same way to its own trades: the original
constants had the side getting fewer pieces winning by about 20% (dynasty)
and 12% (redraft); a smaller league-wide stud premium (`overall` 0.05, no
in-trade premium) brings both within about 3%, with dynasty's roster spot
credit at 3/4 (`credit`). Rest-of-season points use redraft's. It's this
app's own blend, not any one site's exact formula. Within 5% (or 250) is "fair", and up to 15% "slightly
favors". **Raw values** turns both adjustments off. A collapsible "How this
is calculated" note on the page shows the current waiver-level player and
value. "To even it out" re-runs the whole formula for every candidate to find
the three closest.

The trade is stored in the URL hash (`#trade=<ids>|<ids>`), so a reload
keeps it and the link can be shared. A link with a trade in it opens
straight on this tab.

**Market movers this month** (below the calculator, `TradeMovers`): the
five biggest 30-day risers and fallers worth at least 1,500, each with
**+A / +B** to drop him into the trade. Ranking every team in a Sleeper
league is the Boardroom's job (it used to be repeated here too), and the
panel links there.

### My Leagues

**Week N matchup** (`useWeekMatchups`, `WeekMatchup`), on every league page
from the draft until the end of the season, above the standings. It shows the
league's current week (`settings.leg`) from the lineups the managers have set.
Your starters and your opponent's line up slot by slot. Bold points are
already scored. Italic points are Sleeper's projection in the league's own
scoring (`starterProjection`, also used by the standings sims). Each team
has a projected total and its win odds (`winOdds`): a normal model with
`STANDINGS_SPREAD` of each side's unplayed points as the spread. Below that,
"Around the league" lists every other matchup with its projected scores and
the favorite's odds. Team names open that team's roster. It re-checks with
the page's refresh tick, so live scores move.

The **Boardroom** (`MyLeagues`) has two kinds of page:

- **`#/leagues`** lists your leagues. Enter a Sleeper username (remembered in `ff-valuediff:sleeper-user`) to list
  every football league that user is in this season, each tagged with its format, size, QB format, scoring and TE
  premium. A league ID opens that league directly.
- **`#/leagues/<id>`** is one league's own page. It has a link back to all leagues, works with the browser's back
  button and bookmarks, and the browser tab shows the league's name. A loaded league is kept, so reopening it is
  instant.

A league page values the league with **its own settings**, not the shared ones above. It loads a separate FantasyCalc
value set through the same `useDynastyValues` cache. It opens with a team banner, then the sections in an order that
follows your team's situation (`LEAGUE_SECTION_ORDER`, applied with CSS `order`): a contender's page leads with this week's
matchup and the standings, a rebuilder's with its building blocks; the offseason leads with building blocks and picks,
and everything else uses team, matchup, standings, league pulse, building blocks, power rankings, settings:

- **Team banner** (`TeamBanner`): your Sleeper avatar, team name and lean, tinted in the lean's color, with up to three
  facts that set the team apart in its league (`teamHeadline`: a win or losing streak from Sleeper's roster metadata,
  a top-3 or last points rank, playoff odds of 60%+ or 15% or less, and in dynasty the youngest or oldest lineup, the
  most first-round picks, the hottest or coldest roster value this month). On the right: roster value (counting up),
  its 30-day change and a sparkline of the players' combined Trade Market value over the last 8 weekly points
  (`teamValueSeries`, data/nfl-market-history.js). **Since your last visit** (`useLastVisit`, this browser's
  `localStorage`, at least an hour apart) shows the change in value, roster rank and record since then.
- **Playoff schedule** (`PlayoffSchedule`, `playoffOutlook`): the shown team's lineup against its opponents in the
  league's playoff weeks (`playoffWeeks`, from `playoff_week_start`, `playoff_teams` and `playoff_round_type`). Each game
  is colored by `defenseRanks` (the PPR points that defense has allowed to the position this season: the top 8 are good,
  the bottom 8 tough), and an average rank in the top or bottom 12 makes the player's outlook Good or Tough. The dynasty
  **Trade Targets** page shows the same line on each win-now buy, for Weeks 15-17, with a sort by it.
- **Building blocks** (`BuildingBlocks`, dynasty): your players 24 and under, best first with their 30-day trend, and
  the picks you own in the next three drafts, by year.
- **League pulse** (`LeaguePulse`): the league's completed trades, adds and drops over the last 3 weeks (Sleeper's
  `/league/<id>/transactions/<week>`, `useLeagueTransactions`). Each trade shows what each side got, valued with the
  league's values, and this app's verdict (`valueTrade` with `evaluateTrade`). Adds and drops show players worth
  1,000+ (`PULSE_MIN_VALUE`), with the FAAB bid. Highlights: the longest win streak, the points leader, and the biggest
  30-day riser and faller on a roster.
- Panels across the site fade in when they appear and numeric stat tiles count up (`useCountUp`, `CountUp`); both are
  off when the viewer prefers reduced motion.

- **Values follow the league's own type** (no switch): dynasty and keeper leagues use dynasty values and show each
  team's lean (Contender / In the mix / Rebuilding); redraft and guillotine leagues (Sleeper type 3) use redraft
  values.
- **Your team** is the user's roster (any team can be picked). It shows ranks among the league for roster value
  (dynasty, including owned picks), lineup value and record/points. Dynasty adds a **This season** rank (the lineup's
  redraft values) and a lean (Contender / In the mix / Rebuilding, `teamLean`). The lean goes by the standings
  first: 60%+ projected playoff odds (`LEAN_CONTEND_ODDS`) makes a contender even with a bottom-half roster, and 20%
  or less (`LEAN_TANK_ODDS`) a seller even with a top-half roster. Without projections (season over, or they didn't
  load), after 3 games a winning record in a playoff spot or the bottom third of the standings does the same.
  Otherwise it's by thirds of the league on this season's lineup. The lean also steers the trade targets. Redraft
  shows bench depth instead. It also shows each position room's rank against the league
  average, the best lineup in the league's slots (`bestLineup`), and the bench.
- **Injuries count** (`sidelinedReason`, the same designations as the Injuries tab). Players out long-term (out for the
  season per `seasonOverIds`, or on Sleeper's IR, PUP or suspended list) are left out of the lineup behind the
  lineup-value and this-season ranks, power rankings and trade ideas (a target out long-term adds nothing to a lineup).
  The **Best lineup, week N** card (N is the league's current week) also leaves out players ruled Out (or NA) this
  week and anyone on a bye, and lists the **sidelined starters** with the reason. Doubtful and Questionable players
  still start.
- **Other teams open as dropdowns** in the power rankings (`RosterBreakdown`): click a team to see its QB, RB, WR
  and TE (best first) and, in dynasty, its picks, each with value, age and injury tag. Several can be open at once.
  Above the roster, a **strategy guide** (`TeamStrategy`) shows the team's lean, roster/lineup ranks and playoff odds,
  its game plan (`teamGamePlan`) and its three best trade targets (`suggestTrades`, worked out when opened). The game
  plan follows the lean: a contender **gains production** (upgrade its weakest rooms, pay with picks and young
  players who don't start, partners are the rebuilding teams); a rebuilder **sheds points** (sell veterans at or past
  `SELL_AGE` for their position, QB 31, RB 26, WR 28, TE 29, to the contenders, and build around players 24 and under);
  a team in the mix leans young or win-now by its lineup's average age, or is told to pick a lane. In redraft it's
  just the weakest room to upgrade and the deepest to deal from.
- **Trade Block** (its own tab under Dynasty, `#/targets`, `TradeBlock` and `tradeBlock`): no league needed. It
  uses the War Room's dynasty values in the format picked on the page (QB, teams, scoring, TE premium), split by
  position into two buckets. **If you're competing**: veterans (26 and up) scoring like starters this season (top
  1.5/2.5/3.5/1.5 × teams at QB/RB/WR/TE in points per game, `TRADE_BLOCK_STARTERS`, from Sleeper's season stats in
  the scoring picked, via `useSeasonPpg`) and worth at least as much this season (redraft value) as in dynasty, so a
  rebuilder sells them at a dynasty price, by points per game; anyone out long-term is left out. Until the stats
  load, it's veterans worth 10%+ more this season than in dynasty, by redraft value. **If you're rebuilding**: players 24 and under worth 30%+ of the top value, plus players 27 and under
  out for the year but back next season (`outForYearIds`), with buy-lows (▼, `buyLowSignal`: down 3%+ in 30 days and scoring well below their value rank) ranked higher; rows show points per game.
  Up to ten per position (`TRADE_BLOCK_PER_POSITION`). In dynasty leagues, the league page's team panel no longer
  lists trade targets; this tab does instead.
- **Buy low** (`buyLowTargets`, dynasty only) targets come first in each strategy guide (up to three of its four
  cards). Only ones with a fair offer are shown. A rebuilder's usual targets must also be worth 30% of the top
  value (`REBUILD_TARGET_MIN_SHARE`), not prospects far down the board. A buy-low is young (25 and under), expensive (40%+ of the top value) players on other teams whose KTC value dropped 3%+
  in 30 days while they score below their value, at least 4 spots (or 30% of their value rank) lower in points per
  game at their position than in value, over 3+ games. Points per game come from Sleeper's season stats
  (`useSeasonPpg`) in the league's own scoring. Players out long-term are left out (an injury discount, which trade
  targets cover). Each comes with the fair offer that costs the team least: veterans first for a rebuilder, picks and
  bench players first for a contender, never one of its own young players in a dip.
  Team names in the standings and trade ideas open (and scroll to) that team's dropdown. The panel up top is always
  your team; opened by league ID with no Sleeper user, a **Your team** menu picks which one that is.
- **Trade targets** (`suggestTrades`) suggest deals for a team: on your team panel in redraft, and in each strategy
  guide. They're grouped by position (QB, RB, WR, TE) with up to three per position, weakest room first. Each deal is a player on another
  team, alone or with a second player from that team, plus an offer from this roster that the Trade Desk's formula
  (`evaluateTrade`, same league size) calls fair or a slight overpay. Offers are the roster's 14 most valuable assets,
  one or two at a time; 2-for-2s are left to the Trade Desk. Under each target, a line says what managers paid for him
  lately (`tradePrice`, through `TradePriceContext`): the median plain total of the other side, at today's values, over
  the last 30 days' trades in the league's format where he went alone, linking to them on the Trade Ledger. What counts
  as a better deal depends on the team:
  - In redraft, and for a dynasty team in the mix, it's the biggest gain in best-lineup value. The gain must be at
    least 250, or 10% of the target's value if that's more.
  - For a dynasty contender, it's the same, scored on this season's (redraft) values.
  - For a dynasty rebuilder, it's players who are cheap now but valuable later, paid for with veterans (26 and up).
    The deal must make the roster at least two years younger on average. Picks aren't suggested. Targets are:
    - young players, 24 and under
    - players 27 and under who are **out for the season but back next year**, bought while the price is down. An
      injured player counts as three extra years of age drop, since this season is all a rebuilder gives up. A player
      counts as out for the season if:
      - `INJURED_RESERVE` marks them `seasonEnding`, or
      - Sleeper has them on IR/PUP with an ACL, Achilles, patellar tendon or Lisfranc injury (`outForYearIds`).

      Low redraft value alone isn't used, because rookies on short IR stints have it too. These players are never
      suggested to other teams as lineup upgrades.

  **Deals are built around the other team.** Every offer has to fix something for them (`partnerHelps`). It can do
  that in three ways:
  - fill a position where they're in the league's bottom 40%; a rebuilding team gets only 40% credit for a veteran
    (27 and up)
  - bring a rebuilding team picks or players 24 and under
  - make a contending team's lineup better

  Each deal's base score is multiplied by fit factors (`FIT`), strongest first:
  1. how badly the other team needs what's offered (0.45× to 1.9×)
  2. whether the target comes from a room where they have plenty (1.35×) or are thin (0.7×)
  3. this team's own need at the target's position (0.8× to 1.3×)
  4. whether the two teams' windows complement each other: a contender trading with a rebuilder gets 1.35×, while two
     contenders or two rebuilders get 0.75×
  5. for a dynasty team in the mix, whether the target's age matches its core's value-weighted age (young under 25.5,
     veteran over 27.5)

  Each card explains the deal from the other team's side first. It names the hole the offer fills ("Chabuda is 10th
  of 10 at WR: Emeka Egbuka fills that"), the room they can spare the target from, and their window. It then gives
  this team's need and who moves to the bench.

  To keep the ideas varied, each position's deals come from different trade partners with different offers, no
  player is targeted twice, and no asset is offered in more than three deals overall. A position with nothing fair
  says so. **Open in Trade Desk** loads the trade with the league's settings.
- **Standings** (`ProjectedStandings`, above the power rankings) show this season's record, points for, points
  against and max points for, from Sleeper. **End of season** (the default) projects them through the regular season:
  - the remaining weeks are played on the league's real schedule (Sleeper's matchups), using Sleeper's weekly
    projections scored in the league's own scoring (each stat line × `scoring_settings`, so TE premium, IDP and K/DEF
    count). Bonuses the projections leave out are estimated (`withProjectedBonuses`): first-down bonuses from projected
    passing, rushing and receiving first downs; 40+ yard TDs as a share of TDs (~10% passing and receiving, ~3.5%
    rushing); yardage milestones (100+ rushing or receiving, 300/400+ passing, ...) as the odds of reaching them, with
    weekly yards spread around the projection (`YARD_SPREAD`, fit to 2026 weeks 1-7);
  - each future week a team scores its best projected lineup in the league's slots (taxi squads left out), times how
    close to its best lineup it has started so far (PF ÷ max PF, kept between 75% and 100%). That best lineup is its
    projected max PF;
  - a week already under way uses the lineups actually set, with points already scored in place of projections;
  - players out for the season score nothing (`seasonOverIds`: season-ending entries in `INJURED_RESERVE`, plus
    Sleeper IR/PUP players with a torn ACL, Achilles, patellar tendon or Lisfranc). Sleeper's weekly projections sit out the four-game IR
    minimum, then bring every player back, season-ending or not;
  - 2,000 seasons are simulated (each team-week drawn around its projection, 18% as one standard deviation) for the
    average record, PF and PA, playoff odds and 1-seed odds. Median leagues get the extra game vs the median. Seeds
    go by wins, then points for. A dashed line marks the playoff cutoff.

  **Today** shows the current standings only. Projections are about 2 MB per week, fetched when a league page opens
  and kept for the visit. Hidden for guillotine leagues and before the draft.
- **Power rankings** rank every team by total value in dynasty, or by best lineup in redraft. Each team has a bar split
  by position.
- **Use in Trade Desk** copies the league's settings to the shared settings and opens the Trade Desk with that
  league's ID filled in.
- A **League settings** table, at the bottom, shows each setting, what the league uses and how it's applied:
  - format
  - teams (over 14 uses 14-team values)
  - QB (Superflex or 2QB both get Superflex values)
  - points per catch (nearest of PPR/half/std)
  - TE premium (the TEP estimate)
  - bonuses (`leagueBonuses`: first downs, yardage milestones, 40+ yard plays and TDs, position catch bonuses, IDP
    bonuses), counted in projections and projected standings but not in trade values
  - starting slots and roster size

  Settings FantasyCalc has no option for are listed but not modeled: 6-point passing TDs, and K/DEF/IDP slots.

### 2027 Class

A hand-curated list (`CLASS_2027` in `index.html`, like
`WAIVER_TARGETS`) of the top 2027 rookie prospects, with their 1QB and
Superflex rookie-draft ranks, school, size and a short note. It's sorted by
whichever format is selected. There's no live source for college
prospects, so ranks and notes are copied from published rankings, listed in
`CLASS_2027_SOURCES` and linked at the bottom of the tab. As of 2026-11-02
it holds the 36 prospects in The Big Board's Nov 2, 2026 top 30 in 1QB or
Superflex, with its ranks; notes carried over from DraftSharks' Oct 1
rankings and Yahoo's Sep 3 big board. Schools are where ESPN lists each
player now. Replace it wholesale as new rankings come out.

The top of the tab is live: what each 2027 1st and 2nd (early/mid/late) is
worth right now, and the player with the closest value. Each prospect also
shows the pick his rank lines up with in a 12-team league (ranks 1-4 early
1st, 5-8 mid, 9-12 late, and so on) at its current value.

**College production.** Each `CLASS_2027` entry carries its ESPN athlete id
(`espnId`), and `scripts/refresh-prospects.js` (every Sunday, by
`.github/workflows/refresh-prospects.yml`) writes every prospect's college
seasons to `data/prospects-2027.js` from ESPN's keyless college football API
(`scripts/lib/espn-college.js` lists the endpoints). Season totals include
the postseason, and each season is compared with the player's own team's
totals that year. The table's Production column shows the latest season, and
each name opens a prospect page at `#/prospect/<espnId>` (`ProspectProfile`):
rookie ranks and the projected pick, this season's national ranks, the
underlying metrics, and every college season. The metrics are, for WR/TE, the
dominator rating (average of his share of team receiving yards and TDs),
yards share, yards per catch and breakout season (the first at a 20%+
dominator); for RB, rushing-yards share, scrimmage-yards share of the team's
total yards, yards per carry and scrimmage yards per game; for QB, completion
%, yards per attempt, TD:INT and ESPN's adjusted QBR (regular season).
Adding a prospect means finding their ESPN id (the number in their
espn.com/college-football/player URL) and re-running the script. ESPN's
college data has no birthdates, so breakout age isn't shown.

### Consensus across calculators

Under the trade verdict (which uses KTC, like the rest of the app), the
Trade Calculator re-runs the same trade with each calculator's values,
through this app's own formula: KeepTradeCut, FantasyCalc (live, in the
league's size and scoring), and in dynasty DynastyProcess and Dynasty
Superflex (redraft: KTC redraft and FantasyCalc only). The **consensus**
on top averages each calculator's signed margin (gap ÷ bigger side) and
reads it with the same fair / slight / favors thresholds
(`consensusVerdict`), with a count of how many calculators make the same
call and a note when KTC alone disagrees. None of these sites let a web page fetch
their values, so they come from
[Dynasty Daddy](https://dynasty-daddy.com), which collects them:
`dynasty-daddy.com/api/v1/player/all/today?market=<n>` (0 KeepTradeCut, 2
DynastyProcess, 3 Dynasty Superflex, 4 KeepTradeCut redraft), keyed by
Sleeper player_id. `scripts/refresh-market-values.js` writes them to
`data/market-values.js`, and the **Refresh market values** Action runs it
daily at 10:30 UTC. These are 12-team PPR values in 1QB and Superflex only,
with no league size, scoring or TE-premium options; FantasyCalc's generic
"2027 1st" picks use the mid pick.

## Basketball

Season-long (redraft) **points leagues** only. No dynasty, no category
leagues. Everything is live from Sleeper's public NBA API
(`scripts/lib/sleeper-nba.js`, loaded with a plain `<script>` tag as
`window.SleeperNBA`). The data loads the first time a basketball page
opens and is cached in `localStorage` (`ff-valuediff:nba-v1:*`):
- the NBA state (10 minutes)
- this season's totals (1 hour) and last season's (1 day)
- the trimmed player list with injuries (6 hours)
- each fantasy week (1 day, or 10 minutes for the current week)

**Snapshot.** If a request to Sleeper fails (Sleeper is down, no network,
or a double-clicked `file://` page), the pages fall back to
`data/nba-snapshot.js` and show a "saved snapshot" banner. The page loads
that file only on the first failure, so football visitors never download
it. It holds the NBA state, both seasons' totals, the player list and this
season's last 3 fantasy weeks. Every week would grow to ~4MB by April, and
older weeks still load live. To refresh it, run `node scripts/refresh-nba.js`
(`--dry-run` to preview). A GitHub Action
(`.github/workflows/refresh-nba.yml`) runs it daily at 11:00 UTC, after
the late West Coast games, and commits the file when the data changed. It
can be run by hand from the Actions tab too.

**Seasons.** Sleeper names a season by the year it starts ("2025" is
2025-26). Until the current season has games (2026-27 tips off Oct 20,
2026), every page shows last season and says so. It switches over on its
own once games are played.

**Scoring** (a setting on each page, remembered in
`ff-valuediff:nba-settings-v1`). Fantasy points are computed from the box
score, not taken from Sleeper's own number:

| Preset | Points |
|---|---|
| Standard (the NBA's official fantasy scoring, Yahoo's default) | PTS 1, REB 1.2, AST 1.5, STL 3, BLK 3, TO −1 |
| ESPN (ESPN's default points league) | PTS 1, 3PM 1, FGM 2, FGA −1, FTM 1, FTA −1, REB 1, AST 2, STL 4, BLK 4, TO −2 |

Presets live in `SCORING` in `sleeper-nba.js`. Sleeper's own NBA default
isn't documented anywhere I could find, so there's no Sleeper preset.

**Rooms:**
- **Scoreboard** (`NbaScoreboard`): one fantasy week (Monday to Sunday), with
  every player's points for each game, games played, points per game and
  the week total. The data comes from Sleeper's per-game feed
  (`/stats/nba/<season>/<week>`). A game counts only if the player logged
  minutes, because sat-out games come through with empty stats. The older
  `/v1/stats/nba/regular/<season>/<week>` feed only returns each player's
  last game of the week, so it isn't used. A finished season has 25 weeks.
  A new week opens Monday before its first game, so until then the page
  opens on last week. **Sort** switches between the week's total and its
  average per game (the FPG and Total headers do the same). A **Top scorers** view (`NbaTopScorers`) ranks the
  season's top 50 by total fantasy points, sortable by FPG or real points
  per game (those two need the Big Board's minimum games). On phones the
  Pos, Games and FPG columns fold into a line under each name, so the
  Total stays on screen.
- **Waiver Desk** (`NbaWaivers`): **Today's pickups** first (`NbaPickups`), a
  Must Add / Speculative / Streamer / Deep League list re-picked every morning
  by `scripts/refresh-nba-waivers.js` (run by the Refresh NBA Action) into
  `data/nba-waivers.js`. `scripts/lib/nba-waivers.js` picks from each
  player's last five games (20+ minutes a night), Sleeper adds, injured
  teammates (30+ points per game) and games left this week, leaving out
  anyone drafted inside the top 130 (Sleeper's ADP) as likely rostered, and
  writes each note from those numbers (Standard scoring). Then Sleeper's live trending adds and drops,
  with each player's points per game and his team's games left this fantasy
  week and next (`nbaTeamGames`, green at 4+). A **Heating up** list shows
  players whose last two fantasy weeks with games (2+ games, 20+ points per
  game) beat their games before that by the most. Early in the season, while
  a player has fewer than 3 earlier games, it compares against last season
  instead, so the two numbers are never the same games. The **Your league**
  bar works as on football.
- **Training Room** (`NbaInjuries`): fantasy-relevant players (15+ points per
  game) with a current Sleeper designation. The order is Out and IR, then
  suspended, doubtful, questionable, game-time decision (GTD) and day-to-day
  (DTD).
- **Boardroom** (`NbaLeagues`, `#/nba/leagues`): your connected Sleeper
  basketball league (the Waiver Desk's "Your league"), or any league at
  `#/nba/leagues/<id>` (**Make this my league** saves it). Players are valued
  in the league's own scoring (`nbaLeagueScoring`: its `scoring_settings` as
  weights on the box-score stats the app keeps, so double-double and
  triple-double bonuses count; other bonuses aren't modeled) with the Trade
  Desk's rest-of-season values. It shows:
  - **this week's matchup** (`nbaMatchupPairs`): Sleeper's points so far for
    each side, plus each starter's points per game × availability × his team's
    games left this week, and the win odds from the football matchup's model
    (`winOdds`, with `STANDINGS_SPREAD` of the remaining points as the
    spread). Each starter shows his points this week and games left;
  - **around the league**: every other matchup's score, projection and favorite;
  - **standings**: record and points for, from Sleeper;
  - **power rankings**: each team's best lineup (as many players as the league
    starts) by rest-of-season value, or by the Trading Floor's dynasty or
    redraft values (a switch, remembered in `ff-valuediff:nba-power-values`;
    players only, picks aren't counted). Open a team for its whole roster.
  The week is the league's (`settings.leg`) and games left come from the
  NBA schedule for the current fantasy week. Opened by league ID with no
  Sleeper user, a **Your team** menu picks your team. It re-checks with the
  page's refresh tick, so live scores move.
- **Big Board** (`NbaRankings`): every player ranked by fantasy points per
  game, with games played, total and per-game PTS / REB / AST / STL / BLK /
  3PM / TO. A player needs 20 games for a finished season, or a third of the
  games played so far mid-season. During the season, **G left** and **Next**
  show the team's games still to play this fantasy week and next week,
  from Sleeper's schedule (`fetchSchedule`, cached 6 hours and saved in the
  snapshot).
- **Trade Desk** (`NbaTrade`): the football Trade Desk's formula
  (`evaluateTrade`) with 13-man rosters and basketball's own constants
  (`NBA_TRADE_FORMULA`, fit to its trades; see "Trade Calculator").
  Rest-of-season points use redraft's. Values are **projected rest-of-season fantasy points**
  (`nbaTradeRows`):
  - points per game × team games left × availability
  - points per game blends this season with last season's average, which
    counts as (15 − games played) games and fades out after 15 games
  - availability is games played ÷ team games, kept between 50% and 100%
  - rookies have no value until they've played

  A **Values** switch swaps in the Trading Floor's dynasty or redraft market
  values instead (dynasty adds rookie picks).
- **Trading Floor** (`NbaMarket`, `#/nba/market`): see "Trade Market" below.
- **Trade Ledger** (`NbaTradeDatabase`, `#/nba/trades`): the football Trade
  Database's page (`TradeDbBrowser`) for the trades behind the Trading Floor,
  in its dynasty or redraft format (shared with the Trading Floor's switch),
  last 30 days, each asset at today's Trade Market value. Picks show as
  their draft year and round (the NBA draft is in June, so from July the
  next one is a year on); Sleeper basketball picks carry no slot. Trades
  open on the Trade Desk at that market's values, and profiles and the
  Trade Desk show recent trades as on football (see "Trade Database").

### Trade Market (Trading Floor)

No outside site publishes basketball trade values, so the market is built from
real trades, like KeepTradeCut's tradesourced values:

- **Crawl.** `scripts/refresh-nba-market.js`, run by the Refresh NBA market
  Action daily at 11:30 UTC, walks public Sleeper basketball leagues (league →
  its managers → their other leagues, starting from the site owner's account)
  and reads each league's completed trades. It spends at most 3,500 requests a
  run at about five a second. Its state lives in `cache/` (committed, not
  deployed): `nba-market-crawl.json` (leagues found and how far each has been
  read, plus users still to look up) and `nba-trades.json` (a year of trades).
  `--backfill` also reads every league's previous season and rebuilds the weekly
  history from those trades.
- **Fit** (`scripts/lib/nba-market.js`). Each trade compares two sides. A side
  is worth `(Σ v^1.4)^(1/1.4)`, so one star beats several role players with
  the same total. The fit finds the values that make the trades look fairest:
  a Huber loss (one strange trade can only pull so hard), recency weights
  (half-life 45 days dynasty, 21 redraft), and a pull toward each asset's
  **model value** so rarely traded players stay near it. Trades with an empty
  side or more than six assets, three-team trades, trades over 4× lopsided on
  the model, and anything past 12 trades per league per 30 days are left out.
- **Model value.** Points above replacement (Standard scoring, this season
  blended with last; rookies blended toward 22 FPG) × availability. Redraft is
  × games left. Dynasty sums four seasons with an age curve (+6%/yr through 24,
  flat to 29, −5%/yr to 32, −10% after), each later season × 0.8. Picks are
  keyed by drafts away and round (`pick-1-1` is next year's 1st) and start at a
  set player rank. These are the site's own estimates.
- **Formats.** Dynasty uses dynasty leagues plus keeper leagues at half weight;
  redraft uses redraft leagues. A format with under 300 usable trades shows
  model values with a "still collecting" note.
- **Output.** `data/nba-market.js` (values 0-9,999 with the top asset at 9,999,
  model value, effective trade count, tier, 7- and 30-day change),
  `data/nba-market-history.js` (weekly, for profiles) and
  `data/nba-trades.js`, every trade the fit used, for the Trade Ledger
  (`tradeDatabase`; `--no-crawl` refits from the trades already collected
  without reading any leagues). The page shows rankings
  with tiers, filters and sorts, risers and fallers, the trade count (*thin*
  under 5), market vs model, and the latest Trade Ledger trades at today's
  values (`LatestTrades`, shared with football). Player profiles get a market box (`NbaMarketProfile`)
  with the player's recent trades under it. The table (`MarketTable`, with
  the 12-week sparkline column from `data/nba-market-history.js`) and
  movers are shared with the football Trading Floor, and each trade count
  links to that asset's trades on the Trade Ledger.

### Expected back (Training Room)

The Injury Report's **Expected back** column comes from ESPN's public injury feed (`NBA_INJURIES_URL`, fetched in the
browser, matched to Sleeper by name with accents and suffixes removed), since Sleeper has no dates. ESPN's `returnDate`
is an estimate and often a placeholder, so `nbaReturnEstimate` lets the report overrule it: ESPN's out-for-season flag
shows "Out for season", "no timetable" wording shows "No timetable", and a timeline stated in the short comment that runs
well past the date replaces it. Otherwise the date shows with a countdown and any stated timeline beneath. If ESPN can't
be reached, or a player isn't in its feed, the column shows a dash. The feed is unofficial, so it could change.

## Player profiles

Every player has a profile page, football at `#/player/<Sleeper id>` and
basketball at `#/nba/player/<Sleeper id>`. Nothing is written per player: the
page pulls that player's own feeds from Sleeper when it opens (CORS-open, kept
in memory for 10 minutes):

- `api.sleeper.com/stats/nfl/player/<id>?season=<year>&grouping=week` (and
  `grouping=season`, for this season's and last season's totals and position
  ranks), plus `api.sleeper.com/projections/nfl/player/<id>?...&grouping=week`
  for weekly projections.
- `api.sleeper.com/stats/nba/player/<id>?season=<year>&grouping=week`, every
  game of the season.

Football profiles also graph **dynasty value over time**, one line per site
(1M / 3M / 6M / All, hover for any day's values):

- FantasyCalc, live and daily since Jan 1, in your league size, scoring and
  QB format: `api.fantasycalc.com/trades/implied/<FantasyCalc id>?isDynasty=true&numQbs=..&numTeams=..&ppr=..`
  (CORS-open; the id is FantasyCalc's own, kept on each value row as `fcId`).
- KeepTradeCut, DynastyProcess and Dynasty Superflex, one point a week for
  up to a year, from `data/market-history.js`. The daily **Refresh market
  values** Action adds each day's values from Dynasty Daddy; it was started
  with `node scripts/refresh-market-values.js --backfill`, which pulls each
  player's last ~180 days from `dynasty-daddy.com/api/v1/player/<name_id>?isAllTime=false`
  (one request per player, so it's only for starting over). The file is
  loaded only when a profile opens.

The graph is always dynasty value (no redraft history is kept) without TE
premium.

Football profiles show bio and injury status, dynasty (or redraft) value,
rank, 30-day trend and Draft Board slot in your league settings, fantasy
points by week against Sleeper's projection in your scoring, a game log, the
next three games, last season and players of similar value. Basketball
profiles show trade value, FPG, availability, the last 20 games, the full game
log, season averages and similar players. Headshots come from
`sleepercdn.com`. There's no separate profiles tab: player names in every
tab link to their profile, and the profile's back link returns to the tab you
came from. Football tabs that use this app's short ids (Weekly Scores, Waiver
Wire, Injuries) are matched to Sleeper ids by name and position, the same way
the live scores are. Rookie picks have no profile; 2027 prospects have their own (see "2027 Class").

## The shared player pool

The three season tabs read from one list, `samplePlayers` in `index.html` (the dynasty tabs use FantasyCalc's own player list instead):
id/name/team/position for the top 200 overall players, plus 8 IR players
added on 2026-09-28 (Conner, Benson, Njoku, Stowers, Tonges, Kirk, Pearsall,
Kalinic) so every Injured Reserve entry also appears in Weekly Scores. To
change what's shown, edit that array directly rather than anything in the
browser (every table in the app is read-only).

**Weekly Scores ranks everyone, not just that list.** Any QB/RB/WR/TE who
has scored fantasy points this season but isn't in `samplePlayers`
(waiver-wire breakouts, backup QBs who started, etc.) is added
automatically from Sleeper's stats, as `sl-<Sleeper id>` (`mergeExtras` in
`scripts/lib/sleeper-scores.js`; saved copy in `data/nfl-scores.js`). Players
who've only ever logged zeros (blockers, kneel-down QBs) are left out. These
added players never show OUT: they're blank in weeks they didn't play. As of
2026-10-05 that's 218 extra players. Each week's top 24 QBs/TEs and top 50
RBs/WRs match Sleeper's own numbers exactly.

The entries used to carry an `adp` field from this app's original
ADP-comparison tool (see "History" below). Nothing read it, so it was
removed on 2026-10-26.

## Tests

`node --test "tests/*.test.js"` (Node 21+, for the glob; with esbuild installed:
`npm install --no-save --no-package-lock esbuild@0.24.0`). `tests/load-app.js`
compiles `index.html`'s app script and runs it in a Node sandbox with a stub
browser and a React that never renders, so the tests call the page's own
functions rather than copies: the trade formula, IR return weeks, league
settings, win odds, search, routes, live waiver picks, the IR merge, the
basketball league math and roster alerts. `tests/libs.test.js` covers
`scripts/lib` (score matching, extras, snapshot files). The deploy runs them
before building, and a failure stops the deploy, so the live site keeps its
last good version.

## History

The app also had a **Props** tab (sportsbook lines turned into implied
fantasy points, compared with Sleeper and ESPN projections, fed by
`scripts/refresh-props.js`). It was removed on 2026-09-28 along with its
script; both are in git history if it's ever wanted back.

### The original ADP Comparison tool

This app started as a pure ADP-comparison tool — a table and scatter chart
comparing each player's Average Draft Position across Yahoo, ESPN, Sleeper,
and FantasyPros' consensus, refreshed live from BeatADP via
`scripts/refresh-adp.js` (or the extension's background worker). That tool
has since been **removed** from `index.html` in favor of the three
results/target-driven tabs described above.

Its refresh script (`scripts/refresh-adp.js`, `scripts/lib/parse-beatadp.js`)
and the Chrome extension version of the tool (`extension/`) stayed behind,
unused, until they were deleted on 2026-10-22. All three are in git history
if ADP comparison is ever brought back.
