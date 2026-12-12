# Architecture

## Current demonstrator

```text
Browser
├── React UI (src/App.tsx)
│   ├── Workspace views and input forms
│   ├── Guided, scripted scenario outcomes
│   └── React state for the current interaction
├── Deterministic demo engine (src/agentEngine.ts)
│   ├── Ordered keyword rules -> Analysis
│   ├── Typed request and audit-event shapes
│   └── localStorage serialization helpers
└── localStorage
    └── Request queue only; scoped to this browser and origin
```

`analyzeRequest` is the only free-text classifier. It normalizes case and checks a fixed sequence of regular expressions. The first matching rule wins. The response includes a label, confidence-like demo score, rationale, question and next action. Those scores are illustrative, not statistically calibrated probabilities.

The five guided outcomes are deliberately explicit fixtures in `App.tsx`, not inferred model answers. This makes the assignment's required behaviors repeatable and makes it possible to explain exactly why a scenario displays a result. It also means the scenario path is not a general-purpose autonomous investigator.

## Request data flow

1. The user submits text in the modal.
2. `submitNewRequest` trims and validates it, calls `analyzeRequest`, creates a typed request and selects it.
3. React updates the page from component state; an effect serializes the request array to local storage.
4. The user can add context. `submitResponse` appends it to the request text and runs classification again.
5. `runInvestigation` either selects an explicitly scripted scenario outcome or records that no external connector is available.
6. Each visible action creates an event for the activity panel / audit-log view.

## Safety and honesty boundaries

- The demo has no network-backed AI and no connector credentials.
- It never performs a production mutation, code edit, ticket creation or deployment.
- The calling-hours scenario refuses to relax a potentially regulated restriction without policy evidence.
- The failed-fix scenario rejects a candidate after failed checks; it does not pretend tests passed.
- The conflict scenario preserves both proposals and waits for a decision owner.
- localStorage can be edited by the user and is not tamper-proof, private, backed up or shared. The UI labels it a demo audit history.

## Production evolution

1. Put workflow state behind an authenticated API and a transactional database. Add tenant/user authorization and server-side, append-only audit events.
2. Move the agent behind a server boundary. Use structured model output validated against schemas; keep classification, confidence, evidence and unresolved questions separate.
3. Implement tools as narrowly scoped adapters with explicit read/write permissions, timeouts, idempotency, rate limits and audit events. Default tools to read-only.
4. Add retrieval over versioned, permission-filtered knowledge with source, owner, freshness and conflict metadata.
5. Separate proposal from execution. Require approvals for PRs, tickets and all sensitive changes; never let an agent write to production directly.
6. Add evaluation data, offline regression runs, latency/cost tracking, model/prompt versions and a human correction loop before expanding autonomy.

## Failure handling still needed

The prototype has no remote dependencies to retry. A production workflow must distinguish timeouts, authorization failures, malformed model output, conflicting evidence and tool errors. Store each attempted step before execution, use bounded retries only for safe idempotent operations, and resume from persisted state without duplicating side effects.
