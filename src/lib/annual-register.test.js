import test from 'node:test'
import assert from 'node:assert/strict'
import { buildAnnualRegisterRows } from './annual-register.js'

test('builds a year and section scoped roster, retaining students without a final result', () => {
  const students = [
    { id: 'a', seccion_id: 's1', numero_lista: 3, nombres: 'Ana' },
    { id: 'b', seccion_id: 's1', numero_lista: 4, nombres: 'Beto' },
    { id: 'c', seccion_id: 's2', numero_lista: 1, nombres: 'Cora' },
  ]
  const sections = [
    { id: 's1', grado: '4to', seccion: 'A', anio_escolar: '2025-2026' },
    { id: 's2', grado: '4to', seccion: 'B', anio_escolar: '2024-2025' },
  ]
  const closures = [
    { estudiante_id: 'a', anio_escolar: '2025-2026', resultado: 'aprobado', observaciones: 'Bien' },
    { estudiante_id: 'b', anio_escolar: '2024-2025', resultado: 'repitente' },
  ]

  assert.deepEqual(buildAnnualRegisterRows({
    students,
    sections,
    closures,
    schoolYear: '2025-2026',
    sectionId: 's1',
  }), [
    {
      ...students[0],
      orden: 3,
      seccion_nombre: '4to A',
      resultado: 'aprobado',
      observaciones: 'Bien',
    },
    {
      ...students[1],
      orden: 4,
      seccion_nombre: '4to A',
      resultado: '',
      observaciones: '',
    },
  ])
})

test('returns no roster when no section belongs to the selected school year', () => {
  assert.deepEqual(buildAnnualRegisterRows({
    students: [{ id: 'a', seccion_id: 's1' }],
    sections: [{ id: 's1', grado: '4to', seccion: 'A', anio_escolar: '2024-2025' }],
    closures: [],
    schoolYear: '2025-2026',
    sectionId: '',
  }), [])
})
