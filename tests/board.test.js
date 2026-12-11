'use strict';
/* Hoosier Sports Board test suite. Run: node tests/board.test.js */
const fs = require('fs');
const vm = require('vm');
const path = require('path');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'app/src/main/assets/index.html'), 'utf8');
const java = fs.readFileSync(path.join(root,
  'app/src/main/java/com/hoosiersports/tv/MainActivity.java'), 'utf8');
const manifest = fs.readFileSync(path.join(root, 'app/src/main/AndroidManifest.xml'), 'utf8');
const gradle = fs.readFileSync(path.join(root, 'app/build.gradle'), 'utf8');
const workflow = fs.readFileSync(path.join(root, '.github/workflows/build.yml'), 'utf8');

let passed = 0, failed = 0;
function check(name, cond) {
  if (cond) { passed++; console.log('  ok - ' + name); }
  else { failed++; console.log('  FAIL - ' + name); }
}

console.log('Static / packaging checks');
const blocks = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
check('script blocks found (' + blocks.length + ')', blocks.length >= 5);
blocks.forEach((b, i) => {
  let ok = true;
  try { new vm.Script(b); } catch (e) { ok = false; console.log('    block ' + i + ': ' + e.message); }
  check('script block ' + i + ' syntax', ok);
});
check('no external scripts', !/<script[^>]+src=/.test(html));
check('utf-8 charset first in head', html.indexOf('<head><meta charset="utf-8">') !== -1 &&
  html.indexOf('charset="utf-8"') < html.indexOf('<style>'));
check('no garbled mojibake sequences', !/â€|Â°|Ã©|�/.test(html));
check('version 1.0.1 in page', html.includes("VERSION='1.0.1'"));
check('package com.hoosiersports.tv', gradle.includes("namespace 'com.hoosiersports.tv'") &&
  gradle.includes("applicationId 'com.hoosiersports.tv'") &&
  gradle.includes('versionCode 2') && gradle.includes("versionName '1.0.1'"));
check('AGP 8.7.3 / compileSdk 35', gradle.includes("version '8.7.3'") && gradle.includes('compileSdk 35'));
check('manifest label + leanback', manifest.includes('Hoosier Sports Board') &&
  manifest.includes('LEANBACK_LAUNCHER') && manifest.includes('INTERNET'));
check('workflow artifact HOOSIER-SPORTS-APK', workflow.includes('name: HOOSIER-SPORTS-APK') &&
  workflow.includes('ubuntu-24.04') && workflow.includes("java-version: '17'") &&
  workflow.includes("gradle-version: '8.9'"));
check('native allowlist exact hosts',
  ['"site.api.espn.com".equals(h)', '"api.jolpi.ca".equals(h)',
   '"statsapi.mlb.com".equals(h)', '"www.youtube.com".equals(h)']
    .every(s => java.includes(s)));
check('youtube bridge restricted to RSS path', java.includes('"/feeds/videos.xml".equals(u.getPath())'));
check('async bridge both sides', java.includes('dataAsync') && html.includes('SportsData.dataAsync') &&
  java.includes('__hsbCallback') && html.includes('__hsbCallback'));
check('WebView UTF-8 + media autoplay + fullscreen handling',
  java.includes('setDefaultTextEncodingName("UTF-8")') &&
  java.includes('setMediaPlaybackRequiresUserGesture(false)') &&
  java.includes('onShowCustomView'));
check('diagnostics + test banner present', html.includes('id="diagnostics"') &&
  html.includes('id="testbanner"') && html.includes('Test touchdown banner'));
check('verified ESPN team ids hardcoded',
  html.includes("league:'nfl', id:'11'") && html.includes("league:'nba', id:'11'") &&
  html.includes("league:'wnba',id:'5'") && html.includes("id:'2509'") &&
  html.includes("id:'84'") && html.includes("id:'87'") &&
  html.includes("id:'2086'") && html.includes("id:'2050'"));
check('verified YouTube channel ids hardcoded',
  ['UCyYn26HPC4HIedifGnNbjBw', 'UCUQDCnAwU-35cOo8WCzg6zA', 'UCKyz9ZrU_nqFauFWYhdPNIQ',
   'UCbiz0Eoh8JH4YbYsFqi4bEA', 'UCB_qr75-ydFVKSF9Dmo6izg']
    .every(id => html.includes(id)));
