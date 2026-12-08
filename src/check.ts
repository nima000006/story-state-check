type ObjectRecord = Record<string, unknown>
export type MissingState = { component: string; state: string; storyId: string }
export type Report = {
  status: 'pass' | 'missing'
  expected: number
  present: number
  missing: MissingState[]
}

const MAX_COMPONENTS = 5_000
const MAX_STATES = 50
const idSegment = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

function record(value: unknown, label: string): ObjectRecord {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error(`${label} must be a JSON object`)
  }
  return value as ObjectRecord
}

export function checkStates(indexInput: unknown, contractInput: unknown): Report {
  const index = record(indexInput, 'Storybook index')
  if (index.v !== 5) throw new Error('Unsupported Storybook index version; expected v: 5')
  const entries = record(index.entries, 'Storybook index.entries')
  const ids = new Set<string>()
  for (const [id, value] of Object.entries(entries)) {
    const entry = record(value, `Storybook entry ${id}`)
    if (entry.id !== id || (entry.type !== 'story' && entry.type !== 'docs')) {
      throw new Error(`Invalid Storybook entry ${id}: expected matching id and story/docs type`)
    }
    if (entry.type === 'story') ids.add(id)
  }

  const contract = record(contractInput, 'Contract')
  if (contract.version !== 1) throw new Error('Unsupported contract version; expected version: 1')
  const components = Object.entries(record(contract.components, 'Contract components'))
  if (!components.length || components.length > MAX_COMPONENTS) {
    throw new Error(`Contract must contain 1–${MAX_COMPONENTS} components`)
  }

  let expected = 0
  const missing: MissingState[] = []
  for (const [component, states] of components.sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)) {
    if (!idSegment.test(component)) throw new Error(`Invalid component ID prefix: ${component}`)
    if (!Array.isArray(states) || !states.length || states.length > MAX_STATES) {
      throw new Error(`Component ${component} must have 1–${MAX_STATES} required states`)
    }
    const seen = new Set<string>()
    for (const state of states) {
      if (typeof state !== 'string' || !idSegment.test(state)) {
        throw new Error(`Invalid state ID suffix for ${component}`)
      }
      if (seen.has(state)) throw new Error(`Duplicate state ${state} for ${component}`)
      seen.add(state)
    }
    for (const state of [...seen].sort()) {
      expected++
      const storyId = `${component}--${state}`
      if (!ids.has(storyId)) missing.push({ component, state, storyId })
    }
  }
  return { status: missing.length ? 'missing' : 'pass', expected, present: expected - missing.length, missing }
}

export function formatReport(report: Report): string {
  const summary = report.status === 'pass'
    ? `PASS · ${report.present}/${report.expected} required stories found.`
    : `MISSING · ${report.present}/${report.expected} required stories found.`
  return [summary, ...report.missing.map(({ storyId }) => `  - ${storyId}`)].join('\n')
}
