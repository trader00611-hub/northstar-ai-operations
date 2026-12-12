# Learning guide: build it from first principles

This guide explains the code in the order data moves through it. The implementation uses **TypeScript, TSX, React, CSS, HTML and JSON**. No model or backend is hidden behind the demo.

## 1. What runs in a browser

`index.html` is the document shell. Its `#root` element is the mount point. Vite loads `src/main.tsx`; that file imports React, imports the global CSS and renders `<App />`. React turns the JSX in `src/App.tsx` into browser elements and updates those elements when state changes.

Vite's job is development serving and bundling: `npm run dev` serves source modules with fast reload; `npm run build` type-checks with TypeScript and creates static output in `dist/`. `package.json` is JSON metadata: scripts map short commands to tools, and dependencies name the libraries required to run/build/test the app.

## 2. The type definitions (`src/agentEngine.ts`)

- `RequestType` is a union of the only classification labels this app accepts. A typo such as `"Bugg"` is a type error.
- `Analysis` describes the result of one classification: type, confidence-like score, reason, follow-up question, readiness and recommended action.
- `AuditEvent` describes one recorded event. `kind` is limited to `note`, `success` or `warning`, which lets the UI style it consistently.
- `WorkRequest` describes one item in the queue, including its original text, requester, state and optional guided scenario.
- `ScenarioId` prevents the five scenario identifiers from drifting between UI and data.

These are compile-time shapes, not runtime validation or database tables. TypeScript removes the type annotations when it emits JavaScript.

## 3. The classification algorithm: `analyzeRequest(text)`

This is a deterministic rules engine, not machine learning:

1. `trim()` removes leading/trailing whitespace; `toLowerCase()` makes matching case-insensitive.
2. Empty input returns `Unclear` with a question instead of treating missing data as success.
3. Ordered regular-expression rules check for a possible duplicate first, then a calling-hours/policy case, then bug symptoms, new-capability wording, and improvement wording.
4. The first matching rule returns one `Analysis` object. Order matters: “calls after 7 PM—please fix” matches the guarded policy rule before the general “fix”/bug rule.
5. No rule match returns `Unclear` with low illustrative confidence and a neutral question.

The algorithm is easy to inspect and test, but keywords miss synonyms, context and negation. The numeric values are hand-set demo scores, **not calibrated probabilities**. In a real agent, classification should combine model output with evidence, thresholds, policy checks and human review.

## 4. IDs, time and browser persistence

- `createId()` generates a short random identifier for this demo. It is not collision-proof enough to be a production database key.
- `formatTime(date)` uses `Intl.DateTimeFormat` for a local, readable time; it does not create a durable UTC audit timestamp.
- `saveRequests(requests)` JSON-serializes the queue and writes it under a versioned localStorage key.
- `loadRequests()` reads that key, parses JSON inside a narrow `try/catch`, checks for an array and filters for the few required fields. If browser data is absent or invalid, it returns `null`, so starter data can load.

This storage is per browser and site. It is visible/editable to that browser's user; do not put secrets or sensitive customer data in it.

## 5. React state and event handlers (`src/App.tsx`)

`App()` is the root component. `useState` keeps view, requests, selected request, selected scenario, current analysis, activity, user input and modal state. A setter schedules a render; the JSX reads the newest state. This is why typing in an input or clicking a scenario changes the screen without a full page reload.

`useEffect(() => saveRequests(requests), [requests])` synchronizes request state to browser storage whenever that array changes. The dependency list prevents writing on unrelated renders.

The named handlers:

- `addEvent(title, detail, kind)` prepends an audit-style event using a generated ID and local display time.
- `selectRequest(request)` selects a queue row, restores its scenario when available and resets transient conversation state.
- `chooseScenario(scenario)` reuses an existing demo request or creates one, then opens the overview.
- `runInvestigation()` uses a known scenario fixture, or clearly records that a free-text request cannot access external systems. The latter does not claim an investigation took place.
- `submitResponse(event)` prevents the browser's default form reload, ignores blank answers, records new context, combines it with request text and classifies again.
- `submitNewRequest(event)` prevents reload, validates trimmed text, creates a request, computes its initial analysis and closes the modal.
- `Icon({ name, size })` maps a small set of UI icon names to inline SVG path strings. It avoids a separate icon dependency.

Inside `App`, `nav` is the navigation data; mapping it to buttons avoids duplicating markup. `filteredRequests` currently returns the full list and is prepared as the single place a future search/filter could be added. The scenario and fixture objects are data, separated from markup so the expected demo behavior can be reviewed.

## 6. The interface: TSX and CSS

TSX combines JavaScript expressions with HTML-like JSX. `{requests.map(...)}` means “render one element for each request.” `onClick={handler}` registers an event callback; `value={state}` plus `onChange={...}` makes the inputs controlled by React. Conditional expressions such as `{investigated && (...)}` show detail only when the investigation button has run.

`App.css` styles named classes and provides grid/flex layouts, status colors, a modal and responsive breakpoints. The media queries collapse the sidebar and columns on smaller screens. `index.css` contains only global document setup. The interface uses labels and accessible names on interactive controls; it should still receive keyboard/screen-reader review before production.

## 7. Tests and evaluation

`src/agentEngine.test.ts` tests the pure `analyzeRequest` function with representative boundaries: empty input, mismatch, policy-vs-bug precedence, enhancement, new feature, duplicate and low-evidence fallback. Vitest runs those tests in Node without rendering a browser. These tests protect rules; they do not prove a real agent is correct.

`docs/EVALUATION.md` distinguishes expected demo behavior from production evaluation. A production benchmark should have reviewed examples, expected evidence/questions/actions, adversarial and conflicting inputs, regression scoring, human adjudication, false-positive cost, latency and token cost.

## 8. Suggested study sequence

1. Read the `RequestType` and `Analysis` definitions.
2. Read `analyzeRequest` and predict the result for a new phrase before running tests.
3. Read one test and deliberately change rule order to see why the policy test matters.
4. Trace “New request”: dialog submit → `submitNewRequest` → state updates → render.
5. Trace a scenario: sidebar click → `chooseScenario` → button click → `runInvestigation` → new event list.
6. Read `ARCHITECTURE.md` and explain which parts would have to move server-side before real users or AI tools were connected.

Interview-ready explanation: “I separated the deterministic prototype from the future model boundary. The demo proves the workflow and safety behavior, makes uncertainty visible, and has tests for classification precedence. It does not claim autonomous source-code investigation. To productionize it, I would add authenticated, least-privilege tools, persisted workflow state, reviewed evaluations and human approval gates before any write action.”