check('youtube-nocookie embed', html.includes("YT_ORIGIN='https://www.youtube-nocookie.com'") && html.includes("'/embed/'"));
check('page loaded with https base URL, not file:// (Error 153 fix)',
  java.includes('loadDataWithBaseURL("https://www.youtube-nocookie.com/"') &&
  !java.includes('loadUrl("file:///android_asset'));
check('WebView hardened settings',
  java.includes('MIXED_CONTENT_NEVER_ALLOW') &&
  java.includes('setAllowFileAccess(false)') &&
  java.includes('setDomStorageEnabled(true)'));
check('hardware acceleration on', manifest.includes('android:hardwareAccelerated="true"'));
check('openVideo bridge validates id + youtube intents only',
  java.includes('public boolean openVideo(String videoId)') &&
  java.includes('[A-Za-z0-9_-]{6,20}') &&
  java.includes('vnd.youtube:') &&
  java.includes('https://www.youtube.com/watch?v='));
check('thumbnail fallback UI present',
  html.includes('thumbwrap') && html.includes('Press OK to watch on YouTube') &&
  html.includes('videoFallbackLatched'));
check('indiana column compact + one-line Fuel',
  html.includes('teamRow(t,now,true)') &&
  html.includes('ECHL · Fishers Event Center') &&
  !html.includes('Season Oct–Apr'));
check('constructors nowrap entries', html.includes('<span class="nw">'));
check('no north-woods styling', !/cabin|nunito|\bpine\b|\bfog\b/i.test(html));

console.log('Layout lane rules');
check('body 100vh flex column, overflow hidden',
  html.includes('body{display:flex;flex-direction:column;height:100vh;max-height:100vh;overflow:hidden'));
