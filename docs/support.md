# Support matrix and evidence

This document is the compatibility contract for `opencode-providers-usage`. It is
checked by `tests/integration/security.test.ts`: every adapter capability must
appear in the machine-checked declarations table, and a stale or missing row
fails CI.

## Baseline

| Item | Value |
| --- | --- |
| Validation history | Historical validation: OpenCode `2.1.4` (V2 plugin, RPC, and terminal APIs). It is not the current tested version. |
| Current tested versions | The current package SDK is `@opencode/plugin` `2.2.5`. The SDK build version is not host test evidence, and no real host smoke has been run for the `2.2.5` stack (`@opentui/core` and `@opentui/solid` `0.8.0`, `solid-js` `1.9.18`). The earlier clean TUI smoke on CLI `2.2.0` under the then-candidate `2.2.0` SDK and the synthetic smoke on the Desktop `2.2.1` server are historical; validation on `2.2.0`, `2.2.1` and `2.2.2` is historical and is not transferred to this build. OpenCode `2.1.4` hosts were not tested with this build. The owner-approved release target for CLI validation is `2.2.6`; it has no completed named-package host evidence yet. |
| Terminal | OpenCode V2 terminal (tested versions above) |
| OpenTUI | Current installed stack: `@opentui/core` and `@opentui/solid` `0.8.0`, `solid-js` `1.9.18`, `babel-preset-solid` `1.9.16`; peers require `@opentui/core` and `@opentui/solid` `>=0.8.0` and `solid-js` `>=1.9.18`. Source relies on the patched `seroval` range (`~1.6.11`) declared by `solid-js`; there is no `seroval` override. Historically, `@opentui/solid` `0.6.8` was retained because `0.7.0` changed glyph rounding in the Ollama credit bar (a behavior change visible in tests); that pin no longer applies. |
| Desktop GUI (experimental) | `./gui-experimental` is experimental. Built with SDK `@opencode/plugin` `2.2.5`; the historical smoke used a build with SDK `2.2.0` and ran only on OpenCode Desktop `2.2.1` (macOS arm64) with synthetic data (a stubbed Claude Code CLI and dummy providers without quota). No minimum Desktop version is recorded. Real provider quota on Desktop is not verified. Results are in [Desktop GUI smoke results](#desktop-gui-smoke-results); nothing about the Desktop GUI is verified beyond the PASS rows of that table. |
| Not supported | Web is not supported, V1 is not supported, and OpenCode forks are not supported |
| Development runtime | Bun `1.4.4` (pinned) |
| Validated platform | macOS, local shared server, file-backed Codex login |
| Claude Code usage (page, and sidebar for `claude-agent`) | Dedicated local CLI source; not a provider or adapter and outside the matrix and machine-checked declarations below. Collector verified on macOS arm64 with Claude Code CLI `2.1.308` only; full-page UI/RPC and the sidebar card are not live-verified in an OpenCode session. |
| Remote server | Not promised for v1; see [No remote or keychain promise](#no-remote-or-keychain-promise) |
| Quota source | Provider responses only; no local-token estimates, guessed allowances, inferred refills, or API-spending substitution |

## Desktop GUI smoke results

Recorded GUI bundle hashes are historical artifacts; a rebuilt candidate needs
fresh host checks.

Experimental. Run on 2026-10-29 against the actual built package (`npm pack` tarball of the working tree, installed with `--ignore-scripts`, loaded from an isolated global config) on OpenCode Desktop `2.2.1` (macOS arm64) with SDK `@opencode/plugin` `2.2.0`. All data is synthetic data: a stub `claude` that prints parser-supported `/usage` JSON (37% session, 64% week) and dummy providers served by a loopback canned model server. This is not real quota validation and not a real-provider or real-account test. Without authentication the product server reports "Quota unavailable" for the dummy providers. A harness-only GUI plugin created sessions and sent canned prompts. The Desktop rewrites the service PATH and appends the stub directory last, so `/usr/bin/security` and other system tools still exist on it; the product never calls them and no such call was observed, but helpers are not claimed to be excluded. Electron ran with `--use-mock-keychain`, an empty HOME and the Codex companion disabled. S1-S12 ran against the actual product server entry; S13 ran the actual product GUI bundle (byte-identical, SHA-256 `2153d427...b06f`) against a test-only fixture backend.

The earlier full synthetic smoke (S1-S13) ran on Desktop `2.2.1` with the previous GUI bundle. The final GUI bundle (SHA-256 `761e180f...`) was exercised only for the composer-model, new-session default, dashboard and Back flows, on Desktop `2.2.2`. The other scenarios were not rerun on `2.2.2`, and the final bundle did not run the full matrix on `2.2.1`.

| # | Scenario | Result | Note |
| --- | --- | --- | --- |
| S1 | Lazy first load: no provider-usage request before the panel is shown | PASS | 0 requests and 0 collector runs until the panel opened |
| S2 | Selected-model summary | PASS | follows the session's model |
| S3 | Dashboard, cards, Claude rules | PASS | Claude 37% / 64% from the stub (synthetic); model-specific week ignored |
| S4 | Dashboard Refresh | PASS | refresh requests and a new Claude collection |
| S5 | Back and focus | PASS | focus returns to the summary button |
| S6 | Summary line click by real hit-testing | PASS | CDP mouse click on a line opens the dashboard |
| S7 | Session switch, different models | PASS | each session shows its own provider; model switch updates it |
| S8 | Hide/show, zero hidden requests | PASS | 0 requests in 20 s hidden |
| S9 | Real 300000 ms idle refresh | PASS | real clock, no input; one refresh at +296 s, measured from a sample that started 4 s after the idle reset, so about 300000 ms in total |
| S10 | Two windows, different sessions | PASS | window X owns session B, window Y owns session A; with A hidden and B visible, a step in B refreshed only B and a step in hidden A caused 0 requests in either window |
| S11 | Model step on a live server drives a refresh | PASS | needs a quiet period (an attempt right after a plugin reload saw none, probably the 15 s request floor, unconfirmed) |
| S12 | Server stopped and restarted | PASS | panel recovered; a step after restart refreshed again |
| S13 | Old-contract backend (no `claudeCodeUsage`) | PASS (fixture backend) | test-only fixture, not a real older binary: same wire for list/get/refresh/updated; no Claude card, other cards and Refresh work, 0 collector runs |
| S14 | Real older OpenCode server binary | NOTRUN | none available; S13 is the only older-contract evidence |

An earlier same-session two-window attempt was inconclusive (the host seems to share panel layout for the same session); S10 supersedes it with different sessions.

Live evidence in this document was gathered on **2026-10-24** and is recorded
in [`docs/validation.md`](validation.md). The Claude Code print-command
observation is separate: it verified the live print-mode `/usage` command only,
on macOS arm64 with CLI `2.1.308`, and did not live-verify the plugin's
full-page UI or RPC path.

## Authentication and compatibility matrix

The rows below are the specification's matrix, with the ledger's legacy-window
clarification in the second row. "Supported" is never advertised for a provider
or auth method that is not named here.

| Provider / authentication | v1 behavior | Evidence level |
| --- | --- | --- |
| Ollama Cloud saved API key | Supported balance/refill retrieval using its existing connection; no extra key setup. | Live endpoint validated. |
| Ollama Cloud legacy session/weekly plan with API key | Parse reported legacy windows; clearly distinguish documentation/fixture coverage from live testing. Legacy windows render ONLY when the provider reports a duration; the documented legacy shape has no duration field, so a valid legacy response shows `partial` plus an unavailable section. No five-hour or seven-day window is assumed. | Official API schema; not live-validated. |
| Signed-in local Ollama cloud proxy | Unsupported in v1; installed endpoint absent. No automatic daemon upgrade or private-key extraction. | Local `404`; newer source only. |
| Purely local Ollama inference | Not applicable: no provider cloud allowance for that model. Never label this as unlimited. | Scope distinction. |
| OpenAI current ChatGPT token-sharing OAuth, companion explicitly opted out | Quota unavailable because the companion is disabled by configuration; explain the opt-out. | Live rejection and OpenAI maintainer statement. |
| Current token-sharing OAuth plus valid, file-backed, matching Codex companion login | Supported: the shared ChatGPT plan windows (with a reported "Limit reached" state) are the primary metric; current-app windows are the fallback when the plan read fails. Native inference login unchanged. | Live-validated combination. |
| Same combination, but missing/expired/mismatched companion login | Unavailable with the specific companion reason; no fallback to Codex totals, another app, or another saved account. | Required fail-closed behavior. |
| Keychain/encrypted Codex cache | Unsupported companion storage in v1. Never silently read a stale file that does not represent the configured active store. | Not live-validated. |
| OpenAI inference API key | Account/subscription quota reporting unsupported in v1. API spending/rate limits are not ChatGPT subscription allowance. | No implemented quota source. |
| Legacy Codex OAuth saved directly in OpenCode | Not independently implemented/validated in v1; do not confuse it with the supported external Codex companion source. | Separate future use case. |
| OpenCode Console device OAuth | Explicit quota unavailable: no validated quota API. | Connection verified, quota unverified. |
| Zen/Go inference API keys | Unsupported/unverified quota reporting; do not infer compatibility from Console OAuth. | No validated source. |
| Other providers / custom compatible endpoints | Unsupported until an explicit adapter and authentication/endpoint combination are validated. | No generic credential forwarding. |

### Claude Code local CLI source

Claude Code is deliberately outside the provider matrix above and the
machine-checked adapter declarations below. It is a dedicated local CLI source,
not a provider: it has no providerID, adapter capability, provider inventory
entry, or support matrix row. It feeds the full page's Claude Code card and the
sidebar card shown when the selected provider ID is exactly `claude-agent` (see
[Sidebar presentation](#sidebar-presentation)). A collection failure cannot
affect provider reads.

- The collector runs the explicit `/usage` local command of the already
  authenticated Claude Code CLI and uses that CLI's existing account. It does
  not accept a credential, token, account path, or endpoint. The `claude`
  executable must be installed and signed in on the server machine.
- Collection is fresh on every full-page open, on Ctrl+R, and on each
  `claude-agent` sidebar collection. It is never cached across opens, and it is
  independent of the connected-provider inventory. The sidebar holds only its
  last good reading, in memory, for the current sidebar session. Each collection
  attempt is abandoned after 35 seconds.
- Only the current session and current week percentages and reset times are
  returned. Model-specific windows are ignored. On the page, the card is hidden
  while collecting and after every failure, including a missing or unauthenticated
  CLI, timeout, oversized or malformed output, unsupported platform, or a server
  without the Claude Code usage RPC. The sidebar card instead keeps its last good
  reading while one of its windows has not reset and shows `Usage unavailable`
  only when no current reading remains.
- The process launches in the operating system's home directory rather than the
  OpenCode project directory, so project-level Claude settings and hooks are not
  discovered. User/home-level Claude Code settings and hooks may still run. The
  normal command path is used instead of `--bare`, which would skip hooks but
  stop using the CLI's logged-in account. No model prompt is sent.
- Platform limitations: only platforms with POSIX process-group semantics are
  supported; other platforms fail closed. The page hides its card, and the
  sidebar falls back to `Usage unavailable` once no current reading remains. An
  unavailable absolute home directory has the same effect. Collection is
  bounded to 30 seconds and 1 MiB of output per process. The page and the
  sidebar do not coordinate, so at most two processes can overlap briefly.
- Verification: the collector was verified only on macOS arm64 with Claude Code
  CLI `2.1.308`. The live print-mode `/usage` command was independently
  verified. Other CLI versions and platforms are unverified, and the full-page
  UI/RPC integration was not live-verified; those paths rely on synthetic page,
  RPC, and parser tests. The sidebar card was tested only with a fake host and
  stubbed RPC and has not been verified in a live OpenCode session with a real
  `claude-agent` selection. This source is outside the provider evidence levels
  above.

### Evidence levels

- **live-validated** — the exact provider/auth combination was exercised against
  the real endpoint on 2026-10-24, with only sanitized status/scopes/values
  recorded (no identifiers, tokens, account IDs, or personal quota snapshots).
- **documented-only** — implemented from the provider's official schema or
  public documentation and covered by synthetic fixtures, but not observed
  against a live account.
- **unverified** — no validated quota source exists for this combination. It is
  declared unsupported so the UI can explain the gap instead of guessing.

### Live versus fixture-only evidence

| Behavior | Evidence |
| --- | --- |
| Ollama Cloud balance/refill (existing saved key) | Live `200` on 2026-10-24; synthetic decimal/refill fixtures in `tests/providers/ollama.test.ts`. |
| Ollama legacy session/weekly windows | Documentation/fixture-only. The documented shape has no duration, so the adapter reports a `partial` read with an unavailable section when no duration is present. |
| OpenAI token-sharing without companion consent | Live `401`/`no_matching_rule` on both quota routes on 2026-10-24; synthetic fixtures pin the `companion_disabled` path. |
| Codex companion app match then shared plan | Live `200` on both routes and exactly one matching app registration on 2026-10-24; synthetic fixtures pin match, mismatch, pagination, and window validation. |
| Missing/expired/mismatched companion login | Synthetic fixtures only. The committed tests never touch a real Codex sign-in. |
| OpenCode Console, Zen/Go, OpenAI inference keys, local Ollama proxy, keychain | No validated quota source; explicit unsupported/not-applicable declarations. |

## Machine-checked adapter declarations

This table is parsed by `support_matrix_covers_every_registered_capability`. The
`Match` column is the exact registry selector (`providerID:<id>` and/or
`integrationID:<id>`). `Reason codes` lists the frozen public reasons this
combination can produce; every code must be in `QUOTA_REASON_CODES`.

| Adapter | Capability | Match | Auth method | Support | Evidence | Reason codes |
| --- | --- | --- | --- | --- | --- | --- |
| `ollama-balance` | Ollama Cloud | `integrationID:ollama-cloud` | `key` | `supported` | `live-validated` | `no_validated_quota_source`, `unsupported_auth_method`, `rate_limited`, `timeout`, `network_error`, `invalid_response` |
| `ollama-balance` | Ollama Cloud legacy session/weekly plan | `integrationID:ollama-cloud` | `key` | `supported` | `documented-only` | `no_validated_quota_source`, `unsupported_auth_method`, `rate_limited`, `timeout`, `network_error`, `invalid_response` |
| `openai-companion` | OpenAI ChatGPT | `integrationID:openai` | `oauth` | `requires-companion` | `live-validated` | `companion_disabled`, `companion_missing`, `companion_expired`, `unsupported_companion_storage`, `invalid_companion`, `app_registration_mismatch`, `invalid_native_registration`, `unsupported_auth_method`, `rate_limited`, `timeout`, `network_error`, `invalid_response` |
| `openai-companion` | OpenAI ChatGPT token-sharing without companion consent | `integrationID:openai` | `oauth` | `unsupported` | `live-validated` | `companion_disabled` |
| `openai-companion` | OpenCode Console | `integrationID:opencode` | `oauth` | `unsupported` | `unverified` | `no_validated_quota_source` |
| `openai-companion` | OpenCode Zen and Go API keys | `integrationID:opencode` | `key` | `unsupported` | `unverified` | `no_validated_quota_source` |
| `openai-companion` | OpenAI inference API key | `integrationID:openai` | `key` | `unsupported` | `documented-only` | `no_validated_quota_source` |

## Codex companion (on by default)

Companion access is **on by default** and reads the existing server-side
login. A literal `enabled: false` opts out. Configuration is read from the
server plugin options:

```jsonc
{
  "codexCompanion": {
    "enabled": false,
    "home": "/path/to/codex-home"
  }
}
```

- `enabled` is on unless it is literally `false`; set `enabled: false` to opt
  out, which produces `companion_disabled` without touching disk.
- `home` is an optional **trusted server-side** directory. When omitted, the
  reader uses `CODEX_HOME`, then `~/.codex`. The TUI cannot supply this value
  through RPC.
- The reader supports **file-backed** Codex storage only. Explicit keychain,
  encrypted, ephemeral, or ambiguous storage is rejected with
  `unsupported_companion_storage`; it never searches another store for a
  leftover `auth.json`.
- The reader is read-only. It never uses the refresh token, starts a login,
  rotates tokens, modifies Codex's configuration, or writes its credential
  store.
- Credentials are reread on every resolve/read/currentness check so Codex's own
  renewal or an account change is observed without copying credentials into
  plugin storage.
- On OpenCode 2.1.4 the active OpenAI OAuth credential is stored in
  `opencode.db`. The plugin resolves it through the host APIs
  (`integration.connection.active` then `connection.resolve`). The
  file-backed `auth.json` entry remains the documented fallback for hosts where
  that file is the credential store.
- The absent-setting default (treating storage as file-backed when
  `config.toml` is absent or omits `cli_auth_credentials_store`) follows Codex's
  documented default for the versions this reader targets. It was
  live-validated against the installed Codex `0.150.1` on 2026-10-24
  (`config.toml` omitted the setting, the reader applied the file default, and
  the file-backed login was accepted by both live quota routes). That is a
  single-machine observation, so the evidence level here stays documented-only
  with that caveat; revalidate whenever the installed Codex version changes.

## Native sign-in preservation

Enabling the companion does **not** replace, refresh, or invalidate OpenCode's
current `openai` / `chatgpt-token-sharing` inference connection. The native
token-sharing bearer is never sent to `chatgpt.com`; both companion quota GETs
use only the companion access token and its existing `ChatGPT-Account-Id`.
OpenCode continues to use its own sign-in for inference.

## Expired and unavailable companion credentials

An expired or unusable companion credential is an explicit unavailable state.
The user renews that login through Codex, then refreshes. The plugin never
attempts renewal. The exact user-facing copy is pinned in
`src/ui/format.ts` and repeated below.

## Unavailable states and exact reason codes

The `state` field is authoritative; `reason` adds detail. In particular,
`no_validated_quota_source` has two meanings:

- with state `unsupported`: this provider/auth method was **never claimed** by
  any validated source;
- with state `unavailable`: the last result **expired or has not completed**, so
  no current validated quota exists.

`auth-required` with reason `unsupported_auth_method` means **the credentials
were rejected, invalid, or expired**. It does not mean the authentication
method itself is unsupported. Re-authenticate through `/connect`, then refresh.

| State / reason | Exact user-facing copy (from `src/ui/format.ts`) |
| --- | --- |
| state `unsupported` | Quota unavailable: no quota source is validated for this provider. |
| state `not-applicable` | Quota not applicable: this provider has no cloud quota to report. |
| state `unavailable`, reason `no_validated_quota_source` | Quota unavailable: no current validated quota. The last result expired or has not completed. Refresh to try again. |
| state `auth-required`, reason `companion_expired` | Quota unavailable: sign in with the ChatGPT/Codex app on this machine (using the same account), then refresh. |
| state `auth-required` or `unavailable`, reason `companion_disabled` | Quota unavailable: the Codex companion is turned off in this OpenCode configuration. Remove the codexCompanion opt-out to read the existing ChatGPT/Codex login. |
| state `auth-required`, reason `unsupported_auth_method` | Quota unavailable: credentials were rejected, invalid, or expired. Re-authenticate via `/connect`, then refresh. |
| `companion_missing` | Quota unavailable: sign in with the ChatGPT/Codex app on this machine (using the same account), then refresh. |
| `unsupported_companion_storage` | Quota unavailable: the ChatGPT/Codex login on this machine uses a storage mode this plugin does not support. Use the file-backed Codex login, then refresh. |
| `invalid_companion` | Quota unavailable: sign in with the ChatGPT/Codex app on this machine (using the same account), then refresh. |
| `app_registration_mismatch` | Quota unavailable: sign in with the ChatGPT/Codex app on this machine (using the same account), then refresh. |
| `invalid_native_registration` | Quota unavailable: the current OpenCode OpenAI sign-in could not be matched. Re-authenticate via `/connect`, then refresh. |
| `rate_limited` | Quota unavailable: the provider rate limit is active. Try again after the retry window. |
| `timeout` | Quota unavailable: the provider request timed out. Refresh to try again. |
| `network_error` | Quota unavailable: the provider could not be reached. Refresh to try again. |
| `invalid_response` | Quota unavailable: the provider returned an unusable response. Refresh to try again. |
| unrecognized reason | Quota unavailable: the provider could not be queried. Refresh to try again. |

The sidebar provider card and the usage-page provider card never render the `unsupported`
explanation as a second line. For that purely informational state both show
only the plain status line `Quota unavailable`; every other state keeps the copy
above because it carries actionable guidance.

Reason-specific copy is applied before the generic `auth-required` fallback.
In particular, a rejected OpenAI `401`/`403` that is not attributable to
companion expiry is reported as state `auth-required` with reason
`invalid_response`, so the `invalid_response` row above is displayed. The
frozen reason vocabulary has no separate "credentials rejected" code; the
`unsupported_auth_method` row is the explicit rejected-credentials case used by
the Ollama adapter.

## Freshness and request behavior

| Behavior | Value |
| --- | --- |
| Ordinary activity freshness threshold | `60_000` ms since last full success; initial sidebar activation loads once (ordinary providers only) |
| `claude-agent` sidebar collection | Starts on every (re)selection; input, terminal focus, route/session change, model change and model-step start only if `60_000` ms have passed since the previous attempt started (failed attempts count); a model step ending or failing collects after `15_000` ms, with one deferred run when the step ends inside that floor; collections never overlap; a pending retry (5 s, 15 s, 30 s, then every 60 s; the first two failures under 1 s retry after 1 s and 2 s instead) is not shortened by a step end; each attempt abandoned after 35 s, also by wall clock on the next trigger |
| Automatic successful-read polling | None for ordinary providers; the `claude-agent` sidebar polls every `300_000` ms while selected |
| Minimum spacing between request starts for one provider/account | `15_000` ms |
| Claude completion floor | `15_000` ms since the previous attempt started |
| Claude idle poll | `300_000` ms while the `claude-agent` card is selected |
| Request timeout | `10_000` ms |
| Maximum snapshot age treated as current | `90_000` ms, or earlier at a reset boundary or companion-token expiry |
| Transient-failure retries | Every `60_000` ms through the first three minutes, then capped backoff up to `300_000` ms; provider `Retry-After` wins when longer |
| Automatic retry | Only transient failures; unsupported, auth, matching, and companion errors do not loop |
| Idle server-side unwatch | After the last RPC read is older than `300_000` ms, checked every `60_000` ms; active recovery keeps its push watch |
| Sidebar stale indicator | `Data might be stale` only at age > `1_800_000` ms AND continuous failure >= `180_000` ms |
| RPC contract | Version **2** only; server/TUI must be reloaded together |
| Cross-process deduplication | **Not promised**; each OpenCode server process owns its own coordinator and may request the same quota |

A provider is watched when an RPC consumer first reads it. Successful reads
schedule no network timer. Without the server-side idle cleanup, a watcher
remains active until the plugin unloads because RPC has no unwatch method.
Keyboard input, terminal focus, route/session changes,
and model selection refresh old/missing data; completed/failed model steps refresh
their actual provider, using public event attribution or the assistant-message
cache (unattributed completions are skipped). Bursts share a throttle and trailing
completion request; input is observed without consuming it or reading key contents.
This paragraph describes ordinary providers. The `claude-agent` card follows its
own collection rule in [Sidebar presentation](#sidebar-presentation).

The server alone owns recovery retries, including with zero listeners and after
interaction stops. The idle sweep skips active recovery to keep pushes alive;
neither retries nor pushes renew the RPC idle clock. Once recovery ends, ordinary
five-minute watch cleanup applies. A later RPC read re-watches the provider.
Providers never read are never resolved; non-retryable authentication, unsupported,
matching, and companion failures do not automatically loop.
Stopping non-auth retries does not reset continuous failure timing; retained old
figures can still qualify for the stale indicator until success or invalidation.
Auth rejection in any scope clears history and stops recovery, including when
another scope succeeded in the same partial response.

Only the sidebar may use the sanitized last **fully successful** snapshot.
Failures and partial reads do not replace that coherent history or restart the
failure clock. Idle expiry alone never warns. The local stale-indicator deadline
is display-only, and full recovery clears it. Account/credential identity changes,
explicit invalidation, rejected successful-response currentness, and auth rejection
clear history immediately; historical data never becomes a current `available`
observation. History is runtime-only, not persisted across restart, and reset times
never imply replenishment. The usage page retains strict current-state
validation and never renders historical figures as current. V2 sources without
optional presentation metadata retain strict sidebar behavior too.
The detailed page owns a display-only currentness deadline, so its figures expire
even without another RPC or push. Coordinator-backed custom RPC sources must
provide the atomic `snapshot` hook: attaching a later revision to an earlier
read could otherwise resurrect another identity's quota during a switch.

## Security boundary

The adapter-owned transport allowlist is authoritative. A request may only use
these exact origin/path pairs; redirects are rejected, URLs with credentials,
query strings, or fragments are rejected, and response bodies are bounded to
1 MiB.

| Origin | Allowed paths |
| --- | --- |
| `https://ollama.com` | `/api/balance` |
| `https://chatgpt.com` | `/backend-api/wham/usage`, `/backend-api/wham/usage/chatpass/apps` |

- Only the server reads credentials. The TUI cannot supply a credential path or
  bearer token through plugin RPC; `get`/`refresh` accept exactly
  `{ providerID }` and `list` accepts no fields.
- Credential values, raw JWTs, account identifiers, emails, credential-file
  contents, and raw provider payloads never cross RPC or logs. RPC outputs are
  validated against the strict public `QuotaRead` allowlist, which rejects
  extra fields.
- No inference requests, browser-cookie access, website scraping, telemetry, or
  billing mutations are performed.
- Request failures are reduced to allowlisted reason codes; the original
  exception text, response body, and request are dropped.

## No remote or keychain promise

V1 makes no remote-server compatibility promise. A remote TUI must never upload
its own Codex cache or select arbitrary file paths. Companion consent is
server-specific, and credentials are read on the server.

Keychain, encrypted, ephemeral, and other non-file Codex stores are explicitly
unsupported in v1. The plugin never invokes Keychain, triggers an authorization
prompt, or silently reads a stale file for another storage backend.

## Out of scope

Model usage, cost, speed, historical charts, alerts, automatic provider
switching, and purchasing credits are out of scope. Their future data sources
must remain independent capabilities, never guessed quota inputs.

## Sidebar presentation

The sidebar appends one compact quota card to the `sidebar.footer` slot for the
prompt's currently selected provider. The exception is `claude-agent`: see
[Claude Code sidebar card](#claude-code-sidebar-card) below.

- The card title is the host provider display name resolved by providerID from
  the host registry (for example `OpenAI` or `Ollama Cloud`) in the base color.
  If the registry has no entry and only the raw providerID is available, the
  card falls back to the declared summary name. Row labels, values, and detail
  text below the title are muted; the used bar fill is the one bright element.
- Window rows use duration-only labels (`5h`, `7d`) and the same compact bar:
  used (`━`, base color) versus remaining (`─`, muted), the used percentage,
  then an inline `· resets 8h` countdown. Rows sort by duration ascending
  (`5h` before `7d`); equal durations keep source order and de-dup suffixes.
  An available `shared-plan` section is the primary metric: it renders first
  and the app-scope sections (rows and failures) are suppressed. When no
  shared-plan section is available, app-scope rows render as the fallback
  alongside the plan failure status. A plan whose reported
  `rate_limit.limit_reached` is true (or `allowed` is false) gets a
  `Limit reached` error status row before its windows; exhaustion is never
  inferred from percentages. Reported `remainingPercent` is inverted to used
  percent and keeps the percentage thresholds; `usedPercent`-only input uses
  the same thresholds on the reported used percent (warning from 80, error at
  100) without inferring a remaining percentage; no reported percentage keeps
  the muted `Unknown (not reported)` fallback without a bar.
- Included credits with a positive reported allowance render one compact bar
  row followed by one stat row. The bar row shows used (`━`, base color) versus
  remaining (`─`, muted), then the used percentage and an inline
  `· resets 25d 15h` countdown derived only from the reported reset timestamp
  (two units: days/hours, hours/minutes, then minutes or seconds; past resets
  read `resets now`). Only the percentage carries a threshold tone: 100% used
  keeps the error tone and at least 80% used keeps the warning tone; below that
  it stays muted. The stat row reads `$25.27 / $60.00 used` on the left and,
  when reported, `+$4.27 credits` on the right. The purchased pool is folded
  into that right cell and the derived total pool is intentionally omitted.
  Used is derived only as `allowance − remaining`. Without a positive allowance
  the actual money remaining is shown and no bar or used figure is invented;
  the existing purchased/total pair rendering stays in that fallback.
- Without coherent history every unavailable section keeps its exact recovery
  copy/retry delay and expired sections hide their figures. With server
  history, the sidebar retains those complete figures and optionally appends
  one muted `Data might be stale` line at both thresholds.
- The whole card is a click target for the existing `provider-usage` route.

### Claude Code sidebar card

- Shown only when the selected provider ID is exactly `claude-agent`. While it is
  selected, the sidebar shows only this card and makes no generic provider quota
  read for that ID.
- The card header is `Claude Code`. Its body uses the same 5h and 7d rows (no Session/Week labels),
  percentages and reset countdowns as the page's Claude Code card, from the same
  local-CLI collection (see [Claude Code local CLI source](#claude-code-local-cli-source)).
  It adds no data and reads no credentials, and it still returns only two
  percentages and two reset instants.
- Collection starts whenever `claude-agent` becomes selected, including every
  re-selection, and the card shows `Checking quota…` under its header until the
  first result. Later keyboard input, terminal focus, route/session change,
  model change and model-step start collect only if at least 60 seconds have
  passed since the previous attempt started, failed attempts included. At most
  one collection runs at a time. Previous figures stay visible while a refresh
  runs.
- A model step ending or failing collects once at least 15 seconds have passed
  since the previous attempt started. Inside that window one deferred collection
  runs when the 15-second mark is reached, so the last step of a burst is
  counted. Collections never overlap an in-flight attempt.
- While a failed collection waits on its retry (1/2 s quick, then 5/15/30/60 s),
  step ends do not shorten the delay.
- While the card is selected and nothing else collects, one collection runs every
  5 minutes (`300_000` ms), measured from the start of the previous attempt. Each
  selected TUI spawns its own `claude -p /usage`; there is no cross-process
  deduplication, so cost scales with the number of open TUIs. The poll stops when
  the card is deselected.
- Reset countdowns repaint on a display timer without collecting again. When
  every window of the displayed reading has reset, the card refreshes once, still
  subject to the 60-second floor.
- On failure (missing or signed-out CLI, timeout, unsupported platform, or a
  server without the Claude Code usage RPC) the card keeps its last good reading
  while at least one quota window has not reset. Only when no current reading
  remains does it keep its header and show one muted `Usage unavailable` line
  with no error detail.
- While the card is the active selection, a failed or hung collection is retried
  after 5 s, 15 s and 30 s, then every 60 s. The first two failures that return
  in under 1 s (the CLI never ran, typically a plugin reload after idle) retry
  after 1 s and 2 s instead and do not advance that sequence. Retries stop on
  success or when the card is deselected, and each attempt is abandoned after
  35 s, including by wall clock on the next trigger or step end after a sleep.
- Clicking the card opens the full usage page, like other sidebar cards.
- Each collection may run user/home-level Claude Code hooks, as described in
  [Claude Code local CLI source](#claude-code-local-cli-source).
- The experimental Desktop GUI shows the same card in its summary for
  `claude-agent`, under the same header, with the same rows and copy, and the
  same collection rules. Its triggers are input, focus, model change within
  `claude-agent` and step start, all under the 60-second floor; step ends use the
  15-second floor with one deferred run, and a 5-minute poll runs while the card
  is selected. The summary makes no generic quota read for that ID. Clicking it
  opens the dashboard. This is covered by unit tests only; it is not verified on
  a real Desktop host.

## Usage page presentation

The `/usage` page renders one framed, padded card per connected provider and,
when its CLI collection succeeds, a separate Claude Code card. Each
provider card body is exactly the sidebar widget for that provider: same header
name, rows, tones, duration labels, and countdown resets. The page adds no
rows of its own; configured caps and the derived total pool stay hidden, and
shared-plan windows (with their `Limit reached` row) show exactly as the compact
sidebar shows them. The Claude Code
card is not a provider card: it uses the same rows and tones under its own
identity. On this page it is hidden while collecting and on failure; the
`claude-agent` sidebar card is separate, keeps its last good reading while a
window has not reset, and shows `Usage unavailable` only when none remains
(see [Claude Code sidebar card](#claude-code-sidebar-card)). Ctrl+R starts a new
collection independently of the provider loop.

Two quota cards share a row when the terminal is wide enough and stack when
narrow; a card that cannot share a row spans the full width. Page content is
bounded on very wide terminals, and short terminals scroll the whole page
instead of clipping cards. Cards contain no badges, support/evidence,
auth-method, auth-source, per-metric-detail, update-age, or footnote rows. An
unsupported card is only the provider name plus `Quota unavailable`. A missing
read shows `Not loaded yet. Refresh to load.` Expired sections are revalidated
before rendering, so they become per-scope unavailable explanations rather
than yesterday's figures. Footer hints are `esc` back and `ctrl+r` refresh.
