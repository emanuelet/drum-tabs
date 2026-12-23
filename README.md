<div align="center" width="100%">
    <img src="./frontend/public/icon.svg" width="128" alt="Drum Tabs" />
</div>

# Drum Tabs

<a target="_blank" href="https://github.com/emanuelet/drum-tabs"><img src="https://img.shields.io/github/stars/emanuelet/drum-tabs?style=flat" /></a>
<a target="_blank" href="https://github.com/emanuelet/drum-tabs"><img src="https://img.shields.io/github/last-commit/emanuelet/drum-tabs" /></a>

Drum Tabs is an open source, web based, self-hostable guitar, bass, and drum tab viewer and player, similar to Songsterr.

## Attribution

Drum Tabs is a drum-focused fork of [It's MyTabs](https://github.com/louislam/its-mytabs) by [Louis Lam](https://github.com/louislam).

![Drum Tabs player](docs/screenshots/player.png)

![Drum Tabs mixer](docs/screenshots/mixer.png)

![Drum Tabs youtube](docs/screenshots/youtube.png)

![Drum Tabs sync editor](docs/screenshots/sync%20editor.png)

## Live Demo

https://drum-tabs.emanuele-tonello.workers.dev/tab/1270153f-9184-461a-be21-0037bfdd1bbd

## Features

- Free and open source (MIT License)
- Supports guitar tabs and bass tabs
- Sync your tabs with audio files (.mp3, .ogg, .m4a) or Youtube videos
- MIDI Synth - able to mute tracks and solo tracks
- Supports .gp, .gpx, .gp3, .gp4, .gp5, .musicxml, .capx formats
- Converts Ultimate Guitar-style drum ASCII text to MusicXML from the New Tab page
- Simple UI/UX
- Mobile friendly
- Offer different cursor modes:
  - No cursor (just auto scroll the tab) - You can use it to learn to coop with drums, not just following the cursor
  - Highlight the current bar
  - Follow cursor
- Notes coloring
- Dark/Light tab colors
- Able to show the score view instead of tab view
- Able to share tabs with others with a link
- Built-in Ultimate Guitar search for highly rated Guitar Pro drum tabs and ASCII drum tabs

### Ultimate Guitar search

On the New Tab page, paste the full `Cookie` header copied from an authenticated Ultimate Guitar browser session, choose a search mode, and search for an artist or song. Guitar Pro results are
downloaded through the app and checked for a percussion track before import. ASCII results can be copied from the displayed text area.

The cookie is stored only in the browser's local storage and is forwarded only to Ultimate Guitar requests. It is not stored by the server or written to logs. Treat it like a password and clear it
when finished. Ultimate Guitar may reject expired sessions, CAPTCHA-protected requests, or excessive traffic.

## Installation

Support: x64, ARM64

Tip: Youtube videos may not work on a private ip address (e.g. 192.168.x.x), use `localhost` or a public ip/domain instead.

### Docker Compose

Download the [compose.yaml]() file and put it in an empty folder.

```yaml
services:
    app:
        image: emanuelet/drumtabs:1.9.1
        ports:
            # Host Port:Container Port
            - "47777:47777"
        volumes:
            # Host Path:Container Path
            - ./data:/app/data
        restart: unless-stopped
```

```bash
docker compose up  # Run in foreground
# or
docker compose up -d  # Run in background
```

Go to `http://localhost:47777` to access the web UI.

## Local MCP Server

Run a local stdio MCP server for agents that need full control of this tab library:

```bash
DATA_DIR=./data pnpm --silent mcp
```

It provides tools to list, read, create, update, replace, and recoverably delete tabs, plus manage attached audio and YouTube sync records. It is a trusted local control surface: any connected MCP
client can read and modify the complete library. The server accepts base64 file content, limits writes to 20 MiB, and requires explicit confirmation for destructive operations.

Configure a local MCP client to start it from this repository:

```json
{
    "mcpServers": {
        "drum-tabs": {
            "command": "pnpm",
            "args": ["--silent", "mcp"],
            "cwd": "/path/to/drum-tabs",
            "env": { "DATA_DIR": "/path/to/drum-tabs/data" }
        }
    }
}
```

## Cloudflare Deployment

Cloudflare deployment is optional and independent from the local Node.js library. It uses Workers, D1, and R2; local MCP data is not kept in sync. Setup and one-time import instructions are in
[`cloud/README.md`](cloud/README.md).

### Docker

```bash
docker run -d --name drumtabs -p 47777:47777 -v drumtabs:/app/data --restart unless-stopped emanuelet/drumtabs:1.9.1
```

Go to `http://localhost:47777` to access the web UI.

### Node.js (Non Docker) (Linux/Windows/MacOS)

Requirements:

- [Node.js 24 LTS](https://nodejs.org/) (24.16.0 or newer within the 24.x release line)
- [pnpm 12.14.0](https://pnpm.io/installation) (`npm install --global pnpm@12.14.0`)
- Git

```bash
git clone https://github.com/emanuelet/drum-tabs.git
cd drum-tabs

pnpm install --frozen-lockfile
pnpm build
pnpm start
```

Go to `http://localhost:47777` to access the web UI.

Local data remains in `./data` (or `DATA_DIR`). Existing `config.db`, tab folders, audio, users, and exercises are reused. The local backend uses Node's built-in SQLite support for counters, user
settings, and short-lived download tokens. Older KV counters and settings are imported automatically, and legacy tab metadata is converted to `config.json`; the old tables are retained as a backup.

To build the Node-based Docker image from this checkout, run `docker build -t drum-tabs:local .`.

## Screenshots

![Drum Tabs settings](docs/screenshots/settings.png)

## Environment Variables

Varlock loads and validates local configuration from `.env.schema`, with overrides in `.env` or the ignored `.env.local`. Environment variables supplied by the shell take precedence. Run
`pnpm env-check` to validate configuration. `pnpm backend-dev` layers the tracked `.env.development` over the defaults to select development mode.

The local app, MCP server, and Docker release commands use Varlock. Cloudflare Worker configuration continues to use Wrangler bindings and secrets (see `cloud/README.md`).

```ini
# (string) Server Host (Default: not set, bind to all interfaces)
MYTABS_HOST=

# (string) Server Port (Default: 47777)
MYTABS_PORT=47777

# (boolean) Whether to launch the browser when starting the app (Desktop only) (Default: true)
MYTABS_LAUNCH_BROWSER=true

# (boolean) Disable new teacher and learner registrations after startup (Default: false)
MYTABS_DISABLE_SIGN_UP=false
```

## Keyboard Shortcuts

Tab Player Keyboard Shortcuts:

| Key         | Description                                            | Since Version |
| ----------- | ------------------------------------------------------ | ------------- |
| Space       | Toggle Play / Pause                                    | Initial       |
| Arrow Left  | Move cursor to the previous bar                        | 1.5.0         |
| Arrow Right | Move cursor to the next bar                            | 1.5.0         |
| Arrow Up    | Restart - Play from the start of the highlighted range | 1.5.0         |
| S           | Play from the first bar containing notes (-2 offset)   | 1.5.0         |

## Motivation

A few months ago, I saw a music game called Rocksmith 2014 Remastered on sale on Steam. I bought it, grabbed my brother's abandoned bass, and started playing.

I had 100+ hours in the game, and I loved it. However, I started to realize that I was just following the screen and hitting notes, I cannot actually do anything outside the game. So I decided to
actually learn to play bass, learn how to read the tab.

So I found many tools online such as `MuseScore`, `Soundslice`. Eventually, I subscribed to `Songsterr`, I absolutely love it, especial for its UI/UX. However, it is not perfect, many songs don't sync
with youtube/audio source correctly, the cursor is confusing due to out-fo-sync issues. There is no manual sync feature. I have also looked into other tools like Soundslice, Guitar Pro 8, which offer
sync tools, but they are hard to use. Since most of my favourite songs follow the bpm perfectly, I just want something that able to sync the first bar, and good to go.

Plus, I am not a fan of subscription models.

After searching, I could not find any open source projects that is similar to `Songsterr`, so I decided to make one for myself to learn bass.

Don't forget to ⭐ this repo if you like it!

## Side Notes

The demo tab Hare no Hi ni (ハレの日に) by Reira Ushio (汐れいら), which is the ending song from the anime "The Fragrant Flower Blooms with Dignity" (薫る花は凛と咲く).

Beautiful song, and I love the bass line.

It was AI generated on Songsterr, and the bass tab was inaccurate, so I fixed it by my ear.

Since I am a beginner, I re-arranged some parts (fewer slide) to make it easier to play. Hope you enjoy it too.

Reddit post: https://www.reddit.com/r/selfhosted/comments/1nuisjc/i_built_a_selfhosted_guitarbass_tab_player

## Free Resources

- [Ultimate Guitar](https://www.ultimate-guitar.com/) - Some free tabs in \*.gp format

- [911Tabs](https://www.911tabs.com/) - Search engine for tabs
- [MuseScore (Free Download filtered)](https://musescore.com/sheetmusic?instrument=72%2C73&recording_type=free-download) - Some free tabs in MusicXML format
- [GProTab](https://gprotab.net/) - Free Guitar Pro tabs in \*.gp format

## Special Thanks

- [AlphaTab](https://github.com/CoderLine/alphaTab) by [Daniel Kuschny](https://github.com/Danielku15) - The tab rendering engine

## Development

- Install Node.js and pnpm as described above, or run `mise install`.

```bash
pnpm install --frozen-lockfile

# Start development server (Hot Reload enabled)
pnpm dev

# Type-check the local backend and Cloudflare Worker
pnpm check

# Run backend, shared-route, and frontend helper tests
pnpm test

# Install Chromium once, then run browser tests
pnpm --filter its-mytabs-frontend exec playwright install chromium
pnpm e2e
```

`pnpm dev` runs the Node.js backend on port 47777 and Vite on port 5173. Open `http://localhost:5173` for frontend hot reload.

To run the Cloudflare application locally with emulated D1 and R2 instead, run `pnpm cloud-dev` and open `http://localhost:8787`. This builds the frontend and applies local D1 migrations automatically;
it does not require a Cloudflare account. Its data is persisted under `.wrangler/`, independently of the standalone app's `./data` directory. See [`cloud/README.md`](cloud/README.md).
