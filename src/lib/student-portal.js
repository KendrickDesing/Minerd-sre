const absenceStates = new Set(['ausente', 'absence', 'absent'])
const lateStates = new Set(['tardanza', 'tarde', 'retraso'])

export function summarizeStudentAttendance(records = []) {
  const counts = { present: 0, absent: 0, late: 0, excused: 0, withdrawn: 0, recorded: records.length }
  for (const record of records) {
    const state = String(record.estado || '').trim().toLowerCase()
    if (state === 'presente') counts.present += 1
    else if (absenceStates.has(state)) counts.absent += 1
    else if (lateStates.has(state)) counts.late += 1
    else if (state === 'excusa') counts.excused += 1
    else if (state === 'retiro') counts.withdrawn += 1
  }
  const rateDays = counts.present + counts.absent + counts.late
  counts.attendanceRate = rateDays
    ? Math.round(((counts.present + counts.late) / rateDays) * 1000) / 10
    : null
  return counts
}

export function summarizeGradeRows(rows = [], valueFor = (row) => row.nota) {
  const values = rows.map((row) => {
    const value = valueFor(row)
    return value === null || value === undefined || value === '' ? Number.NaN : Number(value)
  }).filter((value) => Number.isFinite(value))
  return {
    count: values.length,
    average: values.length
      ? Math.round((values.reduce((sum, value) => sum + value, 0) / values.length) * 100) / 100
      : null,
  }
}
