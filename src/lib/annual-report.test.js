import test from 'node:test'
import assert from 'node:assert/strict'
import { summarizeAnnualAttendance } from './annual-report.js'

test('summarizes recorded attendance without treating unrecorded days as absences', () => {
  const summaries = summarizeAnnualAttendance(
    [{ id: 'student-1' }, { id: 'student-2' }],
    [
      { estudiante_id: 'student-1', estado: 'presente' },
      { estudiante_id: 'student-1', estado: 'A' },
      { estudiante_id: 'student-1', estado: 'tarde' },
      { estudiante_id: 'student-2', estado: 'presente' },
      { estudiante_id: 'outside-section', estado: 'ausente' },
    ],
  )

  assert.deepEqual(summaries.get('student-1'), {
    presente: 1,
    ausente: 1,
    tardanza: 1,
    excusa: 0,
    retiro: 0,
    total: 3,
    porcentaje: 33.33,
  })
  assert.equal(summaries.get('student-2').porcentaje, 100)
})

test('leaves attendance percentage blank when the student has no recorded days', () => {
  const summaries = summarizeAnnualAttendance([{ id: 'student-1' }], [])
  assert.equal(summaries.get('student-1').porcentaje, null)
  assert.equal(summaries.get('student-1').total, 0)
})
