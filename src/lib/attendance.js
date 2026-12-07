export function attendanceRowsToInsert(students, sectionId, date, existingIds, states) {
  const recorded = new Set(existingIds)
  return students
    .filter((student) => student.seccion_id === sectionId && !recorded.has(student.id))
    .map((student) => ({
      seccion_id: sectionId,
      estudiante_id: student.id,
      fecha: date,
      estado: states[student.id],
    }))
}
