# Workspace catalog and storage API

This layer stores bridge/legacy browser state and user-uploaded attachments. It does not replace native module business tables, copy original production databases, or include attachments in state backups.

The catalog and game list are public. Private operations use the verified identity from Sites or the Vercel proxy. If `X-Hub-User-Id` is supplied, it must match the verified user ID or the request returns 401. POST, PUT, PATCH and DELETE require an Origin equal to the current request origin. No client-supplied owner ID controls a database query.

| Endpoint | Contract |
| --- | --- |
| `GET /api/hub/catalog` | `{spaces,modules,showcases}` contains public labels, usage groups, display metadata and paths from [the registry](catalog.ts). No personal records or account state. |
| `GET /api/hub/recommend` | Authenticated availability check. Returns `{enabled}` without model configuration or credentials. |
| `POST /api/hub/recommend` | Authenticated, same-origin `{query}` request. Returns a single active `{moduleId}` after validating the model response. |
| `GET /api/games` | `{games}` contains the same [game entries](game-catalog.ts) as the game hall, including artwork and multiplayer or state endpoints. |
| `GET /api/hub/session` | `{authenticated,userId,displayName}`. Anonymous reads return false/null/null. Vercel returns 503 when a session cookie cannot be verified because authentication is unavailable. Vercel sets the response header `X-Workspace-Login: owner` or `chatgpt` to label the available sign-in flow. Sites uses its own sign-in when this hint is absent. The hint grants no access. |
| `GET, PUT /api/games/:gameId/state` | Game-only alias of the [shared state handlers](state-route.ts). Campus multiplayer uses `/api/games/jlu-campus/*` instead. |
| `GET /api/hub/state/:moduleId` | `{values,revision,updatedAt}`; no saved state returns `{values:{},revision:0,updatedAt:null}`. |
| `PUT /api/hub/state/:moduleId` | `{values,expectedRevision}`; successful response is the saved state. Stale writes return 409 with `{error,current}`. |
| `PATCH /api/hub/calendar` | Apply one calendar entry operation with a stable ID and `expectedRevision`. Returns the saved state or HTTP 409 with the latest snapshot. See the [calendar contract](../../specs/002-kinetic-spatial-ux-v4/contracts/calendar.md). |
| `GET /api/hub/state/:moduleId?history=1` | `{history:[{revision,updatedAt}],revision}`. Up to 20 prior snapshots, newest first. |
| `GET /api/hub/state/:moduleId?revision=N` | Read current or retained historical revision, without mutation. Missing revision returns 404. |
| `GET /api/hub/files?moduleId=...&q=...&before=...` | Optional single-value module, literal filename substring (up to 200 code units, ASCII case insensitive) and cursor. `{files:[{id,moduleId,name,mimeType,size,createdAt}],hasMore,nextBefore}`. Up to 200 ordered by descending creation time then id. To continue, pass the returned last id as before with the same filters. Null ends the list. A missing or invalid anchor returns 400, restart without before. |
| `POST /api/hub/files` | Multipart `file` plus `moduleId`. 201 `{file:{id,moduleId,name,mimeType,size,createdAt}}`. |
| `GET /api/hub/files/:id` | Owner-only attachment download, always `application/octet-stream`, `nosniff` and CSP `sandbox`. HTML/SVG never execute as a public asset. |
| `DELETE /api/hub/files/:id` | Owner-only delete, `{ok:true}`. |
| `GET /api/hub/export` | JSON attachment `{format:"dingkang-hub-state-backup",version:1,exportedAt,modules:[{moduleId,values,revision,updatedAt}]}`. Includes only this user's unified current states. |
| `POST /api/hub/import` | One module `{moduleId,values,expectedRevision}`. Same CAS behavior as PUT; never silently overwrites a newer revision. |
| `GET /api/hub/health` | Authenticated D1 table/read and R2 head checks; `{ok,database,storage}`, HTTP 503 when a check fails. |

[The unified-state registry](state-modules.ts) is shared by the server and the import preview. It includes the workspace calendar, preferences, and supported application state. Campus multiplayer data is managed by the campus API.

The seven opted-in bridge games load temporary progress only after an explicit anonymous session response. Their entry scripts need `data-guest="true"` and a matching ID on the allowlist in [the browser bridge](../../public/hub-storage.js). Guests use tab storage under `hub.guest.v1:<moduleId>` or an in-memory copy when unavailable. They can export a copy. Logging in loads independent account data and never uploads the guest copy. Xilizhuang and campus retain their own visitor flows.

The Agent architecture lab opts into `data-guest="memory"` for notes and mastery flags on the current page. It never writes guest notes to browser storage. Reference chapters allow reading without a session. Signed-in notes and reading progress use the original account-scoped state. Evening and other private tools still require sign-in.

Limits: 200 keys per module, 200 characters per key, string values only, 512 KiB per value, 2 MiB serialized values per module, 25 MiB per nonempty attachment. The Vercel upload control caps files at 4 MiB to leave room for the multipart form within the [request limit](https://vercel.com/docs/functions/limitations#request-body-size). Sites retains 25 MiB. Request bodies are read with byte caps even if Content-Length is absent. JSON metadata adds an 8 KiB allowance; multipart overhead adds a 1 MiB allowance.

Storage: `hub_states` and `hub_state_versions` use owner/module composite keys. D1 batch atomically archives the matching previous revision, performs a compare-and-swap write, and retains the latest 20 prior versions. `hub_files` stores metadata; objects use `hub/<encodedUserId>/<moduleId>/<uuid>` in the shared BUCKET. A metadata insertion failure triggers best-effort object cleanup; deletion removes object data before deleting its metadata so a failed deletion is retryable.

Run `node --test lib/hub/server.test.mjs` from the repository root. Tests execute the actual handlers against SQLite and an in-memory R2 adapter; they exercise anonymous/authenticated boundaries, account switch guards, origin restrictions, CAS conflicts, history retention, cross-user isolation, limits, backup/import behavior, safe attachment downloads/deletion and health checks. They do not make model, network or production storage calls.
