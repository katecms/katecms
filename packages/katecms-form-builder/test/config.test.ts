import assert from 'node:assert/strict'
import test from 'node:test'
import { resolveFormBuilderConfig } from '../src/config.ts'

test('resolves form builder defaults and custom breakpoints', () => {
  const resolved = resolveFormBuilderConfig(undefined)
  assert.equal(resolved.config.uploadDir, '')
  assert.equal(resolved.config.maxFileBytes, 10 * 1024 * 1024)
  assert.deepEqual(resolved.config.breakpoints.map(item => item.name), ['phone', 'tablet', 'desktop'])
  assert.equal(resolved.config.breakpoints[0]?.maxWidth, 390)
  assert.equal(resolved.config.breakpoints[2]?.maxWidth, null)

  const custom = resolveFormBuilderConfig({
    maxFileBytes: 1024,
    uploadDir: ' /var/forms ',
    breakpoints: [
      { name: 'Desktop' },
      { name: 'mobile', label: 'Mobile', maxWidth: 480 },
    ],
  })
  assert.equal(custom.config.maxFileBytes, 1024)
  assert.equal(custom.config.uploadDir, '/var/forms')
  assert.deepEqual(custom.config.breakpoints, [
    { name: 'desktop', label: 'Desktop', maxWidth: null },
    { name: 'mobile', label: 'Mobile', maxWidth: 480 },
  ])
  assert.deepEqual(custom.warnings, [])
})
