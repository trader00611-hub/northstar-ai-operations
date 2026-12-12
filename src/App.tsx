import { useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  analyzeRequest,
  createId,
  formatTime,
  loadRequests,
  saveRequests,
  scenarioIds,
  type Analysis,
  type AuditEvent,
  type RequestType,
  type ScenarioId,
  type WorkRequest,
} from './agentEngine'
import './App.css'

type View = 'Overview' | 'Work queue' | 'Knowledge' | 'Audit log'
type Scenario = {
  id: ScenarioId
  number: string
  label: string
  prompt: string
  tone: 'violet' | 'blue' | 'amber' | 'rose' | 'green'
}

const scenarios: Scenario[] = [
  { id: 'dashboard', number: '01', label: 'Ambiguous bug', prompt: 'The collection dashboard is showing incorrect numbers.', tone: 'violet' },
  { id: 'productivity', number: '02', label: 'Product requirement', prompt: 'We need AI to improve agent productivity.', tone: 'blue' },
  { id: 'calling-hours', number: '03', label: 'Revisit classification', prompt: 'The system is not allowing agents to call customers after 7 PM. Please fix this.', tone: 'amber' },
  { id: 'conflict', number: '04', label: 'Conflicting stakeholders', prompt: 'Two stakeholders disagree about who can export customer reports.', tone: 'rose' },
  { id: 'failed-fix', number: '05', label: 'Failed resolution', prompt: 'The dashboard totals are wrong. Try the suggested fix, then validate the tests.', tone: 'green' },
]

const starterRequests: WorkRequest[] = [
  { id: 'REQ-2841', title: 'Collection dashboard numbers are off', prompt: scenarios[0].prompt, requester: 'Priya S.', status: 'Needs context', type: 'Bug', updated: '4 min ago', scenarioId: 'dashboard' },
  { id: 'REQ-2839', title: 'AI to improve agent productivity', prompt: scenarios[1].prompt, requester: 'Marcus T.', status: 'Discovery', type: 'Enhancement', updated: '18 min ago', scenarioId: 'productivity' },
  { id: 'REQ-2835', title: 'Calling window after 7 PM', prompt: scenarios[2].prompt, requester: 'Aisha K.', status: 'Policy check', type: 'Operational / configuration', updated: '1 hr ago', scenarioId: 'calling-hours' },
  { id: 'REQ-2828', title: 'Report export permissions', prompt: scenarios[3].prompt, requester: 'Daniel R.', status: 'Conflict review', type: 'New feature', updated: 'Yesterday', scenarioId: 'conflict' },
]

const starterEvents: AuditEvent[] = [
  { id: 'a1', time: '10:42 AM', title: 'Request received', detail: 'Priya S. reported mismatched collection totals.', kind: 'note' },
  { id: 'a2', time: '10:42 AM', title: 'Classified as a bug · 74%', detail: 'Unexpected result detected. No code change attempted.', kind: 'warning' },
  { id: 'a3', time: '10:43 AM', title: 'Context needed', detail: 'Asked for date range, portfolio and expected vs. actual values.', kind: 'note' },
]

