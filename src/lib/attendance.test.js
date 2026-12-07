import assert from 'node:assert/strict'
import test from 'node:test'
import { attendanceRowsToInsert } from './attendance.js'

test('attendance batch contains only unrecorded students from the selected section', () => {
  const students = [
    { id: 'student-a', seccion_id: 'section-a' },
    { id: 'student-b', seccion_id: 'section-a' },
    { id: 'student-c', seccion_id: 'section-b' },
  ]

  assert.deepEqual(
    attendanceRowsToInsert(
      students,
      'section-a',
      '2026-03-10',
      ['student-a'],
      { 'student-b': 'ausente', 'student-c': 'presente' },
    ),
    [{
      seccion_id: 'section-a',
      estudiante_id: 'student-b',
      fecha: '2026-03-10',
      estado: 'ausente',
    }],
  )
})