check('header fixed lane', /header\{flex:none;height:6vh/.test(html));
check('hero lane fixed height', /#herorow\{flex:none;height:33\.5vh/.test(html));
check('columns flex with min-height 0 + minmax grid',
  html.includes('#columns{flex:1 1 auto;min-height:0;display:grid;grid-template-columns:repeat(4,minmax(0,1fr))'));
check('ticker fixed lane, clipped track',
  html.includes('#tickerlane{flex:none;height:5.6vh') &&
  html.includes('#tickertrack{flex:1 1 auto;min-width:0;overflow:hidden'));
check('footer fixed lane', html.includes('footer{flex:none;height:4.6vh'));
check('alert banner bounded to hero lane area',
  html.includes('#alert{position:fixed;left:1.3vw;right:1.3vw;top:9.5vh;height:33.5vh'));
check('video panel fixed width, title clamped',
  html.includes('#videopanel{flex:none;width:29.5vw') && html.includes('-webkit-line-clamp:2'));
check('DOM order header/hero/columns/ticker/footer',
  html.indexOf('<header>') < html.indexOf('id="herorow"') &&
  html.indexOf('id="herorow"') < html.indexOf('id="columns"') &&
  html.indexOf('id="columns"') < html.indexOf('id="tickerlane"') &&
  html.indexOf('id="tickerlane"') < html.indexOf('<footer>'));
check('focus visible for remote', html.includes('button:focus,#videopanel:focus{outline:3px solid #ffd23f'));

/* ---- run pure logic blocks in a sandbox ---- */
const sandbox = { console, location: { search: '?qa=sample' }, setTimeout, clearTimeout,
  setInterval: () => 0, Promise, Date, JSON, Math, RegExp, String, Number, Object, Array };
sandbox.window = sandbox;
sandbox.document = { readyState: 'loading', addEventListener: () => {},
  getElementById: () => null, querySelector: () => null };
vm.createContext(sandbox);
/* logic blocks are 0 and 1 (config + f1/alerts/rss/ticker/cache) */
vm.runInContext(blocks[0], sandbox);
vm.runInContext(blocks[1], sandbox);
const S = sandbox;
const H = 3600000, D = 86400000;
const now = Date.parse('2026-12-11T19:30:00Z');

function ev(id, league, dateMs, stateName, period, clock, away, home) {
  return S.normalizeEvent({
    id, date: new Date(dateMs).toISOString(),
    competitions: [{
      status: { period, displayClock: clock,
        type: { state: stateName, completed: stateName === 'post', shortDetail: '' } },
      venue: { fullName: 'Test Arena' }, broadcasts: [{ names: ['CBS'] }],
      competitors: [
        { homeAway: 'home', score: home[3], team: { id: home[0], abbreviation: home[1], displayName: home[2], shortDisplayName: home[2] } },
        { homeAway: 'away', score: away[3], team: { id: away[0], abbreviation: away[1], displayName: away[2], shortDisplayName: away[2] } }
      ]
    }]
  }, league);
}

console.log('Hero selection');
const coltsLive = ev('1', 'nfl', now - H, 'in', 3, '5:00', ['11', 'IND', 'Colts', 17], ['21', 'PHI', 'Eagles', 14]);
const purdueLive = ev('2', 'mbb', now - H, 'in', 2, '4:12', ['269', 'MARQ', 'Marquette', 61], ['2509', 'PUR', 'Purdue', 68]);
const pacersNext = ev('3', 'nba', now + 5 * H, 'pre', 0, '', ['18', 'NY', 'Knicks', null], ['11', 'IND', 'Pacers', null]);
const rivalryLive = ev('4', 'mbb', now - H, 'in', 1, '9:00', ['84', 'IU', 'Indiana', 20], ['2509', 'PUR', 'Purdue', 22]);
check('live beats upcoming', S.pickHero([pacersNext, purdueLive], now).id === '2');
check('colts weight beats purdue live', S.pickHero([purdueLive, coltsLive], now).id === '1');
check('rivalry boost beats colts', S.pickHero([coltsLive, rivalryLive], now).id === '4');
check('next upcoming when nothing live', S.pickHero([pacersNext], now).id === '3');
const oldFinal = ev('5', 'nba', now - 2 * D, 'post', 4, '0.0', ['11', 'IND', 'Pacers', 110], ['2', 'BOS', 'Celtics', 104]);
check('recent final as fallback', S.pickHero([oldFinal], now).id === '5');
check('untracked games ignored',
  S.pickHero([ev('6', 'nba', now - H, 'in', 2, '1:00', ['2', 'BOS', 'Celtics', 50], ['18', 'NY', 'Knicks', 48])], now) === null);
check('isRivalry purdue-iu', S.isRivalry(rivalryLive) === true && S.isRivalry(purdueLive) === false);

console.log('Period labels / lines / countdown');
check('nfl Q3', S.periodLabel(coltsLive) === '3RD QTR');
check('mbb 2nd half', S.periodLabel(purdueLive) === '2ND HALF');
check('final label', S.periodLabel(oldFinal) === 'FINAL');
check('countdown days', S.countdownText(now + 5 * D, now) === 'in 5 days');
check('countdown hours', S.countdownText(now + 3 * H + 20 * 60000, now) === 'in 3h 20m');
check('gameLine live', S.gameLine(purdueLive, S.teamByKey('purdue-bb')).includes('Purdue 68'));
check('gameLine final W', S.gameLine(oldFinal, S.teamByKey('pacers')).includes('W 110–104'));

console.log('Indy 500 date');
/* Memorial Day 2027 = Mon May 31, 2027, so the 500 is Sun May 30, 2027 */
check('2027 race May 30', S.indy500Date(2027).toISOString().slice(0, 10) === '2027-05-30');
/* Memorial Day 2026 = Mon May 25, 2026 -> Sun May 24, 2026 */
check('2026 race May 24', S.indy500Date(2026).toISOString().slice(0, 10) === '2026-05-24');
check('next from Dec 2026 is 2027 race',
  S.nextIndy500(now).toISOString().slice(0, 10) === '2027-05-30');
check('race day is a Sunday', S.indy500Date(2028).getUTCDay() === 0);

console.log('F1 state');
const races2026 = [
  { raceName: 'Qatar Grand Prix', round: '22', season: '2026', date: '2026-11-29', time: '16:00:00Z',
    Circuit: { circuitName: 'Lusail', Location: { locality: 'Lusail', country: 'Qatar' } },
    FirstPractice: { date: '2026-11-27', time: '13:30:00Z' }, Qualifying: { date: '2026-11-28', time: '18:00:00Z' } },
  { raceName: 'Abu Dhabi Grand Prix', round: '23', season: '2026', date: '2026-12-06', time: '13:00:00Z',
    Circuit: { circuitName: 'Yas Marina', Location: { locality: 'Abu Dhabi', country: 'UAE' } },
    FirstPractice: { date: '2026-12-04', time: '09:30:00Z' }, Qualifying: { date: '2026-12-05', time: '14:00:00Z' } }
];
check('offseason after finale', S.f1State(races2026, now).mode === 'offseason');
check('offseason season kept', S.f1State(races2026, now).season === '2026');
const raceWeekNow = Date.parse('2026-12-04T12:00:00Z');
check('race-week mode', S.f1State(races2026, raceWeekNow).mode === 'race-week');
check('next session qualifying', S.f1State(races2026, raceWeekNow).nextSession.label === 'Qualifying');
check('upcoming mode far out', S.f1State(races2026, Date.parse('2026-11-01T00:00:00Z')).mode === 'upcoming');
check('empty calendar offseason', S.f1State([], now).mode === 'offseason');
const drv = S.f1StandingsTop(
  [{ position: '1', points: '437', wins: '9', Driver: { givenName: 'Max', familyName: 'Verstappen' },
     Constructors: [{ name: 'Red Bull' }] }], 'driver', 5);
check('driver standings parse', drv[0].name === 'Max Verstappen' && drv[0].points === '437');

console.log('Football alerts');
const tdPlay = { id: 'p1', text: 'Jonathan Taylor 30 Yd Rush (Spencer Shrader Kick)',
  type: { text: 'Rushing Touchdown' }, scoringType: { name: 'touchdown' },
  team: { id: '11' }, homeScore: 14, awayScore: 24, period: { number: 4 },
  clock: { displayValue: '2:41' } };
const oppTd = Object.assign({}, tdPlay, { id: 'p2', team: { id: '21' }, text: 'Eagles TD' });
const fgPlay = Object.assign({}, tdPlay, { id: 'p3', text: 'Spencer Shrader 49 Yd Field Goal',
  type: { text: 'Field Goal Good' }, scoringType: { name: 'field-goal' } });
const pickSix = Object.assign({}, tdPlay, { id: 'p4', text: 'Kenny Moore 40 Yd Interception Return',
  type: { text: 'Interception Return Touchdown' } });
const safety = Object.assign({}, tdPlay, { id: 'p5', text: 'Safety', type: { text: 'Safety' },
  scoringType: { name: 'safety' } });
let alerts = S.footballAlerts([tdPlay, oppTd, fgPlay, pickSix, safety], coltsLive, {});
check('tracked TD/FG/pick-six/safety alert, opponent quiet',
  alerts.length === 4 && alerts[0].big === 'TOUCHDOWN!' && alerts[1].big === 'FIELD GOAL' &&
  alerts[2].big === 'PICK-SIX!' && alerts[3].big === 'SAFETY!');
check('alert carries scorer text', alerts[0].play.includes('Jonathan Taylor'));
check('dedupe by seen ids', S.footballAlerts([tdPlay], coltsLive, { p1: 1 }).length === 0);
check('alert score line', S.alertScoreLine(alerts[0]).includes('IND 24') &&
  S.alertScoreLine(alerts[0]).includes('Q4 2:41'));

console.log('Basketball alerts');
function bbPlay(id, teamId, pts, home, away, period, clock) {
  return { id, scoringPlay: true, scoreValue: pts, team: { id: teamId },
    homeScore: home, awayScore: away, period: { number: period },
    clock: { displayValue: clock }, text: 'play ' + id };
}
/* Purdue (home, 2509) 10-0 run */
const runPlays = [bbPlay('r1', '2509', 3, 60, 55, 2, '8:00'), bbPlay('r2', '2509', 3, 63, 55, 2, '7:30'),
  bbPlay('r3', '2509', 2, 65, 55, 2, '7:00'), bbPlay('r4', '2509', 2, 67, 55, 2, '6:30')];
alerts = S.basketballAlerts(runPlays, purdueLive, {});
check('10-0 run alerts once', alerts.length === 1 && alerts[0].big === '10–0 RUN!');
/* opponent run: no celebration */
const oppRun = runPlays.map(p => Object.assign({}, p, { id: p.id + 'x', team: { id: '269' } }));
check('opponent run quiet', S.basketballAlerts(oppRun, purdueLive, {}).length === 0);
/* buzzer beater: Purdue takes lead at 0.8s of 2nd half */
const buzz = [bbPlay('b1', '269', 2, 68, 69, 2, '0:12'), bbPlay('b2', '2509', 3, 71, 69, 2, '0.8')];
alerts = S.basketballAlerts(buzz, purdueLive, {});
check('buzzer beater alerts', alerts.some(a => a.big === 'BUZZER BEATER!'));
/* late lead change at 0:45 */
const late = [bbPlay('l1', '269', 2, 68, 69, 2, '1:30'), bbPlay('l2', '2509', 2, 70, 69, 2, '0:45')];
alerts = S.basketballAlerts(late, purdueLive, {});
check('late lead change alerts', alerts.some(a => a.big === 'LEAD CHANGE!'));
/* ordinary basket mid-game: nothing */
check('ordinary basket quiet',
  S.basketballAlerts([bbPlay('m1', '2509', 2, 40, 38, 1, '10:00')], purdueLive, {}).length === 0);

console.log('YouTube RSS + merge');
const rss = '<feed><entry><yt:videoId>abc123</yt:videoId><title>Colts &amp; Eagles Highlights</title>' +
  '<published>2026-12-10T12:00:00Z</published><media:thumbnail url="https://i.ytimg.com/vi/abc123/hqdefault.jpg"/></entry>' +
  '<entry><yt:videoId>def456</yt:videoId><title>Pacers Postgame</title>' +
  '<published>2026-12-11T12:00:00Z</published></entry></feed>';
const vids = S.parseYouTubeRSS(rss, 'Colts');
check('rss parses 2 videos', vids.length === 2 && vids[0].videoId === 'abc123');
check('rss decodes entities', vids[0].title === 'Colts & Eagles Highlights');
check('rss thumbnail fallback', vids[1].thumb.includes('def456'));
const merged = S.mergeVideos([vids, vids], 12);
check('merge dedupes + newest first', merged.length === 2 && merged[0].videoId === 'def456');
check('empty rss safe', S.parseYouTubeRSS('', 'X').length === 0);

console.log('Ticker + cache');
const items = S.tickerItems([coltsLive, purdueLive, pacersNext], now,
  S.f1State(races2026, now), S.nextIndy500(now));
check('ticker has tracked teams only + F1 + Indy 500',
  items.some(i => i.includes('COLTS')) && items.some(i => i.includes('PURDUE')) &&
  items.some(i => i.includes('F1 2026 SEASON COMPLETE')) &&
  items.some(i => i.includes('INDY 500')));
const mem = { data: {}, getItem(k) { return this.data[k] || null; },
  setItem(k, v) { this.data[k] = v; } };
check('cache round trip', S.cacheSave(mem, 'teams', { a: 1 }, 123) &&
  S.cacheLoad(mem, 'teams').data.a === 1 && S.cacheLoad(mem, 'teams').ts === 123);
check('cache miss null', S.cacheLoad(mem, 'nope') === null);
mem.data['hsb.cache.v1.bad'] = '{broken';
check('cache corrupt null', S.cacheLoad(mem, 'bad') === null);
check('cache oversize rejected', S.cacheSave(mem, 'big', 'x'.repeat(500000), 1) === false);

console.log('ESPN schedule score objects (NaN bug)');
check('parseScore string', S.parseScore('110') === 110);
check('parseScore schedule object', S.parseScore({ value: 123.0, displayValue: '123' }) === 123);
check('parseScore displayValue only', S.parseScore({ displayValue: '98' }) === 98);
check('parseScore null/empty/garbage', S.parseScore(null) === null &&
  S.parseScore('') === null && S.parseScore('abc') === null &&
  S.parseScore({}) === null);
/* realistic team-schedule payload: completed game, object scores */
const schedFinal = S.normalizeEvent({
  id: '401', date: '2026-10-22T00:00:00Z',
  competitions: [{
    status: { period: 4, displayClock: '0.0',
      type: { state: 'post', completed: true, shortDetail: 'Final' } },
    venue: { fullName: 'Gainbridge Fieldhouse' }, broadcasts: [{ names: ['ESPN'] }],
    competitors: [
      { homeAway: 'home', score: { value: 123.0, displayValue: '123' },
        team: { id: '11', abbreviation: 'IND', displayName: 'Indiana Pacers', shortDisplayName: 'Pacers' } },
      { homeAway: 'away', score: { value: 120.0, displayValue: '120' },
        team: { id: '3', abbreviation: 'NO', displayName: 'New Orleans Pelicans', shortDisplayName: 'Pelicans' } }
    ]
  }]
}, 'nba');
check('schedule final scores parsed', schedFinal.home.score === 123 && schedFinal.away.score === 120);
check('schedule final line W, no NaN',
  S.gameLine(schedFinal, S.teamByKey('pacers')) === 'Pacers W 123–120 vs Pelicans');
const noScoreFinal = S.normalizeEvent({
  id: '402', date: '2026-10-20T00:00:00Z',
  competitions: [{
    status: { period: 4, displayClock: '0.0',
      type: { state: 'post', completed: true, shortDetail: 'Final' } },
    competitors: [
      { homeAway: 'home', team: { id: '11', abbreviation: 'IND', displayName: 'Indiana Pacers', shortDisplayName: 'Pacers' } },
      { homeAway: 'away', score: { value: null }, team: { id: '3', abbreviation: 'NO', displayName: 'New Orleans Pelicans', shortDisplayName: 'Pelicans' } }
    ]
  }]
}, 'nba');
check('missing scores -> null, hasScores false',
  noScoreFinal.home.score === null && S.hasScores(noScoreFinal) === false);
check('missing-score final line has no NaN/T',
  !/NaN| T /.test(S.gameLine(noScoreFinal, S.teamByKey('pacers'))) &&
  S.gameLine(noScoreFinal, S.teamByKey('pacers')).includes('Final'));
check('ticker never contains NaN',
  !S.tickerItems([schedFinal, noScoreFinal], now, null, null).join(' ').includes('NaN'));

console.log('YouTube embed + fallback logic');
const embed = S.youtubeEmbedUrl('abc123XYZ_-', { muted: true, controls: false });
check('embed host + id', embed.startsWith('https://www.youtube-nocookie.com/embed/abc123XYZ_-?'));
check('embed origin + widget_referrer + enablejsapi',
  embed.includes('origin=' + encodeURIComponent('https://www.youtube-nocookie.com')) &&
  embed.includes('widget_referrer=') && embed.includes('enablejsapi=1'));
check('embed muted autoplay no controls',
  embed.includes('autoplay=1') && embed.includes('mute=1') && embed.includes('controls=0'));
const embedSound = S.youtubeEmbedUrl('abc123XYZ_-', { muted: false });
check('fullscreen embed unmuted with controls',
  !embedSound.includes('mute=1') && !embedSound.includes('controls=0'));
check('watch url', S.youtubeWatchUrl('abc123') === 'https://www.youtube.com/watch?v=abc123');
check('validVideoId', S.validVideoId('xEoyvXn9D2Q') && !S.validVideoId('a/b') &&
  !S.validVideoId('') && !S.validVideoId(null) && !S.validVideoId('x'.repeat(30)));
check('fallback due only when not ready after timeout',
  S.videoFallbackDue(1000, 1000 + 8999, false) === false &&
  S.videoFallbackDue(1000, 1000 + 9000, false) === true &&
  S.videoFallbackDue(1000, 1000 + 60000, true) === false);

console.log('F1 short names');
check('Antonelli shortened', S.shortDriverName('Andrea Kimi Antonelli') === 'Kimi Antonelli');
check('two-word driver kept', S.shortDriverName('Oscar Piastri') === 'Oscar Piastri');
check('Red Bull shortened', S.shortConstructorName('Red Bull Racing') === 'Red Bull');
check('Haas/Alpine shortened', S.shortConstructorName('Haas F1 Team') === 'Haas' &&
  S.shortConstructorName('Alpine F1 Team') === 'Alpine');
check('McLaren/Mercedes kept', S.shortConstructorName('McLaren') === 'McLaren' &&
  S.shortConstructorName('Mercedes') === 'Mercedes');

console.log('\n' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
