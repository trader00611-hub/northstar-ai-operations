# Northstar — AI Operations Workspace

Northstar is an interview-demo application for turning incomplete product and operations requests into evidence-based, reviewable next steps. It implements the **experience and a deterministic demo agent**, not a production LLM or a real engineering integration. The distinction is intentional: the UI never claims to have queried a database, changed code or deployed a fix when it has not.

## Run it

Requirements: Node.js 20.19+ or 22.12+, npm.

```bash
npm install
npm run dev
```

Open the local URL printed by Vite. Validate the project with:

```bash
npm test
npm run lint
npm run build
```

## Try the assignment scenarios

Use the **Demo scenarios** list in the left navigation. Each scenario is interactive and records its decisions in the activity panel and Audit log.

1. **Ambiguous bug:** the agent identifies missing reproduction details and does not invent a root cause.
2. **Ambiguous requirement:** it asks about users, pain and measurable outcomes instead of assuming AI is the answer.
3. **Calling after 7 PM:** policy and configuration are checked before any restriction could be changed.
4. **Conflicting stakeholders:** both proposals stay visible; neither overwrites the agreed scope.
5. **Failed fix:** sandbox checks fail; the candidate is rejected and the demo explicitly makes no deployment.

Use **New request** to enter a different statement. Its first classification is heuristic and intentionally low-authority; answering its question revisits the classification. Browser storage preserves the request queue across reloads.

## What is implemented

- Responsive React/TypeScript workspace: overview, queue, knowledge and audit-log views.
- Context-sensitive clarification and revisable classification for free-text requests.
- Five guided demonstrations for the assignment's mandatory cases.
- Browser-persisted request state and visible event history.
- Explicit human-approval and no-production-mutation safety boundaries.
- Unit tests for key classification rules; design, learning and decision documentation.

## What is not implemented

There is no hosted AI model, server, login/RBAC, multi-user persistence, external knowledge retrieval, ticketing/GitHub integration, source-code or production-data access, actual test sandbox, PR creation, notifications, or deployment. The guided scenario outcomes are scripted demonstration data. Browser local storage is not a secure or shared audit database. A real release needs a backend, authenticated integrations with least privilege, server-side audit records, evaluation against reviewed examples and explicit approval gates.

## Repository guide

| Path | Purpose |
| --- | --- |
| `src/App.tsx` | React workspace, state, scenario interactions and UI |
| `src/agentEngine.ts` | Typed request model, transparent classifier and browser persistence |
| `src/agentEngine.test.ts` | Focused tests for the classifier's decision boundaries |
| `src/App.css`, `src/index.css` | Responsive visual design and global styles |
| `docs/ARCHITECTURE.md` | Components, data flow, safety boundaries and next production steps |
| `docs/LEARNING_GUIDE.md` | First-principles walkthrough of languages, functions and algorithms |
| `docs/DECISIONS.md` | Approaches considered, trade-offs and current decisions |
| `docs/EVALUATION.md` | Scenario evaluation plan and expected safe outcomes |

For a guided tour, start with `docs/LEARNING_GUIDE.md`, then trace a button from `src/App.tsx` into `src/agentEngine.ts`.

## Stack

- **TypeScript** adds static types to JavaScript values and functions.
- **React** renders the interactive UI from state.
- **Vite** serves the development app and builds static production assets.
- **CSS** provides layout, visual styling and responsive behavior.
- **Vitest** tests the pure classification function without a browser.

The app is a client-side prototype. `npm run build` creates static files in `dist/`; it can be hosted on a static web host, but that does not make the simulated agent a production AI system.
