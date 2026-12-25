// Generates one static HTML page per game (plus the home page) into site/.
// Each page carries its own title, description, link-preview tags and a
// static "How to play" section, so it can be found on Google and shared.
// Run with Node 22.18+ (TypeScript types are stripped natively).
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { GAMES, LISTED, SKILLS, skillHeading, type GameMeta } from '../src/games/registry.ts'
import { TAGLINES } from '../src/games/taglines.ts'
import { VERSION, VERSIONS } from '../src/versions.ts'
import { HOW_TO } from '../src/games/howto.ts'
import { SITE } from '../src/site.ts'

const root = resolve(import.meta.dirname, '..')
// The site's public address: SITE_URL if set, else Vercel's production domain (set during
// Vercel builds), else the placeholder in src/site.ts.
const BASE_URL =
  process.env.SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : SITE.url)
const site = resolve(root, 'site')

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

function page(opts: {
  title: string
  description: string
  path: string
  image: string
  entry: string
  bodyAttrs?: string
  body: string
}) {
  const url = BASE_URL + opts.path
  // A content hash on the image link, so chat apps that cache previews by URL pick up a new image.
  const file = resolve(root, 'public' + opts.image)
  const image = BASE_URL + opts.image + (existsSync(file) ? `?v=${createHash('sha256').update(readFileSync(file)).digest('hex').slice(0, 8)}` : '')
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <title>${esc(opts.title)}</title>
    <meta name="description" content="${esc(opts.description)}" />
    <link rel="canonical" href="${url}" />
    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
    <link rel="manifest" href="/manifest.webmanifest" />
    <link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />
    <!-- Page-to-page transitions must be opted into before the page renders, so this can't wait for the stylesheet. -->
    <style>@view-transition{navigation:auto}@media (prefers-reduced-motion:reduce){@view-transition{navigation:none}}</style>
    <!-- The HTML's own text waits for the app (src/shell/mount.ts), so the app can't push it down. -->
    <style>html:not(.ready) body > :not(#root):not(script){display:none}</style>
    <noscript><style>body > *{display:block!important}</style></noscript>
    <script>try{var t=JSON.parse(localStorage.getItem('qg:theme'));if(t==='light'||t==='dark')document.documentElement.dataset.theme=t}catch(e){}</script>
    <meta name="theme-color" content="#f4f4f2" media="(prefers-color-scheme: light)" />
    <meta name="theme-color" content="#0b0b0b" media="(prefers-color-scheme: dark)" />
    <!-- The database: opening the connection early saves a round trip on the first call (boards, settings). -->
    <link rel="preconnect" href="${SITE.api.url}" crossorigin />
    <!-- Fonts from this site (OFL; see /fonts/), Latin letters and only the weights used. Until the
         app has started, the page draws in the system fonts, so the font files don't compete with the
         app's code on a slow connection (that cost ~0.5 s before a game was playable). -->
    <style>html:not(.ready){--font-display:"Arial Narrow",system-ui,sans-serif;--font-body:system-ui,-apple-system,"Segoe UI",sans-serif;--font-mono:ui-monospace,Menlo,Consolas,monospace}</style>
    <style>@font-face{font-family:"Bricolage Grotesque";src:url(/fonts/bricolage-grotesque.woff2) format("woff2");font-weight:700 800;font-display:swap}@font-face{font-family:Figtree;src:url(/fonts/figtree.woff2) format("woff2");font-weight:400 800;font-display:swap}@font-face{font-family:"JetBrains Mono";src:url(/fonts/jetbrains-mono.woff2) format("woff2");font-weight:500 700;font-display:swap}</style>
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="${esc(SITE.name)}" />
    <meta property="og:title" content="${esc(opts.title)}" />
    <meta property="og:description" content="${esc(opts.description)}" />
    <meta property="og:url" content="${url}" />
    <meta property="og:image" content="${image}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta name="twitter:card" content="summary_large_image" />
  </head>
  <body${opts.bodyAttrs ? ' ' + opts.bodyAttrs : ''}>
${opts.body}
    <script type="module" src="${opts.entry}"></script>
  </body>
</html>
`
}

// What the app draws first, as plain HTML inside #root: the top bar and the page's heading. It shows
// as soon as the page arrives (before any script runs); the app then draws the same thing over it,
// so nothing moves. Keep in step with TopBar, AccountKey, SoundToggle, GameShell and home.tsx.
const BRAND = `<svg class="qg-brand-mark" width="26" height="26" viewBox="0 0 32 32" aria-hidden="true"><path d="M4 7h24a2 2 0 0 1 2 2v4a3 3 0 0 0 0 6v4a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-4a3 3 0 0 0 0-6V9a2 2 0 0 1 2-2z" fill="var(--primary)" stroke="var(--edge)" stroke-width="2" stroke-linejoin="round"></path><path d="M11 9.5v13" stroke="var(--edge)" stroke-width="2" stroke-dasharray="2 2.5"></path><path d="M17 12.5h7M17 16h5M17 19.5h7" stroke="var(--on-primary)" stroke-width="2" stroke-linecap="round"></path></svg>`
const SIGN_IN = `<button type="button" class="qg-signin-key" aria-label="Sign in"><svg class="qg-signin-icon" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4" fill="none" stroke="currentColor" stroke-width="2.4"></circle><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"></path></svg><span class="qg-signin-text">Sign in</span></button>`
function topBar(opts: { daily?: boolean; sound?: boolean }) {
  return `<header class="qg-topbar"><a class="qg-brand" href="/">${BRAND}${esc(SITE.name)}</a><span class="qg-topbar-right">${opts.daily ? '<span class="qg-pill">Daily</span>' : ''}<a class="site-version" href="/about/#versions" aria-label="Version ${VERSION}: what’s new">v${VERSION}</a>${SIGN_IN}${opts.sound ? '<button type="button" class="qg-chip" aria-pressed="false">Sound<span class="qg-chip-state"> off</span></button>' : ''}</span></header>`
}
const gameShell = (g: GameMeta) =>
  `<div class="page page--game">${topBar({ daily: g.daily, sound: true })}<div class="game-band" aria-hidden="true" style="view-transition-name: band-${g.slug};"></div><div class="game-layout"><main class="game-main"><header class="game-head"><h1 class="game-title" style="view-transition-name: title-${g.slug};">${esc(g.title)}</h1><p class="body">${esc(g.instructions)}</p></header></main><aside class="game-aside"></aside></div></div>`
const homeShell = (title: string, blurb?: string) =>
  `<div class="page page--home home">${topBar({})}<div class="home-layout"><aside class="home-rail"></aside><div class="home-main"><header class="today">${blurb ? `<div class="stack" style="gap: var(--space-2);"><h1 class="site-title">${esc(title)}</h1><p class="body muted" style="margin: 0px;">${esc(blurb)} <a href="/">See every game</a>.</p></div>` : `<h1 class="site-title">${esc(title)}</h1>`}</header></div></div></div>`

function gamePage(g: GameMeta) {
  const howTo = (HOW_TO[g.slug] ?? []).map((p) => `        <p>${esc(p)}</p>`).join('\n')
  return page({
    title: `${g.title}: ${TAGLINES[g.slug].split('.')[0]} | ${SITE.name}`,
    description: TAGLINES[g.slug],
    path: `/${g.slug}/`,
    image: `/og/${g.slug}.png`,
    entry: '../../src/entries/game.tsx',
    bodyAttrs: `data-game="${g.slug}" style="--game: var(--${g.color})"`,
    body: `    <div id="root">${gameShell(g)}</div>
    <section class="howto">
      <h2>How to play ${esc(g.title)}</h2>
${howTo}
      <p><a href="/">More quick games</a></p>
    </section>`,
  })
}

function homePage() {
  const list = LISTED.map(
    (g) => `        <li><a href="/${g.slug}/">${esc(g.title)}</a>: ${esc(TAGLINES[g.slug])}</li>`,
  ).join('\n')
  return page({
    title: `${SITE.name}: ${LISTED.length} quick games, free, no sign-up`,
    description: SITE.tagline,
    path: '/',
    image: '/og/home.png',
    entry: '../src/entries/home.tsx',
    body: `    <div id="root">${homeShell(SITE.name)}</div>
    <section class="howto">
      <h2>All games</h2>
      <ul>
${list}
      </ul>
    </section>`,
  })
}

// The footer is rendered by React (src/entries/static.tsx) into #footer, like on every other page;
// the plain links are there for the first paint and for no-JavaScript readers.
/** A category page: the home page filtered to one kind of game, with its own title and list. */
function categoryPage(k: (typeof SKILLS)[number]) {
  const games = LISTED.filter((g) => g.skill === k.id).sort((a, b) => Number(!!b.classic) - Number(!!a.classic))
  const list = games.map((g) => `        <li><a href="/${g.slug}/">${esc(g.title)}</a>: ${esc(TAGLINES[g.slug])}</li>`).join('\n')
  return page({
    title: `${skillHeading(k)} | ${SITE.name}`,
    description: `${k.blurb} ${games.length} quick browser games.`,
    path: `/c/${k.id}/`,
    image: '/og/home.png',
    entry: '../../../src/entries/home.tsx',
    bodyAttrs: `data-kind="${k.id}"`,
    body: `    <div id="root">${homeShell(skillHeading(k), k.blurb)}</div>
    <section class="howto">
      <h2>${esc(skillHeading(k))}</h2>
      <ul>
${list}
      </ul>
    </section>`,
  })
}
const CATEGORIES = SKILLS.filter((k) => LISTED.some((g) => g.skill === k.id))

const footer = `    <div id="footer"><footer class="qg-footer"><a href="/">All games</a> · <a href="/about/">About</a> · <a href="/privacy/">Privacy</a> · Made with ♥ by <a href="https://edwinsm.me">edwinsm.me</a></footer></div>`

function staticPage(opts: { title: string; description: string; path: string; entry: string; body: string }) {
  return page({
    title: `${opts.title} | ${SITE.name}`,
    description: opts.description,
    path: opts.path,
    image: '/og/home.png',
    entry: opts.entry,
    body: `    <div id="root"></div>
    <main class="howto prose">
${opts.body}
    </main>
${footer}`,
  })
}

const aboutPage = () =>
  staticPage({
    title: 'About',
    description: `What ${SITE.name} is and what it keeps about you.`,
    path: '/about/',
    entry: '../../src/entries/static.tsx',
    body: `      <h1 class="game-title">About ${esc(SITE.name)}</h1>
      <p>${esc(SITE.name)} is a small collection of original browser games. Each one takes a minute or two, works on a phone, and ends with a result you can share.</p>
      <h2>Daily games</h2>
      <p>Daily games give everyone the same puzzle on the same date. A new one starts at midnight in your own time zone.</p>
      <h2>Streaks, hints and the archive</h2>
      <p>Play a daily game on days in a row to build a streak. Miss a single day and a streak freeze ❄️ keeps it going, once a week. The puzzle games have hints: one shows a right next step, and a result with a hint stays off that day's board. The <a href="/archive/">archive</a> has every daily puzzle since launch, just for fun.</p>
      <h2>What we keep</h2>
      <p>Every game works without signing in: your scores, best results and streaks are saved in this browser on this device. Signing in (with an email link; you need to be 13 or older) keeps them on every device and gives you a username, an icon and friends. There are no ads and no cookies.</p>
      <h2>Today's boards</h2>
      <p>When you finish a daily game, your best result for the day goes to that day's board, so you can see your rank. Signed in, it shows your username and icon. As a guest, it's stored with a random key made by your browser (only a scrambled form of it is kept, so it can't be traced back to you) and the name you chose for challenges, if any; names with rude words are left off. Nothing else about you is sent. Boards are per day; results come from players' browsers, so treat the very top with a pinch of salt.</p>
      <p>The site also counts how many games are started and finished, and keeps the answers to the crowd games (never who gave them). Everything kept, and how to download or delete it, is on the <a href="/privacy/">privacy page</a>.</p>
      <h2>Sound</h2>
      <p>Sound is off until you turn it on with the switch at the top of each game, and the setting is remembered. Pitch Match always plays its tones, because listening is the game.</p>
      <h2>Word lists</h2>
      <p>Letter Race checks words against common English words from <a href="http://wordlist.aspell.net/" rel="noopener">SCOWL</a> (Kevin Atkinson and others), with rude words taken out. The other word games use short lists picked by hand.</p>
      <h2 id="versions">Versions</h2>
      <ul>
${VERSIONS.map((x) => `        <li><strong>${esc(x.v)}</strong> (${esc(x.date)}): ${esc(x.notes)}</li>`).join('\n')}
      </ul>`,
  })

const privacyPage = () =>
  staticPage({
    title: 'Privacy',
    description: `What ${SITE.name} keeps on your device and in its database, and how to download or delete it.`,
    path: '/privacy/',
    entry: '../../src/entries/static.tsx',
    body: `      <h1 class="game-title">Privacy</h1>
      <p>${esc(SITE.name)} has no ads, no cookies and no trackers. Accounts are optional: every game works as a guest. Here is everything it keeps.</p>
      <h2>On this device</h2>
      <p>Your scores, best results, streaks (and the days a streak freeze covered), today's tries, hints used today, settings (sound, theme, filters, computer level, auto play) and the name you typed for challenges are saved in this browser's storage. A game in progress is kept until you close the tab, so a refresh doesn't lose it. Two random codes are made by your browser: one marks your challenge results, one your board results and crowd answers. None of this leaves your device except as described below.</p>
      <h2>In our database</h2>
      <ul>
        <li><strong>Daily boards:</strong> your best result for each daily game and day, the name you chose (if any), and a scrambled form of your board code. Others see the name and the result on that day's board.</li>
        <li><strong>Crowd games:</strong> how many people gave each answer, never who gave it. To count one answer per device, a scrambled form of your board code is kept with the question for two days.</li>
        <li><strong>Counts:</strong> how many games are started, finished and shared each hour, per game.</li>
        <li><strong>Errors:</strong> when a page breaks, the page's name and the first line of the error message, counted per hour.</li>
        <li><strong>Votes:</strong> your 👍 or 👎 for each game, with your account or (as a guest) a scrambled form of your board code, so each player votes once. Others only ever see the share of 👍, once a game has 20 votes.</li>
        <li><strong>Who's playing now:</strong> each open page says "still here" once a minute with a random code made for that tab and the game it's on. Nothing else is sent, and each one is forgotten after three minutes. Only the totals are shown.</li>
      </ul>
      <h2>If you sign in</h2>
      <ul>
        <li><strong>Your email:</strong> kept by the sign-in service (Supabase) only to send sign-in links. It's never shown to anyone, other players included.</li>
        <li><strong>Your profile:</strong> your username, icon and colour. Other players see them on boards and in rooms; friends also see your daily results, streak and how many games you played today.</li>
        <li><strong>Your progress:</strong> each game's scores, streaks and today's tries, so they're the same on every device. Only you see them.</li>
        <li><strong>Friends:</strong> who you're friends with, requests, blocks, the reactions you send (only 👏 🔥 😮 😂, no messages) and game invites (shown for 30 minutes). A player you block can't find you, add you or see you on boards.</li>
        <li><strong>Comments:</strong> what you write under a game, when, its likes, and reports of it. Others see your username and icon with it. Comments may wait for review before they show; Edwin can hide or remove any of them, and you can delete your own.</li>
        <li><strong>Reports:</strong> if you report a username or a comment, who reported it and when; Edwin reviews reports.</li>
      </ul>
      <p>Your session is kept in this browser's storage, not a cookie. Signing out leaves your progress on this device as a guest. Deleting your account (on <a href="/me/">your profile</a>) removes your profile, progress, friends, reactions, comments and board results (votes stay in the totals, linked to nothing); your username is then held for 30 days so nobody can pretend to be you, and then it's free.</p>
      <p>Online rooms pass your name and moves to the other players while you play; nothing from a room is stored. The site's hosts (Vercel for the pages, Supabase for the database) keep standard server logs, as every host does.</p>
      <h2>Download or delete</h2>
      <p>Download everything this browser keeps for ${esc(SITE.name)}, or delete it all: that also removes this device's guest board results from the database. Results already deleted can't be brought back. Signed in, <a href="/me/">your profile</a> also downloads your account's data and can delete the account.</p>
      <div id="privacy-tools"></div>
      <p>Clearing this site's data in your browser settings removes what's on the device too, but leaves your board results in the database, where nothing links them to you any more. Use the button above to remove them too.</p>`,
  })

// The admin page: not linked anywhere and kept out of search; locked to the admin account and PIN.
const adminPage = () =>
  page({
    title: `Admin | ${SITE.name}`,
    description: 'Admin.',
    path: '/admin/',
    image: '/og/home.png',
    entry: '../../src/entries/admin.tsx',
    body: `    <div id="root"></div>`,
  }).replace('<meta name="description"', '<meta name="robots" content="noindex, nofollow" />\n    <meta name="description"')

// The archive: past daily puzzles, played as one-offs.
const archivePage = () =>
  page({
    title: `Archive: past daily puzzles | ${SITE.name}`,
    description: 'Play any past daily puzzle. Just for fun: no boards, no streaks.',
    path: '/archive/',
    image: '/og/home.png',
    entry: '../../src/entries/archive.tsx',
    body: `    <div id="root"></div>\n    <div id="footer"></div>`,
  })

// The profile page: personal, so search engines are kept out.
const mePage = () =>
  page({
    title: `Your profile | ${SITE.name}`,
    description: 'Your username, icon, streaks and friends.',
    path: '/me/',
    image: '/og/home.png',
    entry: '../../src/entries/me.tsx',
    body: `    <div id="root"></div>\n    <div id="footer"></div>`,
  }).replace('<meta name="description"', '<meta name="robots" content="noindex, nofollow" />\n    <meta name="description"')

const notFoundPage = () =>
  staticPage({
    title: 'Page not found',
    description: 'This page does not exist.',
    path: '/404',
    entry: '../src/entries/static.tsx',
    body: `      <h1 class="game-title">That page doesn't exist</h1>
      <p>The link may be old or mistyped. <a href="/">See all the games</a>.</p>`,
  })

rmSync(site, { recursive: true, force: true })
mkdirSync(site, { recursive: true })
writeFileSync(resolve(site, 'index.html'), homePage())
writeFileSync(resolve(site, '404.html'), notFoundPage())
mkdirSync(resolve(site, 'about'), { recursive: true })
writeFileSync(resolve(site, 'about', 'index.html'), aboutPage())
mkdirSync(resolve(site, 'privacy'), { recursive: true })
writeFileSync(resolve(site, 'privacy', 'index.html'), privacyPage())
mkdirSync(resolve(site, 'archive'), { recursive: true })
writeFileSync(resolve(site, 'archive', 'index.html'), archivePage())
mkdirSync(resolve(site, 'me'), { recursive: true })
writeFileSync(resolve(site, 'me', 'index.html'), mePage())
mkdirSync(resolve(site, 'admin'), { recursive: true })
writeFileSync(resolve(site, 'admin', 'index.html'), adminPage())
for (const k of CATEGORIES) {
  mkdirSync(resolve(site, 'c', k.id), { recursive: true })
  writeFileSync(resolve(site, 'c', k.id, 'index.html'), categoryPage(k))
}
for (const g of GAMES) {
  mkdirSync(resolve(site, g.slug), { recursive: true })
  writeFileSync(resolve(site, g.slug, 'index.html'), gamePage(g))
}
// Sitemap and robots.txt for search engines.
const urls = ['/', ...CATEGORIES.map((k) => `/c/${k.id}/`), ...LISTED.map((g) => `/${g.slug}/`), '/archive/', '/about/', '/privacy/']
writeFileSync(
  resolve(root, 'public/sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${BASE_URL}${u}</loc></url>`).join('\n')}\n</urlset>\n`,
)
writeFileSync(resolve(root, 'public/robots.txt'), `User-agent: *\nAllow: /\nDisallow: /admin/\nDisallow: /me/\nSitemap: ${BASE_URL}/sitemap.xml\n`)
console.log(`Generated ${GAMES.length + CATEGORIES.length + 6} pages in site/`)
