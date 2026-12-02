# Surface subscriptions — 02.12.2026

Every Flex calls Async and Popup adapters even when neither is configured.
Their unconditional Surface reads subscribed otherwise inert hosts to every
hide/reveal, causing broad context renders through retained screen trees.

Surface owns optional admission through useSurfaceActive(enabled = true).
The disabled path returns true without reading context; React 19 use(Context)
admits the current context on a later enabled render. Existing default consumers
retain the same subscription and lifecycle. Async passes its existing enabled
flag. Popup admits from resolved supplied input, before activity filtering:
using activity-filtered options would unsubscribe hidden configured popups
and prevent their recovery on reveal.
Action invocation likewise admits only when an action exists. No-action Buttons
must not subscribe; an action added while hidden reads the current suspension
before it can invoke, and an existing configured action continues to track reveal.

Regression: tests/Surface/integration/Subscriptions.test.tsx uses an actual
stable nested Flex subtree with Profiler and preserved draft DOM, together with
configured Async/Popup probes. It checks hidden admission, current context,
Action blocking/recovery and actual no-action Button commits,
hide/reveal recovery, release after disabling and unmount cleanup. Existing
Async Presence tests retain focus and ready-content guarantees. This source
mechanism and its focused tests do not establish browser navigation latency;
actual build and warmed browser timings remain separate acceptance.
