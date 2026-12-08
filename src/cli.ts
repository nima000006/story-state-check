#!/usr/bin/env node
import { open } from 'node:fs/promises'
import { checkStates, formatReport } from './check.ts'
const HELP = `Usage: story-state-check --index <index.json> --contract <contract.json> [--json]
Exit codes: 0 = all required stories found; 1 = missing required stories; 2 = invalid input.`
const LIMIT = 10 * 1024 * 1024

function parseArgs(args: string[]) {
  let index: string | undefined
  let contract: string | undefined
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

async function readJson(path: string, label: string): Promise<unknown> {
  const file = await open(path, 'r')
  try {
    const stat = await file.stat()
    if (!stat.isFile() || stat.size > LIMIT) throw new Error(`${label} must be a regular file of at most 10 MiB`)
    let size = 0
    const chunks: Buffer[] = []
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