const scenarioFacts: Record<ScenarioId, { classification: RequestType; confidence: number; status: string; rationale: string; question: string; next: string; activity: string[] }> = {
  dashboard: {
    classification: 'Bug', confidence: 0.74, status: 'Evidence reviewed',
    rationale: 'A mismatch is an observed failure, but the report does not yet identify a date range, segment or expected value. No root cause is asserted.',
    question: 'Which date range and portfolio show the mismatch? What total did you expect, and what does the dashboard show?',
    next: 'Collect a reproducible example, then compare dashboard output with the source records.',
    activity: ['Compared the report to known issue patterns', 'Found no matching resolved incident in the demo knowledge base', 'Held off on code changes because evidence is incomplete'],
  },
  productivity: {
    classification: 'Enhancement', confidence: 0.66, status: 'Discovery question ready',
    rationale: '“Improve productivity” names a desired outcome but not the user pain, baseline or acceptable AI action. A solution cannot be selected responsibly yet.',
    question: 'Which agent task consumes the most time today, and how would you measure a meaningful improvement?',
    next: 'Interview affected agents; draft a PRD only after problem, baseline, guardrails and success measure are agreed.',
    activity: ['Separated the desired outcome from the proposed AI solution', 'Identified missing user segment, baseline and risk guardrails', 'Prepared a discovery question instead of inventing requirements'],
  },
  'calling-hours': {
    classification: 'Operational / configuration', confidence: 0.72, status: 'Awaiting policy review',
    rationale: 'A 7 PM calling boundary may be a compliance policy, timezone setting or configuration—not necessarily a bug. Changing it without the approved rule could cause harm.',
    question: 'Which market and timezone are affected? What does the approved calling-hours policy say?',
    next: 'Compare the market policy and dialer configuration. Escalate a policy conflict; never relax the restriction automatically.',
    activity: ['Revisited the initial “please fix” framing', 'Flagged policy and timezone as unresolved evidence', 'Blocked any change to calling restrictions pending authorised review'],
  },
  conflict: {
    classification: 'New feature', confidence: 0.69, status: 'Decision blocked',
    rationale: 'The feature request contains incompatible stakeholder expectations. Neither proposal has been silently preferred or written over the other.',
    question: 'Who is the decision owner, and what is the business or compliance impact of each permission model?',
    next: 'Keep both proposals as explicit alternatives; obtain a named decision and record its rationale before approving a PRD.',
    activity: ['Stakeholder A proposes managers-only exports', 'Stakeholder B proposes exports for every agent', 'Conflict recorded; current agreed scope remains unchanged'],
  },
  'failed-fix': {
    classification: 'Bug', confidence: 0.81, status: 'Escalated',
    rationale: 'A candidate fix was tested in the sandbox, but the regression suite failed. The system rejected the change and preserved the failure evidence.',
    question: 'The proposed fix failed validation. Is there a known data-model constraint or a maintainer who can review the failing case?',
    next: 'Do not merge or deploy. Attach the failing assertions, revert the candidate and escalate with the investigation log.',
    activity: ['Reproduced mismatch against a sandbox fixture', 'Candidate fix: changed aggregation window (not applied)', 'Validation failed: 2 of 6 checks; candidate rejected and escalation prepared'],
  },
}

function getScenarioAnalysis(scenarioId: ScenarioId): Analysis {
  const outcome = scenarioFacts[scenarioId]
  return {
    type: outcome.classification,
    confidence: outcome.confidence,
    rationale: outcome.rationale,
    question: outcome.question,
    readyToAct: scenarioId === 'failed-fix',
    nextAction: outcome.next,
  }
}

function getScenarioEvents(scenarioId: ScenarioId): AuditEvent[] {
  const activity = scenarioFacts[scenarioId].activity
  return activity.map((detail, index): AuditEvent => ({
    id: `${scenarioId}-history-${index}`,
    time: 'Saved',
    title: ['Context reviewed', 'Evidence checked', 'Next action selected'][index] ?? 'Decision recorded',
    detail,
    kind: scenarioId === 'failed-fix' && index === 2 ? 'warning' : 'note',
  })).reverse()
}

