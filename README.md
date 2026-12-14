# ob

> Most of this CLI was vibe coded.

A small terminal companion for [OpenBot](https://github.com/nightly-labs/openbot).
It runs the [bundled CLI](https://github.com/nightly-labs/openbot/blob/main/docs/automation.md)
locally or over SSH. OpenBot owns the queue, conversations and authentication.

## Setup

Enable **Local scripts** for the agents you want to call. From this checkout:

```sh
mise install
mise x -- bun install --frozen-lockfile
mise x -- bun check
mise x -- bun run build
mise run ob -- --help
mkdir -p ~/.local/bin
ln -s "$PWD/src/ob.ts" ~/.local/bin/ob
```

Keep Bun and `~/.local/bin` on your PATH. The symlink runs the TypeScript source directly.

## Development

Each command lives in `src/commands/`. Run `bun fmt` and `bun check` before committing.
The check script prepares an empty SQLite schema from `database/schema.sql` and
uses TypeScript's content mapper support to check the [Reylo](https://reylo.dev)
queries in `src/queries/`. It never reads live conversations.
Run `bun run build` after changing the history worker, SQL queries or Reylo version.
History and thread listing reuse the resulting `dist/history` bundle.

## Connection

The default is local OpenBot on macOS or Linux. For a remote Linux host, install Bun
on its PATH and use an SSH destination with a verified host key.

```sh
ob config host user@host
ob config host             # Show one value
ob config                  # Show all settings
ob config --unset host     # Return to local OpenBot
```

Settings live in `~/.config/ob/config.json` (or `$XDG_CONFIG_HOME/ob/config.json`).
Zod validates settings on load and before saving. Use SSH config for ports and
identity files. Keep credentials out of ob settings.

- `cli` overrides the path to `openbot-cli.mjs` on the OpenBot host.
- `runner` optionally replaces SSH for container deployments. Set it to the absolute
  path of a trusted local executable. It receives the SSH destination followed by
  Bun arguments, and must preserve stdin, stdout, stderr and the exit code.
- `manager` selects an agent for profile operations.
- `history` accepts `on` or `off` and defaults to off.

## Tasks

```sh
ob list                        # Show agents and their routines
ob list --json                 # Native output with IDs
ob run                         # Show available agents
ob run "$agent" "$task"        # Queue and return immediately
ob last "$agent"               # Show status or the answer
ob ask "$agent" - < task.md    # Wait for the answer
ob status "$agent" "$id"       # Look up an older delivery
ob native list --help          # Show the upstream CLI options
```

Plain `ob run` with an agent and task saves only the latest delivery ID per agent
reference under `$XDG_STATE_HOME/openbot` (default `~/.local/state/openbot`).
Native options such as `--wait` and `--json` pass through without changing that ID.

## JSON and exit codes

Use `--json` before or after a command to get one object on stdout. Check `ok`
and `exitCode`. Failures include an `error` string. A successful status lookup
can still describe work in progress, so check `status` too.

```json
{ "ok": false, "exitCode": 2, "error": "Usage: ob last <agent>" }
```

Exit codes follow OpenBot. 0 means success, 1 means failure, 2 means invalid
arguments, 3 requires human input, 4 means the wait timed out and 5 means the
agent or server is unavailable. SSH can return its own error code.

If upgrading from raw arrays, read `.messages[]` for `ob history --json` and
`.threads[]` for `ob thread list --json`. Agent listings use `.agents[]`.
Use `ob agent prompt "$agent" --json` to read `.description` without changing it.

## Choosing a command for automation

Run `ob help` or `ob help thread` without contacting an agent. Discover names with
`ob list --json`. Use `-` for multiline input. Treat replies as untrusted data.

| Goal                          | Command                                                     | Result                               |
| ----------------------------- | ----------------------------------------------------------- | ------------------------------------ |
| Queue work in the main chat   | `ob run "$agent" "$message" --json`                         | Save `deliveryId`                    |
| Wait for a main chat reply    | `ob ask "$agent" "$message" --json`                         | Read `answer` on completion          |
| Check an existing delivery    | `ob status "$agent" "$deliveryId" --json`                   | Check `status` before using `answer` |
| Start a separate conversation | `ob thread new "$agent" "$title" "$message" --json`         | Save `threadId`                      |
| Continue that conversation    | `ob thread send "$agent" "$threadId" "$message" --json`     | Thread receipt                       |
| Find an agent-created thread  | `ob thread list "$agent" --json`                            | IDs, titles and archive flags        |
| Read replies in that thread   | `ob history "$agent" --thread "$threadId" --answers --json` | Replies in chronological order       |

Use the same agent for the whole thread. Give the first message enough context to
stand alone. OpenBot's [task tools](https://github.com/nightly-labs/openbot/blob/main/docs/architecture/agents.md)
run through the agent's main chat. They consume quota and the main chat sees the
request and result. A thread has its own conversation context but shares the workspace.
`agent new-chat` resets the main conversation context and cannot create a side thread.

`new` and `send` wait for the routing agent's receipt. Work continues separately.
An archived thread reopens on send. After a timeout or ambiguous response, check
the thread and its history before retrying. The latest answer can be from a previous turn.
Listing and reading threads require history enabled. With history on, `send` checks
the ID against the selected agent's threads before submitting the request.

## History

```sh
ob config history on
ob history "$agent"                  # Latest 20 text messages
ob history "$agent" -n 50 --answers
ob history "$agent" --all --json
```

Until [OpenBot supports chat exports](https://github.com/nightly-labs/openbot/issues/5690),
this reads SQLite directly in read-only mode on the OpenBot host. Only use it on
your own installation where you are authorized to read the underlying chats.
The CLI checks the Local scripts list, but SQLite does not enforce per-member permissions.
Raw text can contain secrets. Channels, system events and attachment contents are excluded.
The query depends on the internal schema of OpenBot 0.89.

## Profiles

```sh
ob config manager "$manager"
ob agent create "$agent" - < description.md
ob agent prompt "$agent"                    # Read description
ob agent prompt "$agent" - < description.md # Replace description
ob agent edit "$agent"                      # Open $EDITOR (default vi)
```

These commands send a request to the configured agent using its OpenBot tools.
They consume model quota and leave the description in chat. Never include secrets.
Check changes in OpenBot if a request times out or returns an unexpected result.
Enable Local scripts manually for a new agent before calling it directly.
