import assert from 'node:assert/strict'
import test from 'node:test'
import { summarizeGradeRows, summarizeStudentAttendance } from './student-portal.js'

test('student attendance summary counts captured states and uses attended/absent days for the rate', () => {
  assert.deepEqual(summarizeStudentAttendance([
    { estado: 'presente' },
    { estado: 'ausente' },
    { estado: 'tardanza' },
    { estado: 'excusa' },
    { estado: 'retiro' },
    { estado: 'pendiente' },
  ]), {
    present: 1,
    absent: 1,
    late: 1,
    excused: 1,
    withdrawn: 1,
    recorded: 6,
    attendanceRate: 66.7,
  })
})

test('student attendance summary does not imply a rate with no captured records', () => {
  assert.deepEqual(summarizeStudentAttendance(), {
    present: 0,
    absent: 0,
    late: 0,
    excused: 0,
    withdrawn: 0,
    recorded: 0,
    attendanceRate: null,
  })
})

test('grade summary ignores missing values and reports how many contributed', () => {
  assert.deepEqual(summarizeGradeRows([{ nota: 80 }, { nota: null }, { nota: 91 }]), {
    count: 2,
    average: 85.5,
  })
})
