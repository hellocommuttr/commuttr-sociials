# Commuttr Socials

Keeps Commuttr's social media alive without a social media team.

Three mornings a week a draft lands in a private Discord channel: a branded 1080×1350 card and the
captions to go with it. You approve it and it goes out to X, LinkedIn, Facebook and Instagram at once.
If you don't like it, say what to change and a new version comes back, as many times as it takes.

```
 Mon / Wed / Fri 07:00 ─┐
 /override any day ─────┼─▶ brief ─▶ Gemini writes ─▶ card rendered ─▶ Discord thread
 /idea right now ───────┘   (real data                (HTML → PNG)       │
                             from the planner)                           ├─ reply / ✏️ Tweak ─▶ v2, v3…
                                                                         ├─ 🔁 Fresh angle
                                                                         ├─ Skip
                                                                         └─ ✅ Approve ─▶ X · LinkedIn · Facebook · Instagram
```

## What gets posted

| Day | Pillar | Where the content comes from |
|---|---|---|
| Monday | **Route showdown** | The live Commuttr planner (`/api/plan`): the best weekday-morning ride per operator on a commuter corridor, rotating through `src/data/corridors.ts`. Times and fares on the card are drawn by code from the planner, never by the AI. |
| Wednesday | **Commuter tip** | One of the angles in `TIP_ANGLES` (`src/content/pillars.ts`), rotating. |
| Friday | **Product spotlight** | One of the real features in `FEATURES` (same file), rotating. Edit the list as you ship. |
| Any day | **Your override** | `/override day:wed topic:…` replaces that day's post. On a day that isn't a post day, it adds one. |

### Looks

Every post is a 1080×1350 card set like a poster: heavy capital headlines broken into staggered lines,
real people in the photos, and the Commuttr C as a big brand shape. There are nine layouts and four colour
moods, so the feed reads as one brand without two posts looking alike:

| Layouts | Used for |
|---|---|
| `rows` · `versus` · `bignumber` · `timeline` | Route showdowns: ride cards, two rides head to head, the fastest time huge with bars, rides drawn on a clock |
| `split` | Any pillar: the headline over a photograph cut with the curve of the C (showdowns list the rides under it) |
| `steps` · `statement` · `photo` · `phone` | Tips, spotlights and your ideas: a numbered list, one big line of type, a full-bleed photograph, the app in a phone |

Colour moods: **paper** (warm off-white), **ink** (near-black), **orange** (solid brand), **dusk**
(dark with an orange glow). A new draft never repeats the last post's layout or the last three posts'
colours, and at least every other post has a photograph of a person in it. Ask for a look in your feedback ("make it orange", "use the timeline") or with `/idea`'s
`colour` and `layout` options.

### Photos

Only real photographs, taken by people; nothing is generated. They come from:

1. **The library in `photos/`**: 42 hand-picked Pexels photos (free to use under the Pexels licence) of
   people waiting, riding and walking on streets that pass for Cape Town, plus any of your own you add
   (see `photos/README.md`). Works with no keys at all.
2. **Pexels search**, optional, with `PEXELS_API_KEY` set (free at pexels.com/api), for a wider choice.

The caption and the Discord draft credit the photographer.

For each photo post the writer names a search ("woman waiting bus stop"), and Gemini reads the
descriptions of the results and picks one that shows a real person, passes for Cape Town or South
Africa (anything naming another country is out) and has no masks, protests, luxury cars or operator
branding. If Gemini is out of quota a word-based check picks instead. A published photo goes to the back
of the queue. Not happy with it? Reply "different photo".

With neither source set up, the photo layouts are simply left out of the rotation.

The AI is held to the app's own honesty rules: it may only quote numbers it was given, never states a
Golden Arrow single-trip fare (there isn't a published one; the card says "No price available" exactly
as the app does), never calls timetables "live", never invents a feature, and never uses operator logos.
Those rules beat your feedback too: ask for "Save R33" against Golden Arrow and you'll get the closest
honest thing instead.

## In Discord

- **Type an idea in the channel** ("a post about Sunday timetables") and a draft about it starts. Say `help` there for a reminder of what the bot does.
- **Each post gets its own thread.** The line in the channel shows its state: drafting, waiting for
  you, published, skipped.
- **Reply in the thread** with anything ("dark theme", "shorter", "lead with the 20 minutes saved") and
  the next version comes back with all your notes applied. Reply `approve`, `post it` or `ship it` to publish.
- **Buttons:** ✅ Approve & publish · ✏️ Tweak (a note box) · 🔁 Fresh angle (start over) · Skip.
- If a platform fails, the others still post and a **Retry the failed ones** button appears.
- Only the server's owner (or `DISCORD_OWNER_ID`, if set) can approve, tweak or run commands.

