export function buildAnnualRegisterRows({ students, sections, closures, schoolYear, sectionId }) {
  const sectionById = new Map(sections.map((section) => [section.id, section]))
  const closureByStudent = new Map(
    closures
      .filter((closure) => closure.anio_escolar === schoolYear)
      .map((closure) => [closure.estudiante_id, closure]),
  )

  return students
    .filter((student) => {
      const section = sectionById.get(student.seccion_id)
      return (!sectionId || student.seccion_id === sectionId)
        && (!section?.anio_escolar || section.anio_escolar === schoolYear)
    })
    .map((student, index) => {
      const closure = closureByStudent.get(student.id)
      return {
        ...student,
        orden: student.numero_lista ?? index + 1,
        seccion_nombre: sectionById.get(student.seccion_id)
          ? `${sectionById.get(student.seccion_id).grado || ''} ${sectionById.get(student.seccion_id).seccion || ''}`.trim()
          : '—',
        resultado: closure?.resultado || '',
        observaciones: closure?.observaciones || '',
      }
    })
}
