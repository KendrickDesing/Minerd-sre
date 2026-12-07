import assert from 'node:assert/strict'
import test from 'node:test'
import { fetchAllRows } from './pagination.js'

test('fetchAllRows requests stable ranges until the final partial page', async () => {
  const source = Array.from({ length: 5 }, (_, index) => index + 1)
  const ranges = []
  const rows = await fetchAllRows(() => ({
    range: async (start, end) => {
      ranges.push([start, end])
      return { data: source.slice(start, end + 1), error: null }
    },
  }), 2)

  assert.deepEqual(rows, source)
  assert.deepEqual(ranges, [[0, 1], [2, 3], [4, 5]])
})

test('fetchAllRows surfaces backend errors', async () => {
  const failure = new Error('query failed')
  await assert.rejects(
    fetchAllRows(() => ({ range: async () => ({ data: null, error: failure }) })),
    failure,
  )
})
