#!/usr/bin/env node
                                           
                                                                                
                      
                            
                  
                 
                         
 

const MAX_COMPONENTS = 5_000
const MAX_STATES = 50
const idSegment = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

function record(value         , label        )               {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error(`${label} must be a JSON object`)
  }
  return value                
}

function checkStates(indexInput         , contractInput         )         {
  const index = record(indexInput, 'Storybook index')
  if (index.v !== 5) throw new Error('Unsupported Storybook index version; expected v: 5')
  const entries = record(index.entries, 'Storybook index.entries')
  const ids = new Set        ()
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
  const missing                 = []
  for (const [component, states] of components.sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)) {
    if (!idSegment.test(component)) throw new Error(`Invalid component ID prefix: ${component}`)
    if (!Array.isArray(states) || !states.length || states.length > MAX_STATES) {
      throw new Error(`Component ${component} must have 1–${MAX_STATES} required states`)
    }
    const seen = new Set        ()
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

function formatReport(report        )         {
  const summary = report.status === 'pass'
    ? `PASS · ${report.present}/${report.expected} required stories found.`
    : `MISSING · ${report.present}/${report.expected} required stories found.`
  return [summary, ...report.missing.map(({ storyId }) => `  - ${storyId}`)].join('\n')
}

import { open } from 'node:fs/promises'
const HELP = `Usage: story-state-check --index <index.json> --contract <contract.json> [--json]
Exit codes: 0 = all required stories found; 1 = missing required stories; 2 = invalid input.`
const LIMIT = 10 * 1024 * 1024

function parseArgs(args          ) {
  let index                    
  let contract                    
  let json = false
  for (let i = 0; i < args.length; i++) {
    const flag = args[i]
    if (flag === '--json' && !json) json = true
    else if ((flag === '--index' && !index) || (flag === '--contract' && !contract)) {
      const file = args[++i]
      if (!file || file.startsWith('--')) throw new Error(`Missing path for ${flag}`)
      if (flag === '--index') index = file
      else contract = file
    } else throw new Error(`Unknown or duplicate argument: ${flag}`)
  }
  if (!index || !contract) throw new Error('Both --index and --contract are required')
  return { index, contract, json }
}

async function readJson(path        , label        )                   {
  const file = await open(path, 'r')
  try {
    const stat = await file.stat()
    if (!stat.isFile() || stat.size > LIMIT) throw new Error(`${label} must be a regular file of at most 10 MiB`)
    let size = 0
    const chunks           = []
    for await (const chunk of file.createReadStream({ autoClose: false })) {
      size += chunk.length
      if (size > LIMIT) throw new Error(`${label} exceeds 10 MiB`)
      chunks.push(chunk)
    }
    try { return JSON.parse(Buffer.concat(chunks).toString('utf8').replace(/^\uFEFF/, '')) }
    catch { throw new Error(`${label} does not contain valid JSON`) }
  } finally { await file.close() }
}

const args = process.argv.slice(2)
try {
  if (args.length === 1 && (args[0] === '--help' || args[0] === '-h')) console.log(HELP)
  else {
    const opts = parseArgs(args)
    const [index, contract] = await Promise.all([readJson(opts.index, 'Storybook index'), readJson(opts.contract, 'Contract')])
    const result = checkStates(index, contract)
    console.log(opts.json ? JSON.stringify(result) : formatReport(result))
    process.exitCode = result.status === 'pass' ? 0 : 1
  }
} catch (error) {
  const message = error instanceof Error ? error.message : String(error)
  if (args.includes('--json')) console.log(JSON.stringify({ status: 'invalid', error: message }))
  else console.error(`ERROR · ${message}\n${HELP}`)
  process.exitCode = 2
}
