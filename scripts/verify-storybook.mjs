import { spawnSync } from 'node:child_process'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
const root = fileURLToPath(new URL('../', import.meta.url))
const run = (args, opts = {}) => spawnSync(process.execPath, args, {cwd: root, encoding:'utf8', ...opts})
const sb = join(root, 'node_modules', 'storybook', 'dist', 'bin', 'dispatcher.js')
for (const [mode, expected] of [['missing', 1], ['complete', 0]]) {
  const dist = `storybook-static-${mode}`
  const build = run([sb, 'build', '--output-dir', dist, '--disable-telemetry', '--quiet'], {
    env: { ...process.env, STORY_STATE_INCLUDE_ERROR: mode === 'complete' ? '1' : '0', STORYBOOK_DISABLE_TELEMETRY: '1' }
  })
  if (build.status !== 0) throw new Error(`Storybook build failed (${mode}): ${build.error ?? ''}\n${build.stdout}\n${build.stderr}`)
  const check = run(['dist/story-state-check.mjs', '--index', `${dist}/index.json`, '--contract', 'fixtures/contract.json', '--json'])
  if (check.status !== expected) throw new Error(`Expected exit ${expected}, got ${check.status}: ${check.stdout}\n${check.stderr}`)
  const report = JSON.parse(check.stdout)
  if (report.expected !== 4 || report.present !== (mode === 'missing' ? 3 : 4) || (mode === 'missing' && report.missing[0]?.storyId !== 'dashboard-orders-table--error')) throw new Error(JSON.stringify(report))
  console.log(`Actual Storybook build / ${mode} / exit ${check.status}: ${JSON.stringify(report)}`)
}
