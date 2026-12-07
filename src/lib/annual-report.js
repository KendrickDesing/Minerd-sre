const attendanceStates = {
  presente: 'presente',
  p: 'presente',
  ausente: 'ausente',
  a: 'ausente',
  tardanza: 'tardanza',
  tarde: 'tardanza',
  retraso: 'tardanza',
  t: 'tardanza',
  excusa: 'excusa',
  e: 'excusa',
  retiro: 'retiro',
  retirado: 'retiro',
  r: 'retiro',
}

export function summarizeAnnualAttendance(students, attendance) {
  const summaries = new Map(students.map((student) => [student.id, {
    presente: 0,
    ausente: 0,
    tardanza: 0,
    excusa: 0,
    retiro: 0,
    total: 0,
    porcentaje: null,
  }]))

  for (const record of attendance) {
    const summary = summaries.get(record.estudiante_id)
    if (!summary) continue
    summary.total += 1
    const state = attendanceStates[String(record.estado || '').toLocaleLowerCase()]
    if (state) summary[state] += 1
  }

  for (const summary of summaries.values()) {
    summary.porcentaje = summary.total
      ? Math.round((summary.presente / summary.total) * 10000) / 100
      : null
  }

  return summaries
}
