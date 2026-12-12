# Decision log

This file is intentionally candid: it records trade-offs rather than presenting the prototype as a finished production agent.

| Decision | Chosen approach | Considered / rejected | Reason |
| --- | --- | --- | --- |
| Frontend foundation | React + TypeScript + Vite | Plain HTML; a full-stack framework | The assignment needs a polished interactive workflow and the UI has real state. TypeScript keeps request and decision shapes explicit; Vite is a small static-app toolchain. |
| Agent behavior | Small, ordered, inspectable rules plus explicit fixtures | Calling a hosted LLM from a browser | No credentials, privacy boundary, backend or evaluated prompt are available. A browser key would be unsafe; a fake LLM claim would be misleading. |
| Required scenarios | Deterministic guided outcomes with visible evidence and limits | Random or free-form generated outcomes | Repeatable demonstrations are easier to inspect and evaluate; each should explain what it did not do. |
| Storage | Versioned browser localStorage for requests | No persistence; unconfigured database | Reload persistence makes the prototype usable without inventing a backend. It is not private, shared, durable or tamper-resistant. |
| Autonomy | Human approval boundary; no external write tools | Automatic ticket, code or production changes | The prototype has no authority or safe integrations. The assignment explicitly prohibits unauthorised production changes. |
| Testing | Vitest tests around the pure classifier | Snapshot-only UI tests | The most important implemented algorithm is classification precedence; focused examples protect that behavior with minimal test setup. |
| Styling | Hand-authored responsive CSS and inline SVG paths | Additional UI/icon frameworks | Keep the dependency surface small and make the interface easy to understand from source. |
| Initial requirements | Clarifying question before a conclusion | Hardcoded questionnaire | The demo asks based on the type of missing information, but a truly dynamic conversational planner remains future work. |

## Material caveats

- The guided scenario content is authored, not discovered by a tool call.
- Classification is a heuristic and its confidence-like number is not empirically calibrated.
- The audit view is a UI over local state, not a secure audit service.
- This initial increment prioritizes a functional end-to-end demo over the assignment's full multi-user and integration scope.

## Next design decisions before production

Choose and document the model/vendor and data retention policy; authentication and tenant isolation; which integrations may be read-only or write-capable; approval ownership by action type; workflow/database durability; knowledge freshness/conflict policy; and evaluation thresholds. These decisions should be made with the organisation that owns the data and operational risk.
