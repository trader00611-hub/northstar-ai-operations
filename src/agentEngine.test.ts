import { describe, expect, it } from 'vitest'
import { analyzeRequest } from './agentEngine'

describe('analyzeRequest', () => {
  it('asks for context when the request is blank', () => {
    const result = analyzeRequest('  ')
    expect(result.type).toBe('Unclear')
    expect(result.readyToAct).toBe(false)
    expect(result.question).toContain('who is affected')
  })

  it('classifies a mismatch as a bug and requests a reproducible example', () => {
    const result = analyzeRequest('The collection dashboard is showing incorrect numbers.')
    expect(result.type).toBe('Bug')
    expect(result.question).toContain('when did you first notice it')
  })

  it('prefers policy/configuration investigation over the user’s request to fix calling hours', () => {
    const result = analyzeRequest('The system is not allowing agents to call customers after 7 PM. Please fix this.')
    expect(result.type).toBe('Operational / configuration')
    expect(result.question).toContain('approved calling-hours policy')
  })

  it('treats a broad productivity goal as an enhancement needing measurable outcomes', () => {
    const result = analyzeRequest('We need AI to improve agent productivity.')
    expect(result.type).toBe('Enhancement')
    expect(result.question).toContain('measurable outcome')
  })

  it('recognizes requests for a new capability', () => {
    expect(analyzeRequest('Please add an option to download reports.').type).toBe('New feature')
  })

  it('flags potential duplicates for comparison rather than silently merging', () => {
    const result = analyzeRequest('This is the same issue as the existing ticket.')
    expect(result.type).toBe('Duplicate')
    expect(result.question).toContain('earlier ticket')
  })

  it('does not claim enough evidence to classify an unrelated vague statement', () => {
    const result = analyzeRequest('Something should change soon.')
    expect(result.type).toBe('Unclear')
    expect(result.confidence).toBeLessThan(0.5)
    expect(result.readyToAct).toBe(false)
  })
})
