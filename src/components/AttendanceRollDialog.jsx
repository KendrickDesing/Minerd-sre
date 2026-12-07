import { useEffect, useMemo, useState } from 'react'
import { ClipboardCheck, X } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { today } from '../lib/dates'
import { attendanceRowsToInsert } from '../lib/attendance'

const attendanceStates = [
  { value: 'presente', label: 'Presente' },
  { value: 'ausente', label: 'Ausente' },
  { value: 'tardanza', label: 'Tardanza' },
  { value: 'excusa', label: 'Excusa' },
  { value: 'retiro', label: 'Retiro' },
]

export default function AttendanceRollDialog({ sections, students, initialSection, onClose, onSaved }) {
  const [sectionId, setSectionId] = useState(initialSection || sections[0]?.id || '')
  const [date, setDate] = useState(today())
  const [existingIds, setExistingIds] = useState(new Set())
  const [states, setStates] = useState({})
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const sectionStudents = useMemo(
    () => students.filter((student) => student.seccion_id === sectionId),
    [students, sectionId],
  )

  useEffect(() => {
    let active = true
    async function loadExisting() {
      if (!sectionId || !date) {
        setExistingIds(new Set())
        setStates({})
        setLoading(false)
        return
      }
      setLoading(true)
      setError('')
      try {
        const { data, error: loadError } = await supabase.from('asistencia')
          .select('estudiante_id')
          .eq('seccion_id', sectionId)
          .eq('fecha', date)
        if (loadError) throw loadError
        if (!active) return
        const recorded = new Set((data || []).map((row) => row.estudiante_id))
        setExistingIds(recorded)
        setStates(Object.fromEntries(
          sectionStudents
            .filter((student) => !recorded.has(student.id))
            .map((student) => [student.id, 'presente']),
        ))
      } catch (loadError) {
        if (active) setError(`No se pudo consultar la asistencia existente: ${loadError.message}`)
      } finally {
        if (active) setLoading(false)
      }
    }
    loadExisting()
    return () => { active = false }
  }, [sectionId, date, sectionStudents])

  async function submit(event) {
    event.preventDefault()
    const records = attendanceRowsToInsert(students, sectionId, date, existingIds, states)
    if (!sectionId || !records.length || records.some((record) => !record.estado)) {
      setError('Selecciona una sección y un estado para cada estudiante pendiente.')
      return
    }
    setSaving(true)
    setError('')
    try {
      const { error: saveError } = await supabase.from('asistencia').insert(records)
      if (saveError) throw saveError
      onSaved(records.length)
    } catch (saveError) {
      setError(`No se guardó el pase de lista. ${saveError.message}`)
    } finally {
      setSaving(false)
    }
  }

  return <div className="modal-backdrop" onMouseDown={(event) => {
    if (event.target === event.currentTarget && !saving) onClose()
  }}>
    <form className="data-dialog attendance-roll-dialog" onSubmit={submit}>
      <div className="drawer-header">
        <div><p className="panel-kicker">Asistencia diaria</p><h2>Pasar lista</h2></div>
        <button type="button" className="icon-button" onClick={onClose} aria-label="Cerrar pase de lista" disabled={saving}><X size={19} /></button>
      </div>
      <div className="dialog-fields">
        <label>Sección
          <select value={sectionId} onChange={(event) => setSectionId(event.target.value)} required>
            <option value="">Selecciona…</option>
            {sections.map((section) => <option value={section.id} key={section.id}>{section.nombre || sectionName(section)} · {section.anio_escolar}</option>)}
          </select>
        </label>
        <label>Fecha<input type="date" value={date} onChange={(event) => setDate(event.target.value)} required /></label>
        <div className="attendance-roll-list full">
          <div className="attendance-roll-summary">
            <strong>{sectionStudents.length - existingIds.size} pendientes</strong>
            <span>{existingIds.size} con asistencia registrada</span>
          </div>
          {loading
            ? <p className="field-help">Consultando registros existentes…</p>
            : sectionStudents.length
              ? <div className="attendance-roll-rows">{sectionStudents.map((student) => (
                <label key={student.id} className={existingIds.has(student.id) ? 'attendance-roll-recorded' : ''}>
                  <span>{studentName(student)}</span>
                  {existingIds.has(student.id)
                    ? <small>Registrada</small>
                    : <select value={states[student.id] || ''} onChange={(event) => setStates((current) => ({ ...current, [student.id]: event.target.value }))} required>
                      <option value="">Selecciona estado</option>
                      {attendanceStates.map((state) => <option key={state.value} value={state.value}>{state.label}</option>)}
                    </select>}
                </label>
              ))}</div>
              : <p className="field-help">No hay estudiantes asignados a esta sección.</p>}
        </div>
        {error && <p className="attendance-roll-error full" role="alert">{error}</p>}
      </div>
      <div className="dialog-actions">
        <button type="button" className="secondary-button" onClick={onClose} disabled={saving}>Cancelar</button>
        <button type="submit" className="primary-button" disabled={saving || loading || sectionStudents.length === existingIds.size}>
          <ClipboardCheck size={16} />{saving ? 'Guardando…' : 'Guardar pase de lista'}
        </button>
      </div>
    </form>
  </div>
}

function studentName(student) {
  return [student.nombres, student.apellidos].filter(Boolean).join(' ') || student.matricula || 'Estudiante'
}

function sectionName(section) {
  return [section.grado, section.nombre].filter(Boolean).join(' · ') || 'Sección'
}
