# Xandeum Node Monitor

A website that watches the storage nodes (pNodes) of the Xandeum network. It shows which nodes are up, how fast they
answer, how full they are, and which ones need care.

Live site: https://xandeum-observer.vercel.app

![The dashboard on a computer](docs/dashboard.png)

If the network cannot be reached, the site shows **sample data**: 48 made-up nodes, with a notice at the top of every
page and a Retry button. Add `?sample` to the address to see it at any time.

## Run it

You need Node.js 20 or newer.

```bash
git clone https://github.com/Ndifreke000/xandeum-node-monitor.git
cd xandeum-node-monitor
npm install
npm run dev
```

Open http://localhost:8080. One command runs the site and the small data function behind it. No keys are needed.

Checks:

```bash
npm run type-check
npm test
npm run build
npm run preview   # serves the built site on http://localhost:4173
```

## What it does

- **Dashboard:** network totals, a globe or flat map, nodes with the most credits, trends, and a list of every node with
  search, filters and sorting. Compare two nodes side by side. Export to CSV, JSON or PDF.
- **Node Inspector:** health, latency, storage, recent checks and suggestions for one node. The address can be shared.
- **Intelligence:** unusual nodes, a reputation score, and nodes with warning signs.
- **Advanced:** alerts, uptime and latency targets, suggestions, and a consensus simulator for learning.
- **Earnings calculator:** a what-if tool. Xandeum publishes no fixed rate, so the rate and price are examples to change.

Everything is calculated with fixed rules. No AI is used.

### Status and health

| Status | Rule |
| --- | --- |
| Online | seen by the network in the last 2 minutes |
| Unstable | seen in the last 10 minutes |
| Offline | not seen for 10 minutes |

Basic health is uptime (40%), status (35%) and latency (25%). Uptime is the time since the last restart, as a share of
7 days. The graded score, A+ to F, adds storage use and credits. Unknown latency or credits are left
out, not counted as zero.

### Alerts

The rules run every 30 seconds while the site is open:

| Rule | Repeats after |
| --- | --- |
| Node offline | 30 minutes |
| Latency above 500ms | 60 minutes |
| More than 2.5 times slower than the network average, and above 100ms | 60 minutes |
| Storage more than 90% full | 120 minutes |
| Basic health below 50, unless the node is online and only its latency is unknown | 60 minutes |

Star nodes to be told only about those. Alerts can also go to a Telegram chat through your own bot. The bot token stays
in the open tab and is never saved.

Shortcuts: Ctrl or Cmd + K to search, R to refresh, ? for the rest.

## Where the data comes from

| Data | Source |
| --- | --- |
| Nodes, storage, version, uptime, last seen | `get-pods-with-stats`, asked from public Xandeum nodes on port 6000 |
| Credits | podcredits.xandeum.network |
| Latency | time to open a connection to each node, measured from the server, up to three tries |
| Location | ip-api.com, from the node's address |

A browser cannot ask the nodes directly: they use plain HTTP, send no CORS headers, and use a port that browsers block.
So [`api/pods.js`](api/pods.js) asks four known nodes at once, keeps the first answer and adds the rest. It runs as a
Vercel function when hosted, and inside Vite on your computer. If the known nodes stop answering, set `PRPC_SEEDS` to a
comma separated list of others.

## Optional: keep history

The site alone remembers only what it saw since you opened it. To record checks all day, run the Rust server too. It
stores 7 days in SQLite.

```bash
cd server-rust
cargo run --release                                  # http://localhost:3001
VITE_API_URL=http://localhost:3001 npm run dev       # in another terminal, from the main folder
```

Or run both with Docker: `docker compose up --build`, then open http://localhost:8080.

| Path | Answer |
| --- | --- |
| `/pods` | every node, or 503 if no node has answered for 2 minutes |
| `/node/{id}` | one node |
| `/node/{id}/history` | the last 100 checks of one node |
| `/history` | the last 100 network totals |
| `/health` | whether the data is fresh |

Settings: `PORT`, `DATABASE_URL` and `PRPC_SEEDS`.

## Limits

- Alerts stop when you close the site.
- Latency depends on where the server is. A node that does not answer the test shows "Unknown".
- The four known nodes were checked on 29 December 2026. They can go away.
- Uptime and latency targets are set by this site, not by Xandeum. Storage proofs are not checked on chain.
- The simulator is a teaching model, not Xandeum's own protocol.

## Code

React, TypeScript, Vite, Tailwind and Recharts. The rules are in `src/services` and `src/lib`, pages in `src/pages`,
tests in `tests`. Old documents and a December 2025 copy of the network's answer are in `docs/history`.

MIT license. See [LICENSE](LICENSE).