function Icon({ name, size = 18 }: { name: string; size?: number }) {
  const paths: Record<string, string> = {
    grid: 'M3 3h7v7H3z M14 3h7v7h-7z M14 14h7v7h-7z M3 14h7v7H3z',
    inbox: 'M4 4h16v12h-4l-2 3h-4l-2-3H4z M4 12h4l2 3h4l2-3h4',
    book: 'M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21z M4 5.5v13A2.5 2.5 0 0 1 6.5 16H20',
    clock: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M12 6v6l4 2',
    search: 'm21 21-4.3-4.3 M19 10.5a8.5 8.5 0 1 1-17 0 8.5 8.5 0 0 1 17 0z',
    plus: 'M12 5v14 M5 12h14',
    spark: 'm12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2z M19 14l1.2 2.8L23 18l-2.8 1.2L19 22l-1.2-2.8L15 18l2.8-1.2z',
    arrow: 'M5 12h14 M13 6l6 6-6 6',
    check: 'm5 12 4 4L19 6',
    chevron: 'm9 18 6-6-6-6',
    shield: 'M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11z M9 12l2 2 4-4',
    users: 'M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2 M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M20 8v6 M23 11h-6',
    dots: 'M5 12h.01 M12 12h.01 M19 12h.01',
    close: 'M18 6 6 18 M6 6l12 12',
    send: 'm22 2-7 20-4-9-9-4 20-7z M22 2 11 13',
  }
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name] ?? paths.spark} /></svg>
}

