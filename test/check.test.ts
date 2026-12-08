import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { checkStates } from '../src/check.ts'

const idx = (entries: Record<string, unknown> = {}) => ({v: 5, entries})
const contract = {version: 1, components: {'dashboard-orders-table': ['default','error']}}
const story = (id: string, type = 'story') => ({id, type})
test('actual story recognized but a docs entry with matching ID does not count', () => {
  const match = 'dashboard-orders-table--default'
  const missing = 'dashboard-orders-table--error'
  assert.deepEqual(checkStates(idx({[match]:story(match),[missing]:story(missing,'docs')}), contract),
    {status:'missing',expected:2,present:1,missing:[{component:'dashboard-orders-table', state:'error',storyId:missing}]})
})
test('an unrelated component or longer suffix does not satisfy a requirement', () => {
  const id = 'dashboard-orders-table--error-state'
  const other = 'dashboard-users-table--error'
  assert.equal(checkStates(idx({[id]:story(id),[other]:story(other)}),contract).present,0)
})
test('deterministic order across component keys and state array order', () => {
  assert.deepEqual(checkStates(idx(),{version:1,components:{ z:['z','a'],a:['z','a'] }}).missing.map(x=>x.storyId), ['a--a','a--z','z--a','z--z'])
})
test('invalid inputs never pass, including empty contracts and duplicate states', () => {
  assert.throws(()=>checkStates({v:4,entries:{}}, contract), /expected v: 5/)
  assert.throws(()=>checkStates(idx({'foo':story('bar')}), contract), /Invalid Storybook entry/)
  assert.throws(()=>checkStates(idx(),{version:1,components:{}}), /must contain/)
  assert.throws(()=>checkStates(idx(),{version:1,components:{a:['x','x']}}), /Duplicate state/)
  assert.throws(()=>checkStates(idx(),{version:1,components:{a:['x--x']}}), /Invalid state/)
})
const call = (...args: string[]) => spawnSync(process.execPath,['dist/story-state-check.mjs',...args],{encoding:'utf8'})
const files = (fixture: string) => ['--index', 'fixtures/'+fixture, '--contract','fixtures/contract.json']
test('standalone CLI emits exit 1 and identifies the missing story',()=>{
  const r = call(...files('index-missing.json'))
  assert.equal(r.status,1)
  assert.match(r.stdout,/MISSING · 3\/4.*\n  - dashboard-orders-table--error/)
  assert.equal(r.stderr,'')
})
test('standalone CLI JSON mode emits exit 0 only for a complete fixture',()=>{
  const r = call(...files('index-complete.json'),'--json')
  assert.equal(r.status,0)
  assert.deepEqual(JSON.parse(r.stdout),{status:'pass',expected:4,present:4,missing:[]})
})
test('standalone CLI emits exit 2 and a machine-readable invalid report',()=>{
  const r = call(...files('does-not-exist.json'),'--json')
  assert.equal(r.status,2)
  assert.equal(JSON.parse(r.stdout).status,'invalid')
})
test('CLI handles invalid flags and help distinctly',()=>{
  assert.equal(call('--index','--contract').status,2)
  assert.match(call('--help').stdout,/Exit codes/)
  assert.equal(call('--help').status,0)
})
