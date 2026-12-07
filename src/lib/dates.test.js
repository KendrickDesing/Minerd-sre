import assert from 'node:assert/strict'
import test from 'node:test'
import { formatDate, today } from './dates.js'

test('today uses the school calendar date rather than UTC', () => {
  assert.equal(today(new Date('2026-12-07T01:00:00.000Z')), '2026-12-06')
})

test('date-only values do not shift to the previous day in the school timezone', () => {
  assert.equal(formatDate('2026-12-06', 'en-US'), 'Dec 6, 2026')
})

test('timestamps are formatted in the school timezone', () => {
  assert.equal(formatDate('2026-12-07T01:00:00.000Z', 'en-US'), 'Dec 6, 2026')
})
