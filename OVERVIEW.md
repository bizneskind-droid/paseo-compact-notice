Compact Notice adds a quiet divider to the agent timeline and sends a Paseo notification when context compaction finishes.

When a turn finishes with a manual `/compact` command or a provider compaction item, the daemon hook appends a `Compact completed` (or `Auto-compact completed` / `Compact failed`) divider to that agent's timeline and triggers a Paseo notification. On the client, a timeline transformer hides the completed `/compact` user message so only the divider remains in the chat.

This is especially useful with ACP providers such as Antigravity, where `/compact` runs as a normal turn and does not emit a native compaction marker in the timeline.

## Requirements

- Paseo 0.22.0 or later.
- No external tools, accounts, tokens, or configuration required.

## Data access and limits

- Reads the last turn of non-background agent timelines on the local Paseo daemon to detect `/compact` commands or compaction items.
- Sends no data to external services; all timeline items and notifications stay within Paseo.
- Desktop and web clients suppress notifications automatically while the agent chat is focused.
