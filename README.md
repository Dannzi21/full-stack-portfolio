# Daniel Marchevski • Full-stack portfolio

Three apps built around moments when getting the next action right matters. What happens if the till is short, two people report the same score, or a customer is waiting while a support agent writes a private note?

| Project | Try it | Where to start reading |
| --- | --- | --- |
| [Shiftboard](https://dannzi21.github.io/full-stack-portfolio/#shift) | Walk into a 3D store, sell a drink and reconcile the register. | [3D tour](public/tour.js) · [Register](public/shift.js) |
| [Bracket](https://dannzi21.github.io/full-stack-portfolio/#bracket) | Decide the last quarterfinal and follow the winner into the next round. | [Tournament](public/bracket.js) · [Victory sequence](public/victory.js) |
| [Relay](https://dannzi21.github.io/full-stack-portfolio/#relay) | Prioritize a ticket and compare what an internal note and a reply do to its timer. | [Inbox](public/relay.js) · [Business rules](src/core.ts) |

![Shiftboard store walkthrough](Shiftboard-Walkthrough.gif)

The hosted demo uses sample data and browser storage. Run the Node.js service locally to use SQLite transactions and live updates across tabs. You can also [download the single-file demo](https://github.com/Dannzi21/full-stack-portfolio/raw/refs/heads/main/index.html) and open it offline.

## Under the hood

- **React and JavaScript** for the installed app, with a small DOM adapter for the standalone build. WebGL and a software renderer share the same 3D camera and store model.
- **TypeScript and Node.js** for input validation, pricing, tournament results and ticket response times. The browser and server reuse the same domain functions.
- **SQLite** for transactions and an activity log. A stale edit returns HTTP 409. Server-sent events tell other tabs when to refresh.
- **46 automated tests** covering the UI, API and business rules, including all 128 winner paths through an eight-team tournament.

## Run

Use Node.js 24.12 or newer. Start from the directory that contains package.json.

```sh
node src/server.ts
```

Open http://127.0.0.1:4317 in two tabs. Change a score in one and watch the second tab update. The service binds only to the local machine. Stop it with Ctrl+C.

For the React renderer and TypeScript checks, install dependencies first.

```sh
npm install
npm run check
npm start
```

The server detects the locally installed React and React DOM packages at startup. Without them, a small native DOM renderer runs the same view functions. The default database is data/demo.sqlite. The reset control restores only the current workspace's sample data.

### Portable preview

```sh
node scripts/build.mjs
```

Open dist/Portfolio-Preview.html directly. This version needs no downloads and uses browser storage when available. It uses the shared business logic locally, without SQLite or live sync. Use the server for a multi-tab demo.

## Interaction design

Both the portable preview and the server start on Shiftboard. To open a project directly use #shift, #bracket or #relay.

Shiftboard opens on a 3D model of Harbor Market. Select Plan for an overhead view or Walk to begin at the storefront. Scroll or press W and S to move between stops. Look around by dragging or using A and D. The model renders locally with WebGL and has a software fallback. The controls change the lighting, signage, visible stock and shutter.

Try a mixed sale by selecting a product dot at Drinks, adding a bottle, then choosing a croissant at Bakery. Open Basket to complete the sale. Register shows the updated shift totals and inventory. A sale checks every line against the active shift and available quantities before posting one receipt. Use Store tour to return to the model.

In Bracket, choose Replay win to preview the victory animation. Each completed match has a replay in Match results and in the bracket tree. Replays never write to storage. To advance a team, choose a match under Up next, pick a score under the winning team and save. Finish the grand final for the championship celebration. Continue or Escape skips the sequence. Reduced motion shows a static score.

The arena background and the eight emblems in public/teams.webp are bundled into the portable file. Seed position determines the emblem. The winner sequence uses CSS for the crest and result, with a transparent canvas for the light trails and confetti.

With the server running, open #bracket in two visible windows and save a result in one. The other window plays the reveal after fetching the matching revision. Hidden tabs and open dialogs skip the animation. Refreshing the page loads the tournament without replaying old results.

Relay has separate inbox and conversation panes. On phones, choose a ticket and use the back arrow to return to the queue. Activity shows the first response timer and a ticket history. The sidebar chart counts new tickets in half-hour intervals over eight hours. Switch between Reply and Internal note to keep drafts separate. Ctrl+Enter or Command+Enter records the active draft in the demo.

Resolve closes the conversation without leaving the inbox. Open View summary for the number of replies, the first-response outcome and elapsed time. Opening the summary never creates another event.

Shiftboard's Quick sale shelf shows six products. Pick one, adjust the quantity and confirm. The receipt shows the payment method, total and stock left. Close shift opens the drawer check. A balanced drawer gets a stamped statement. For a discrepancy, record a reason and check the shortage or overage on the closing statement. Saved summaries are available under Shifts.

Select a time column to inspect cash and card sales in that interval. Under Recent sales, View all opens the full list of transactions in the current shift.

Switch between the projects in the top bar to see the star trail and diagonal reveal. Going back reverses the direction. Within a project, try the Inventory tab, the tournament standings or the inbox filters. Shorter transitions keep the active control in view.

The sparkle button in the top bar reduces motion across all three projects. Its setting is saved locally when storage is available. The operating system's reduced motion setting takes priority. In browsers without the Web Animations API, navigation still works without the entrance effects.

Shiftboard calculates the payment split from the current shift. Bracket draws a six-axis radar from match history. Both use the same data as their corresponding tables.

## Three walkthroughs

| Workspace | What to try | What to inspect |
| --- | --- | --- |
| Shiftboard | Record two cold brews in cash. Repeat with a card. Close the shift one shekel short. | Both sales affect stock and gross sales. Only cash increases the expected drawer balance. An unexplained variance blocks closing. Inspect Shifts and export CSV. |
| Bracket | Enter 3–2 for match four. Report both semifinals and the final. | Downstream slots are populated by the server. Duplicate, tied and premature results fail. Standings rank by wins and round differential. New cup reopens registration. |
| Relay | Find ticket 2486, add a note and then record a reply. | A note stays in the internal timeline. Only a reply ends the timer. Resolve and reopen the ticket to inspect its history. |

## Architecture

- **src/core.ts** holds deterministic transitions. A command takes the previous state and a timestamp, validates input and returns the updated workspace. Prices and winners are computed from stored data.
- **src/database.ts** stores a JSON document per workspace and a relational activity log in SQLite. A transaction checks the revision, commits the new document and records one activity row. Reads never return half a sale.
- **src/server.ts** serves a fixed list of local files, validates same-origin requests and exposes the API. Live notifications carry only a workspace key and revision.
- **public/** contains the three interfaces. The UI preserves in-progress ticket drafts when changing views. Each workspace has its own hash route.
- **tests/** exercises both the command layer and HTTP handlers, plus the portable UI with a DOM test double.

### API sketch

GET /api/shift, /api/bracket or /api/relay returns the workspace document and its revision. POST to the same path with a JSON body. For example, on a new database, POST this to /api/shift.

```json
{
  "version": 0,
  "command": {"action": "sell", "item": 0, "qty": 2, "method": "card"}
}
```

A stale revision returns HTTP 409. Refresh and review the new state before retrying. An invalid business operation returns 422. GET /api/events streams revision notifications using Server-Sent Events.

## Tests

```sh
node --test tests/workspaces.test.ts tests/preview.test.mjs
```

The tournament test enumerates all 128 possible winner combinations. Database tests exercise rollback and reopening a file. Component tests rebuild the single-file demo and exercise its controls, animation cancellation, direction changes and motion preferences. Layout and animation timing need a separate visual check in a browser.

## Design boundaries

This is a local demo for fictional data. It has no production authentication, separate tenant accounts, external payment processing or outbound email delivery. Both modes are designed for small datasets. The snapshot model keeps atomic updates simple but rewrites one workspace per change. A larger deployment would need indexed tables for sales, tickets and messages, with authorization before exposing any network service.
