export type RequestType =
  | 'Bug'
  | 'New feature'
  | 'Enhancement'
  | 'Operational / configuration'
  | 'Duplicate'
  | 'Unclear'

export type Analysis = {
  type: RequestType
  confidence: number
  rationale: string
  question: string
  readyToAct: boolean
  nextAction: string
}

export type AuditEvent = {
  id: string
  time: string
  title: string
  detail: string
  kind: 'note' | 'success' | 'warning'
}

export type WorkRequest = {
  id: string
  title: string
  prompt: string
  requester: string
  status: string
  type: RequestType
  updated: string
  scenarioId?: ScenarioId
}

export type ScenarioId = 'dashboard' | 'productivity' | 'calling-hours' | 'conflict' | 'failed-fix'

export const scenarioIds: ScenarioId[] = [
  'dashboard',
  'productivity',
  'calling-hours',
  'conflict',
  'failed-fix',
]

export function analyzeRequest(text: string): Analysis {
  const prompt = text.trim().toLowerCase()

  if (!prompt) {
    return {
      type: 'Unclear',
      confidence: 0,
      rationale: 'There is not enough information to understand the request.',
      question: 'What is happening, and who is affected?',
      readyToAct: false,
      nextAction: 'Ask for the problem and its impact',
    }
  }

  if (/duplicate|same issue|already reported|existing ticket/.test(prompt)) {
    return {
      type: 'Duplicate',
      confidence: 0.78,
      rationale: 'The request refers to a report that may already exist; compare evidence before merging.',
      question: 'Can you share the earlier ticket or confirm the affected workflow is identical?',
      readyToAct: false,
      nextAction: 'Compare against the existing request',
    }
  }

  if (/after\s*7\s*(pm|p\.m\.)|7\s*(pm|p\.m\.).*(call|dial)|calling hours|calling window|compliance restriction/.test(prompt)) {
    return {
      type: 'Operational / configuration',
      confidence: 0.72,
      rationale: 'A time-based calling restriction may be an intentional policy or a configurable rule, not a software defect.',
      question: 'Which market and timezone are affected, and is there an approved calling-hours policy to compare against?',
      readyToAct: false,
      nextAction: 'Verify policy, market and dialer configuration before proposing a change',
    }
  }

  if (/not working|incorrect|wrong|mismatch|error|broken|failed|slow|crash|missing data|doesn.t load/.test(prompt)) {
    return {
      type: 'Bug',
      confidence: 0.74,
      rationale: 'The report describes an observed failure or unexpected result. Reproduction details are still needed.',
      question: 'What did you expect to happen, what happened instead, and when did you first notice it?',
      readyToAct: false,
      nextAction: 'Gather reproduction details before investigating',
    }
  }

  if (/add|build|create|download|export|new option|new feature|allow users to/.test(prompt)) {
    return {
      type: 'New feature',
      confidence: 0.7,
      rationale: 'The wording asks for a capability that may not exist today; clarify the user problem before accepting the proposed solution.',
      question: 'Who needs this, what are they trying to accomplish, and how do they handle it today?',
      readyToAct: false,
      nextAction: 'Understand the user problem and desired outcome',
    }
  }

  if (/improve|enhance|productivity|faster|easier|better/.test(prompt)) {
    return {
      type: 'Enhancement',
      confidence: 0.66,
      rationale: 'The request suggests improving an existing workflow, but the pain point and measurable outcome are not yet clear.',
      question: 'Which users and workflow are affected, and what measurable outcome would count as an improvement?',
      readyToAct: false,
      nextAction: 'Clarify the user problem, impact and success measure',
    }
  }

  return {
    type: 'Unclear',
    confidence: 0.38,
    rationale: 'The request does not yet contain enough evidence to distinguish a defect from a product need or operational issue.',
    question: 'Who is affected, what are they trying to do, and what happens today?',
    readyToAct: false,
    nextAction: 'Ask a contextual question before classifying',
  }
}

export function createId(): string {
  return `REQ-${Math.random().toString(36).slice(2, 7).toUpperCase()}`
}

export function saveRequests(requests: WorkRequest[]): void {
  window.localStorage.setItem('northstar.requests.v1', JSON.stringify(requests))
}

export function loadRequests(): WorkRequest[] | null {
  const saved = window.localStorage.getItem('northstar.requests.v1')
  if (!saved) return null

  try {
    const parsed: unknown = JSON.parse(saved)
    if (!Array.isArray(parsed)) return null
    return parsed.filter(
      (request): request is WorkRequest =>
        typeof request === 'object' &&
        request !== null &&
        'id' in request && typeof request.id === 'string' &&
        'title' in request && typeof request.title === 'string' &&
        'prompt' in request && typeof request.prompt === 'string' &&
        'requester' in request && typeof request.requester === 'string' &&
        'status' in request && typeof request.status === 'string' &&
        'updated' in request && typeof request.updated === 'string' &&
        'type' in request && ['Bug', 'New feature', 'Enhancement', 'Operational / configuration', 'Duplicate', 'Unclear'].includes(String(request.type)) &&
        (!('scenarioId' in request) || scenarioIds.some((id) => id === request.scenarioId)),
    )
  } catch {
    return null
  }
}

export function formatTime(date = new Date()): string {
  return new Intl.DateTimeFormat('en', { hour: 'numeric', minute: '2-digit' }).format(date)
}
