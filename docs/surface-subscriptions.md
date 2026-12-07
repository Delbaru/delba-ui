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
Action invocation reads a private stable capability of the same Surface owner.
Neither no-action nor idle onClick Buttons subscribe to activity broadcasts.
SurfaceScope commits admission activity and lifetime in insertion phase, without
scheduling React updates, before descendant layout effects can invoke commands.
Abandoned renders never change admission. Reactive Async/Popup/Form mechanisms
retain the boolean Surface context and their existing recovery subscriptions.

Every invocation checks the committed capability; ordinary onClick callbacks,
saved invocation functions and portal children cannot start while hidden.
Nested scopes preserve active/visible inheritance and inherit=false. Unmount
retires the capability. Pending tickets, cancellation requests, session epochs
and settlement delivery remain owned by the existing invocation controller;
hide/reveal neither cancels commands nor releases admission early.

Regression: tests/Surface/integration/Subscriptions.test.tsx uses an actual
stable nested Flex subtree with Profiler and preserved draft DOM, together with
configured Async/Popup probes. It checks hidden admission, current context,
Action blocking/recovery and actual no-action Button commits,
hide/reveal recovery, release after disabling and unmount cleanup. Existing
Async Presence tests retain focus and ready-content guarantees. This source
mechanism and its focused tests do not establish browser navigation latency;
actual build and warmed browser timings remain separate acceptance.

`tests/Surface/integration/ActionAdmission.test.tsx` adds actual idle Button host
commit counts, hidden saved invocation from normal/portal child layout effects,
ordinary async onClick pending, nested/independent scope admission, cancellation,
session change and unmount, with and without StrictMode. These new source cases
have not yet been executed; they do not establish a navigation timing result.
