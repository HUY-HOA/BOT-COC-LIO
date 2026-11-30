# Notification chunking prototype

This branch contains a standalone, testable foundation for the BOT-COC-LIO notification no-loss repair.

- `reference/notification-chunking.mjs`: lossless line-boundary chunking with explicit fail-closed behavior.
- `reference/notification-outbox-parts.mjs`: persisted part cursor state transitions.
- `tests/*.test.mjs`: regression tests for content preservation and restart/retry behavior.
- `reference/notification-outbox-integration.md`: exact integration points and production safety gates.

Run:

```sh
node --test tests/*.test.mjs
```

This branch is not wired into Worker v298. It does not change or deploy the live bot.
