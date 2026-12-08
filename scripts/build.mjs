import { stripTypeScriptTypes } from 'node:module'
import { chmod, mkdir, readFile, writeFile } from 'node:fs/promises'
const root = new URL('../', import.meta.url)
const read = path => readFile(new URL(path, root), 'utf8')
const write = (path, data) => writeFile(new URL(path, root), data)
const core = stripTypeScriptTypes(await read('src/check.ts')).replace(/^export /gm, '')
const cli = stripTypeScriptTypes(await read('src/cli.ts')).replace(/^#![^\n]*\n/, '').replace(/^import \{ checkStates, formatReport \} from '\.\/check\.ts'[^\n]*\n/m, '')
const [contract, missing, complete] = await Promise.all(['contract.json', 'index-missing.json', 'index-complete.json'].map(async name => JSON.parse(await read('fixtures/'+name))))
const page = await read('src/preview.html')
await mkdir(new URL('dist/', root), {recursive: true})
await write('dist/story-state-check.mjs', '#!/usr/bin/env node\n'+core+'\n'+cli)
await chmod(new URL('dist/story-state-check.mjs', root), 0o755)
await write('dist/story-state-check.html', page.replace('/* __ENGINE__ */', () => core).replace('/* __SAMPLES__ */', () => 'const samples = '+JSON.stringify({contract,missing,complete}).replaceAll('<','\\u003c')+';'))