function App() {
  const [view, setView] = useState<View>('Overview')
  const [requests, setRequests] = useState<WorkRequest[]>(() => loadRequests() ?? starterRequests)
  const [activeId, setActiveId] = useState(starterRequests[0].id)
  const [scenarioId, setScenarioId] = useState<ScenarioId>('dashboard')
  const [analysis, setAnalysis] = useState<Analysis>(() => analyzeRequest(scenarios[0].prompt))
  const [events, setEvents] = useState<AuditEvent[]>(starterEvents)
  const [investigated, setInvestigated] = useState(false)
  const [query, setQuery] = useState('')
  const [response, setResponse] = useState('')
  const [composer, setComposer] = useState('')
  const [notice, setNotice] = useState('')
  const [showNew, setShowNew] = useState(false)

  const activeRequest = requests.find((request) => request.id === activeId) ?? requests[0]
  const activeScenario = scenarios.find((scenario) => scenario.id === scenarioId) ?? scenarios[0]
  const isScenario = activeRequest?.scenarioId !== undefined
  const facts = isScenario
    ? scenarioFacts[scenarioId]
    : {
        classification: analysis.type,
        confidence: analysis.confidence,
        status: activeRequest?.status ?? 'New',
        rationale: analysis.rationale,
        question: analysis.question,
        next: analysis.nextAction,
        activity: [],
      }
  const displayPrompt = isScenario ? activeScenario.prompt : activeRequest?.prompt ?? activeScenario.prompt

  useEffect(() => {
    saveRequests(requests)
  }, [requests])

  const addEvent = (title: string, detail: string, kind: AuditEvent['kind'] = 'note') => {
    setEvents((current) => [{ id: createId(), time: formatTime(), title, detail, kind }, ...current])
  }

  const selectRequest = (request: WorkRequest) => {
    setActiveId(request.id)
    if (request.scenarioId && scenarioIds.includes(request.scenarioId)) {
      setScenarioId(request.scenarioId)
      const completed = request.status === scenarioFacts[request.scenarioId].status
      const selected = scenarios.find((scenario) => scenario.id === request.scenarioId)!
      setAnalysis(completed ? getScenarioAnalysis(request.scenarioId) : analyzeRequest(selected.prompt))
      setInvestigated(completed)
      setEvents(completed ? getScenarioEvents(request.scenarioId) : [{ id: createId(), time: formatTime(), title: 'Scenario opened', detail: selected.label, kind: 'note' }])
    } else {
      setScenarioId('dashboard')
      setAnalysis(analyzeRequest(request.prompt))
      setInvestigated(false)
    }
    setResponse('')
  }

  const chooseScenario = (scenario: Scenario) => {
    const existing = requests.find((request) => request.scenarioId === scenario.id)
    if (existing) {
      selectRequest(existing)
    } else {
      const fresh: WorkRequest = {
        id: createId(),
        title: scenario.prompt.length > 42 ? `${scenario.prompt.slice(0, 39)}...` : scenario.prompt,
        prompt: scenario.prompt,
        requester: 'You',
        status: 'New',
        type: analyzeRequest(scenario.prompt).type,
        updated: 'just now',
        scenarioId: scenario.id,
      }
      setRequests((current) => [fresh, ...current])
      setActiveId(fresh.id)
      setScenarioId(scenario.id)
      setAnalysis(analyzeRequest(scenario.prompt))
      setInvestigated(false)
      setEvents([{ id: createId(), time: formatTime(), title: 'Scenario opened', detail: scenario.label, kind: 'note' }])
    }
    setView('Overview')
    setNotice('')
  }

  const runInvestigation = () => {
    if (!isScenario) {
      addEvent('Investigation scoped', 'This local demo has no authorised source-code, API or database connector. It asked for missing evidence rather than inventing findings.', 'warning')
      setInvestigated(true)
      setRequests((current) => current.map((request) => request.id === activeId
        ? { ...request, status: 'Needs evidence', updated: 'just now' }
        : request))
      setNotice('No external systems are connected. The agent recorded the evidence gap and made no changes.')
      return
    }
    const outcome = scenarioFacts[scenarioId]
    setAnalysis(getScenarioAnalysis(scenarioId))
    setInvestigated(true)
    setEvents(getScenarioEvents(scenarioId).map((event) => ({ ...event, id: createId(), time: formatTime() })))
    setRequests((current) => current.map((request) => request.id === activeId
      ? { ...request, status: outcome.status, type: outcome.classification, updated: 'just now' }
      : request))
    setNotice(scenarioId === 'failed-fix' ? 'Validation failed. The candidate fix was rejected; nothing was deployed.' : 'Investigation complete. The decision and evidence are recorded.')
  }

  const submitResponse = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const answer = response.trim()
    if (!answer) return
    addEvent('Requester added context', answer)
    const updatedPrompt = `${activeRequest?.prompt ?? ''} ${answer}`
    const revised = analyzeRequest(updatedPrompt)
    setAnalysis({
      ...revised,
      rationale: `Classification revisited with the requester's new information. ${revised.rationale}`,
    })
    setRequests((current) => current.map((request) => request.id === activeId
      ? { ...request, prompt: updatedPrompt, status: 'Context added', updated: 'just now' }
      : request))
    setResponse('')
    setInvestigated(false)
    setNotice('New context saved. The initial classification has been revisited.')
  }

  const submitNewRequest = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const prompt = composer.trim()
    if (!prompt) return
    const result = analyzeRequest(prompt)
    const item: WorkRequest = {
      id: createId(),
      title: prompt.length > 42 ? `${prompt.slice(0, 39)}...` : prompt,
      prompt,
      requester: 'You',
      status: 'Needs context',
      type: result.type,
      updated: 'just now',
    }
    setRequests((current) => [item, ...current])
    setActiveId(item.id)
    setScenarioId('dashboard')
    setAnalysis(result)
    setInvestigated(false)
    setEvents([{ id: createId(), time: formatTime(), title: 'Request received', detail: prompt, kind: 'note' }])
    setComposer('')
    setShowNew(false)
    setView('Overview')
    setNotice('Request created. The agent has a first clarifying question ready.')
  }

  const nav: { name: View; icon: string; count?: string }[] = [
    { name: 'Overview', icon: 'grid' },
    { name: 'Work queue', icon: 'inbox', count: `${requests.length}` },
    { name: 'Knowledge', icon: 'book' },
    { name: 'Audit log', icon: 'clock' },
  ]

  const filteredRequests = useMemo(() => {
    const search = query.trim().toLowerCase()
    if (!search) return requests
    return requests.filter((request) =>
      `${request.title} ${request.id} ${request.type} ${request.status} ${request.requester}`
        .toLowerCase()
        .includes(search),
    )
  }, [requests, query])

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark"><Icon name="spark" size={19} /></div>
          <div><strong>northstar</strong><span>AI OPERATIONS</span></div>
        </div>
        <div className="workspace-picker">
          <div className="workspace-avatar">N</div>
          <div className="workspace-copy"><strong>Northstar Finance</strong><span>Product & Operations</span></div>
          <span className="workspace-caret">⌄</span>
        </div>

        <div className="nav-label">WORKSPACE</div>
        <nav className="primary-nav" aria-label="Main navigation">
          {nav.map((item) => (
            <button key={item.name} className={`nav-item ${view === item.name ? 'active' : ''}`} onClick={() => { setView(item.name); setNotice('') }}>
              <Icon name={item.icon} size={17} /><span>{item.name}</span>{item.count && <span className="nav-count">{item.count}</span>}
            </button>
          ))}
        </nav>

        <div className="nav-label scenario-heading">DEMO SCENARIOS <span>5</span></div>
        <div className="scenario-list">
          {scenarios.map((scenario) => (
            <button key={scenario.id} className={`scenario-link ${scenarioId === scenario.id && view === 'Overview' ? 'selected' : ''}`} onClick={() => chooseScenario(scenario)}>
              <span className={`scenario-index ${scenario.tone}`}>{scenario.number}</span><span>{scenario.label}</span>
            </button>
          ))}
        </div>

        <div className="sidebar-bottom">
          <div className="agent-health"><span className="online-dot" /><span>Agent online</span><span className="health-model">Demo mode</span></div>
          <button className="profile-button"><span className="profile-avatar">Y</span><span className="profile-copy"><strong>Your workspace</strong><small>Product manager</small></span><Icon name="dots" size={18} /></button>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumbs"><span>Workspace</span><Icon name="chevron" size={13} /><strong>{view}</strong></div>
          <div className="topbar-actions"><div className="system-status"><span className="online-dot" /> Local demo · no integrations</div><button className="icon-button" aria-label="Search requests" onClick={() => setView('Work queue')}><Icon name="search" size={18} /></button><div className="top-avatar">Y</div></div>
        </header>

        <div className="page-content">
          {view === 'Overview' && (
            <>
              <section className="welcome-row">
                <div><div className="eyebrow"><span className="eyebrow-line" /> NORTHSTAR OPERATIONS</div><h1>Good morning<span className="title-period">.</span></h1><p className="welcome-subtitle">Here’s what’s happening across your product today.</p></div>
                <button className="button button-primary" onClick={() => { setShowNew(true); setNotice('') }}><Icon name="plus" size={17} /> New request</button>
              </section>
              <section className="metrics-grid" aria-label="Workspace summary">
                <div className="metric-card"><div className="metric-head"><span>Open requests</span><span className="metric-icon purple"><Icon name="inbox" size={16} /></span></div><div className="metric-value">{requests.length.toString().padStart(2, '0')}<span className="metric-trend">+2 this week</span></div><div className="metric-foot"><span className="tiny-bar"><i style={{ height: '45%' }} /><i style={{ height: '62%' }} /><i style={{ height: '50%' }} /><i style={{ height: '76%' }} /><i style={{ height: '56%' }} /><i style={{ height: '88%' }} /><i style={{ height: '68%' }} /></span><span>vs. last week</span></div></div>
                <div className="metric-card"><div className="metric-head"><span>Awaiting context</span><span className="metric-icon amber"><Icon name="clock" size={16} /></span></div><div className="metric-value">{requests.filter((request) => /context|discovery/i.test(request.status)).length.toString().padStart(2, '0')}<span className="metric-trend neutral">Needs a reply</span></div><div className="metric-foot"><div className="avatar-stack"><i>PS</i><i>MT</i><i>+1</i></div><span>Stakeholders to follow up</span></div></div>
                <div className="metric-card"><div className="metric-head"><span>Production changes</span><span className="metric-icon green"><Icon name="shield" size={16} /></span></div><div className="metric-value">00<span className="metric-trend neutral">Disabled in demo</span></div><div className="metric-foot"><span className="success-dot" /><span>Human approval required</span></div></div>
              </section>

              <div className="section-heading"><div><h2>Request workspace</h2><p>Investigate, clarify and move work forward.</p></div><button className="text-button" onClick={() => setView('Work queue')}>View all requests <Icon name="arrow" size={15} /></button></div>

              <div className="workspace-grid">
                <section className="request-card">
                  <div className="card-topline"><div className="request-id"><span className="request-indicator" />{activeRequest?.id ?? 'NEW REQUEST'}<span className="id-dot">·</span><span>{activeRequest?.updated ?? 'just now'}</span></div><button className="icon-button subtle" aria-label="Request menu"><Icon name="dots" /></button></div>
                  <div className="request-content">
                    <div className="request-title-row"><div><div className="request-type-label">INCOMING REQUEST</div><h3>{displayPrompt}</h3></div><span className={`status-pill ${facts.status.toLowerCase().replaceAll(' ', '-')}`}>{facts.status}</span></div>
                    <div className="request-byline"><span className="requester-avatar">{activeRequest?.requester.split(' ').map((part) => part[0]).join('') ?? 'YO'}</span><span>Reported by <strong>{activeRequest?.requester ?? 'You'}</strong></span><span className="byline-separator">·</span><span>Product operations</span></div>

                    <div className="agent-panel">
                      <div className="agent-panel-head"><div className="agent-icon"><Icon name="spark" size={16} /></div><div><strong>Northstar agent</strong><span>Thinking through this request</span></div><span className="demo-badge">DEMO</span></div>
                      <div className="classification-row"><span className="classification-label">CURRENT CLASSIFICATION</span><span className={`classification-pill ${analysis.type === 'Bug' ? 'bug' : analysis.type === 'Operational / configuration' ? 'ops' : 'feature'}`}>{analysis.type}</span><span className="confidence">{Math.round(analysis.confidence * 100)}% confidence</span></div>
                      <p className="analysis-rationale">{investigated ? facts.rationale : analysis.rationale}</p>
                      <div className="question-box"><span className="question-mark">?</span><div><span className="question-label">{investigated ? 'NEXT BEST QUESTION' : 'CLARIFYING QUESTION'}</span><p>{analysis.question}</p></div></div>
                      {investigated && (
                        <div className="next-action"><span className="action-check"><Icon name="arrow" size={14} /></span><span><b>Recommended next step</b>{analysis.nextAction}</span></div>
                      )}
                      {scenarioId === 'conflict' && investigated && <div className="conflict-box"><div className="conflict-title"><span className="conflict-dot" /> Unresolved stakeholder conflict</div><div className="conflict-options"><span><b>Stakeholder A</b> Managers only</span><span><b>Stakeholder B</b> All agents</span></div><p>Both proposals are preserved. No decision is recorded as agreed until an owner resolves the conflict.</p></div>}
                      {scenarioId === 'failed-fix' && investigated && <div className="test-result"><span className="test-fail">×</span><div><strong>Sandbox validation failed</strong><span>2 / 6 checks failed · Candidate rejected · No deployment</span></div><button onClick={() => addEvent('Escalation prepared', 'Candidate fix rejected. Failing test evidence attached; human review required.', 'warning')}>View details <Icon name="chevron" size={13} /></button></div>}
                      {notice && <div className="notice" role="status"><Icon name={scenarioId === 'failed-fix' && investigated ? 'shield' : 'check'} size={15} />{notice}</div>}
                      {!investigated && <button className="investigate-button" onClick={runInvestigation}><Icon name="spark" size={16} /> Run investigation <span>·</span> <small>Demo agent</small><Icon name="arrow" size={15} /></button>}
                    </div>

                    <form className="reply-form" onSubmit={submitResponse}><label htmlFor="request-reply">Add context or answer the agent</label><div className="reply-input-wrap"><input id="request-reply" value={response} onChange={(event) => setResponse(event.target.value)} placeholder="Type a response to revisit the decision..." /><button className="send-button" type="submit" disabled={!response.trim()} aria-label="Send response"><Icon name="send" size={16} /></button></div></form>
                  </div>
                </section>

                <aside className="right-rail">
                  <section className="rail-card">
                    <div className="rail-heading"><div><h3>Agent activity</h3><span className="live-label"><i /> LIVE LOG</span></div><button className="icon-button subtle" aria-label="Activity options"><Icon name="dots" /></button></div>
                    <div className="timeline">
                      {events.map((event) => <div className={`timeline-item ${event.kind}`} key={event.id}><div className="timeline-marker">{event.kind === 'success' ? <Icon name="check" size={11} /> : event.kind === 'warning' ? '!' : null}</div><div className="timeline-copy"><div className="timeline-title">{event.title}</div><p>{event.detail}</p><time>{event.time}</time></div></div>)}
                      {events.length === 0 && <p className="empty-note">No events recorded yet.</p>}
                    </div>
                    <button className="rail-footer-button" onClick={() => setView('Audit log')}>View full audit log <Icon name="arrow" size={14} /></button>
                  </section>
                  <section className="rail-card scenario-card">
                    <div className="rail-heading"><div><h3>Try a scenario</h3><p>Explore how the agent responds.</p></div><span className="scenario-total">05</span></div>
                    <div className="scenario-mini-list">{scenarios.map((scenario) => <button key={scenario.id} className={`scenario-mini ${scenarioId === scenario.id ? 'current' : ''}`} onClick={() => chooseScenario(scenario)}><span className={`mini-index ${scenario.tone}`}>{scenario.number}</span><span>{scenario.label}</span><Icon name="chevron" size={14} /></button>)}</div>
                  </section>
                  <section className="safety-card"><div className="safety-icon"><Icon name="shield" size={17} /></div><div><strong>Human approval required</strong><p>AI actions are suggestions. No production changes are made in this demo.</p></div></section>
                </aside>
              </div>
              <footer className="page-footer"><span>Built for thoughtful operations.</span><span>Northstar <i>·</i> Assignment demo <i>·</i> v0.1</span></footer>
            </>
          )}

          {view === 'Work queue' && (
            <section className="table-view">
              <div className="welcome-row"><div><div className="eyebrow"><span className="eyebrow-line" /> ALL ACTIVE WORK</div><h1>Work queue<span className="title-period">.</span></h1><p className="welcome-subtitle">Every request, its current owner and what it needs next.</p></div><button className="button button-primary" onClick={() => setShowNew(true)}><Icon name="plus" size={17} /> New request</button></div>
              <div className="queue-toolbar"><span>{filteredRequests.length} requests</span><label className="queue-search"><Icon name="search" size={15} /><input aria-label="Search requests" placeholder="Search requests..." value={query} onChange={(event) => setQuery(event.target.value)} /></label></div>
              <div className="queue-table"><div className="queue-header"><span>REQUEST</span><span>TYPE</span><span>STATUS</span><span>REQUESTER</span><span>UPDATED</span></div>{filteredRequests.map((request) => <button className="queue-row" key={request.id} onClick={() => { selectRequest(request); setView('Overview') }}><span className="queue-request"><span className="request-indicator" /><span><b>{request.title}</b><small>{request.id}</small></span></span><span><span className="table-type">{request.type}</span></span><span><span className="queue-status">{request.status}</span></span><span>{request.requester}</span><span className="queue-updated">{request.updated}<Icon name="chevron" size={14} /></span></button>)}</div>
            </section>
          )}

          {view === 'Knowledge' && (
            <section className="knowledge-view">
              <div className="welcome-row"><div><div className="eyebrow"><span className="eyebrow-line" /> ORG MEMORY</div><h1>Knowledge<span className="title-period">.</span></h1><p className="welcome-subtitle">Ground decisions in evidence, not guesses.</p></div><span className="coming-label">DEMO KNOWLEDGE BASE</span></div>
              <div className="knowledge-banner"><div className="knowledge-banner-icon"><Icon name="book" size={21} /></div><div><strong>Memory should earn trust.</strong><p>This demo shows how prior decisions, policies and known fixes can be attached to a request. No external documents or private data are connected.</p></div></div>
              <div className="knowledge-grid"><article className="knowledge-card"><span className="knowledge-tag green-tag">POLICY</span><h3>Calling-hours safeguards</h3><p>Never relax customer-contact time windows without a verified market policy and an authorised human decision.</p><span className="knowledge-meta">Reviewed · Compliance · 2 days ago</span></article><article className="knowledge-card"><span className="knowledge-tag blue-tag">RESOLVED BUG</span><h3>Collection totals: source-of-truth check</h3><p>Compare the selected portfolio and time range against ledger records before proposing aggregation changes.</p><span className="knowledge-meta">Verified · Data operations · 1 week ago</span></article><article className="knowledge-card"><span className="knowledge-tag amber-tag">DECISION</span><h3>AI productivity discovery</h3><p>Do not assume “AI” is the solution. First identify agent tasks, current baselines, risks and success measures.</p><span className="knowledge-meta">Draft guidance · Product · 3 days ago</span></article></div>
              <div className="knowledge-note"><Icon name="shield" size={17} /><span><b>Source quality is explicit.</b> In a production system, each memory would carry provenance, owner, validity and confidence so outdated or conflicting knowledge can be challenged.</span></div>
            </section>
          )}

          {view === 'Audit log' && (
            <section className="audit-view">
              <div className="welcome-row"><div><div className="eyebrow"><span className="eyebrow-line" /> DECISION HISTORY</div><h1>Audit log<span className="title-period">.</span></h1><p className="welcome-subtitle">A human-readable record of why the agent took—or held back—an action.</p></div><span className="audit-lock"><Icon name="shield" size={15} /> Session log</span></div>
              <div className="audit-summary"><div><strong>{events.length.toString().padStart(2, '0')}</strong><span>Events in this request</span></div><div><strong>{activeRequest?.id ?? '—'}</strong><span>Selected request</span></div><div><strong>0</strong><span>Production changes</span></div></div>
              <div className="audit-list">{events.map((event) => <article className={`audit-row ${event.kind}`} key={event.id}><div className="audit-marker">{event.kind === 'success' ? <Icon name="check" size={13} /> : event.kind === 'warning' ? '!' : <span />}</div><time>{event.time}</time><div><h3>{event.title}</h3><p>{event.detail}</p></div><span className="audit-source">Northstar agent</span></article>)}</div>
              <p className="audit-disclaimer">Demo events live only in the active page session. A production audit log should be server-side, tamper-evident and access-controlled.</p>
            </section>
          )}
        </div>
      </main>

      {showNew && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowNew(false) }}><section className="new-request-modal" role="dialog" aria-modal="true" aria-labelledby="modal-title"><div className="modal-header"><div><div className="eyebrow"><span className="eyebrow-line" /> START A CONVERSATION</div><h2 id="modal-title">What needs attention?</h2></div><button className="icon-button" onClick={() => setShowNew(false)} aria-label="Close dialog"><Icon name="close" /></button></div><p className="modal-intro">Describe the problem in your own words. The agent will clarify before deciding what should happen.</p><form onSubmit={submitNewRequest}><label htmlFor="new-request-text">Your request</label><textarea id="new-request-text" value={composer} onChange={(event) => setComposer(event.target.value)} placeholder="For example: The dashboard numbers don't match our ledger..." rows={4} autoFocus /><div className="modal-hint"><Icon name="shield" size={14} /> No production action happens without human approval.</div><button className="button button-primary modal-submit" type="submit" disabled={!composer.trim()}>Start investigation <Icon name="arrow" size={15} /></button></form></section></div>}
    </div>
  )
}

export default App
