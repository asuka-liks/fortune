import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

test('部署说明统一引用持久卷方案，避免重建时丢失账本', () => {
  for (const path of ['AGENTS.md', 'HANDOVER.md', 'README.md', 'CLAUDE.md']) {
    const doc = readFileSync(path, 'utf8')
    assert.ok(doc.includes('docs/PAYMENTS.md') && !/docker run[^\n]*--name fortune\b/.test(doc), path)
  }
  const deploy = readFileSync('docs/PAYMENTS.md', 'utf8')
  assert.match(deploy, /docker run .*127\.0\.0\.1:3000:3000 .*fortune-data:\/app\/\.data/)
  assert.ok(deploy.includes('docker inspect') && deploy.includes('备份'))
})
