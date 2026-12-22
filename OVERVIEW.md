Compact Notice adds a quiet divider to the agent timeline and sends a Paseo notification when context compaction finishes.

When a turn finishes with a manual `/compact` or `/compress` command, or a provider compaction item, the daemon hook appends a matching divider (`Compact completed` / `Compress completed` / `Auto-compact completed` / `Compact failed` / `Compress failed`) to that agent's timeline and triggers a Paseo notification. On the client, a timeline transformer hides the completed `/compact` or `/compress` user message so only the divider remains in the chat.

This is especially useful with ACP/CLI providers such as Antigravity, Gemini CLI, and Hermes, where `/compact` or `/compress` runs as a normal turn and does not emit a native compaction marker in the timeline.

## Requirements

- Paseo 0.22.0 or later.
- No external tools, accounts, tokens, or configuration required.

## Data access and limits

- Reads the last turn of non-background agent timelines on the local Paseo daemon to detect `/compact` or `/compress` commands and compaction items.
- Sends no data to external services; all timeline items and notifications stay within Paseo.
- Desktop and web clients suppress notifications automatically while the agent chat is focused.