| Command | Does |
|---|---|
| `/idea topic:… [facts:…] [colour:…] [layout:…]` | Draft a post about this now. Put any numbers it may quote in `facts`. |
| `/override day:… topic:…` | Replace a day's post with your topic. `day` is `wed`, `friday`, `tomorrow` or `2026-12-09`. |
| `/unoverride day:…` | Back to the usual post. |
| `/queue` | The next two weeks. |
| `/draft-now` | Draft today's post now (handy for testing). |
| `/platforms` | Which accounts are connected, and whether DRY_RUN is on. |

## Setup

1. **Node 22.13+** (uses the built-in `node:sqlite`).
2. `npm install` (also downloads Chromium for rendering).
3. `cp .env.example .env` and fill it in. Discord and Gemini are required; each social platform is
   optional and skipped until its keys are there. With none connected, approving still gives you the
   final image and caption to post by hand.
4. Discord bot: in the [developer portal](https://discord.com/developers/applications), the app's
   **Bot** page needs **Message Content Intent** turned on (so thread replies count as feedback).
   Invite it with the `bot` and `applications.commands` scopes and the permissions *View Channels,
   Send Messages, Create Public Threads, Send Messages in Threads, Manage Threads, Embed Links,
   Attach Files, Read Message History, Add Reactions*.
5. `npm start`. Slash commands register themselves on start.
6. `npm run preview` renders sample cards to `out/` without Discord; `npm run preview -- --ai` runs
   the real generator once per pillar.

Start with `DRY_RUN=1` for a week: the whole loop works, nothing is posted.

### Platform keys

- **X:** an app at console.x.com. Under *User authentication settings* choose *Native App*, *Read and write*,
  callback `https://<bot>/x/callback`; put its Client ID in `X_CLIENT_ID`, then type **connect x** in the Discord
  channel and authorize. X bills per request from prepaid credits: about $0.02 a post with an image, $0.20 if the
  post holds a link, so X posts carry none.
- **LinkedIn:** an app with the *Community Management API* product, verified by the Commuttr company
  page; a token with `w_organization_social`. It **expires after 60 days**: refresh it and update `.env`.
- **Facebook + Instagram:** a Meta app, the Instagram account switched to Business and linked to the
  Facebook Page, and a long-lived **Page** access token with `pages_manage_posts`,
  `pages_read_engagement`, `instagram_basic` and `instagram_content_publish`. Instagram needs a public
  JPEG, so on approve the bot posts a JPEG copy into the thread and hands Instagram that address.

## Running it 24/7

The bot holds a connection to Discord, so it needs to run all the time; it needs no public URL.
Any always-on box works. With Docker:

```
docker build -t commuttr-socials .
docker run -d --restart unless-stopped --env-file .env -v commuttr-socials-data:/app/data commuttr-socials
```

If the bot was down at draft time, it drafts the missed slot when it comes back the same day.

### On Azure (how it runs today)

| Resource | Name |
|---|---|
| Resource group | `commuttr-socials-rg` (South Africa North) |
| Container registry | `commuttrsocials.azurecr.io` (Basic) |
| App Service plan | `commuttr-socials-plan` (Linux B1, its own, so it never competes with `commuttr-api`) |
| Web app | `commuttr-socials-bot`, Always On, pulls the image with its managed identity |

The database and downloaded photos live in `/home/data`, which survives restarts and redeploys.
`https://commuttr-socials-bot.azurewebsites.net/` answers whether the bot is connected to Discord.

Change a setting: edit `.env`, then copy it across (values go through a temp file, never the command line):

```
powershell -ExecutionPolicy Bypass -File scripts\azure-settings.ps1
```

Ship new code:

```
az acr build -r commuttrsocials -t commuttr-socials:latest .
az webapp restart -g commuttr-socials-rg -n commuttr-socials-bot
```

## Layout

```
src/
  index.ts            starts the bot and the daily schedule
  config.ts           .env
  db.ts               SQLite: posts, overrides, rotations
  dates.ts            days in Africa/Johannesburg
  data/               the Commuttr planner and the corridors the showdown rotates through
  content/            pillars (what to post about), the Gemini writer, the photo picker
  render/             the card templates and the HTML → PNG renderer
  discord/            bot, buttons, commands, the draft → approve engine
  publish/            X, LinkedIn, Facebook, Instagram
scripts/preview.ts    render cards locally
assets/logo_mark.png  the Commuttr C
photos/               your own photos, preferred over stock
```
