import { useEffect, useState } from 'react'
import { BookOpen, CalendarDays, GraduationCap, KeyRound, LogOut, MessageSquare, Moon, Shield, Sun, UserRound } from 'lucide-react'
import { supabase } from './lib/supabase'
import { formatDate } from './lib/dates'
import { summarizeGradeRows, summarizeStudentAttendance } from './lib/student-portal'
import CommunityPage from './CommunityPage'
import './StudentPortal.css'

const emptySummary = {
  student: null,
  section: null,
  center: null,
  attendance: [],
  periodGrades: [],
  academicGrades: [],
  technicalGrades: [],
  specialEvaluations: [],
  notices: [],
}

function averageTechnicalGrade(row) {
  if (row.puntos === null || row.puntos === undefined || row.puntos === '') return null
  const points = Number(row.puntos)
  const maximum = Number(row.puntos_maximos)
  return Number.isFinite(points) && Number.isFinite(maximum) && maximum > 0
    ? (points / maximum) * 100
    : null
}

function gradeText(value) {
  return value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value))
    ? Number(value).toFixed(2).replace(/\.?0+$/, '')
    : '—'
}

export default function StudentPortal({ studentId, onSignOut, theme = 'light', onToggleTheme }) {
  const [summary, setSummary] = useState(emptySummary)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [passwordEditorOpen, setPasswordEditorOpen] = useState(false)
  const [newPassword, setNewPassword] = useState('')
  const [passwordConfirmation, setPasswordConfirmation] = useState('')
  const [passwordError, setPasswordError] = useState('')
  const [passwordNotice, setPasswordNotice] = useState('')
  const [passwordSaving, setPasswordSaving] = useState(false)
  const [communityOpen, setCommunityOpen] = useState(false)

  useEffect(() => {
    let active = true

    async function loadSummary() {
      setLoading(true)
      setError('')
      try {
        const { data, error: summaryError } = await supabase.rpc('portal_estudiante_resumen')
        if (summaryError) throw summaryError
        if (!data?.student || data.student.id !== studentId) {
          throw new Error('No se pudo validar el expediente vinculado a esta cuenta.')
        }
        if (active) setSummary({ ...emptySummary, ...data })
      } catch (loadError) {
        if (active) setError(loadError?.message || 'No se pudo cargar el portal estudiantil.')
      } finally {
        if (active) setLoading(false)
      }
    }

    loadSummary()
    return () => { active = false }
  }, [studentId])

  const attendance = summarizeStudentAttendance(summary.attendance)
  const academic = summarizeGradeRows(summary.academicGrades)
  const technical = summarizeGradeRows(summary.technicalGrades, averageTechnicalGrade)
  const recentAttendance = summary.attendance.slice(0, 12)

  async function handlePasswordChange(event) {
    event.preventDefault()
    setPasswordError('')
    setPasswordNotice('')
    if (newPassword.length < 8) {
      setPasswordError('La contraseña debe tener al menos 8 caracteres.')
      return
    }
    if (newPassword !== passwordConfirmation) {
      setPasswordError('Las contraseñas no coinciden.')
      return
    }

    setPasswordSaving(true)
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password: newPassword })
      if (updateError) throw updateError
      setNewPassword('')
      setPasswordConfirmation('')
      setPasswordEditorOpen(false)
      setPasswordNotice('Tu contraseña se actualizó correctamente.')
    } catch (updateError) {
      setPasswordError(updateError?.message || 'No se pudo actualizar la contraseña.')
    } finally {
      setPasswordSaving(false)
    }
  }

  return <main className="student-portal">
    <header className="student-portal-header">
      <a className="student-portal-brand" href="#" onClick={(event) => event.preventDefault()}>
        <span><GraduationCap size={22} /></span>
        <span><strong>Registro Escolar</strong><small>{summary.center?.nombre || 'Portal del estudiante'}</small></span>
      </a>
      <div className="student-header-actions">
        {onToggleTheme && (
          <button
            className="student-theme-toggle"
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
            title={theme === 'dark' ? 'Modo claro' : 'Modo oscuro'}
          >
            {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
          </button>
        )}
        <button className="student-community-toggle" type="button" onClick={() => setCommunityOpen((open) => !open)} aria-pressed={communityOpen}>
          <MessageSquare size={16} /><span>{communityOpen ? 'Mi expediente' : 'Comunidad Escolar'}</span>
        </button>
        <button className="student-password-toggle" onClick={() => {
          setPasswordEditorOpen((open) => !open)
          setPasswordError('')
          setPasswordNotice('')
        }} aria-label="Cambiar contraseña" aria-expanded={passwordEditorOpen}>
          <KeyRound size={16} /><span className="student-password-label">Cambiar contraseña</span>
        </button>
        <button className="student-signout" onClick={onSignOut}><LogOut size={16} /> Cerrar sesión</button>
      </div>
    </header>

    {communityOpen ? <div className="student-community-content"><CommunityPage /></div> : <>
    {passwordEditorOpen && <form className="student-password-form" onSubmit={handlePasswordChange}>
      <div className="student-password-form-heading">
        <div><p className="student-eyebrow">Seguridad de la cuenta</p><h2>Cambiar contraseña</h2></div>
        <button type="button" className="student-password-cancel" onClick={() => setPasswordEditorOpen(false)}>Cancelar</button>
      </div>
      <div className="student-password-fields">
        <label>Nueva contraseña<input type="password" autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} required minLength={8} /></label>
        <label>Confirmar contraseña<input type="password" autoComplete="new-password" value={passwordConfirmation} onChange={(event) => setPasswordConfirmation(event.target.value)} required minLength={8} /></label>
      </div>
      {passwordError && <p className="student-password-message error" role="alert">{passwordError}</p>}
      <button className="student-password-save" type="submit" disabled={passwordSaving}>{passwordSaving ? 'Guardando…' : 'Guardar contraseña'}</button>
    </form>}
    {passwordNotice && <p className="student-password-message success" role="status">{passwordNotice}</p>}

    <section className="student-welcome">
      <div>
        <p className="student-eyebrow">Portal estudiantil</p>
        <h1>Hola, {summary.student ? `${summary.student.nombres} ${summary.student.apellidos}` : 'estudiante'}</h1>
        <p>{summary.section
          ? `${summary.section.grado || ''} ${summary.section.seccion || ''} · Año escolar ${summary.section.anio_escolar || '—'}`
          : 'Consulta tus calificaciones y asistencia.'}</p>
      </div>
      <div className="student-identity"><UserRound size={17} /><span>Matrícula <strong>{summary.student?.matricula || '—'}</strong></span></div>
    </section>

    {error && <div className="student-error"><Shield size={16} />{error}</div>}
    {loading
      ? <div className="student-loading">Cargando expediente…</div>
      : <>
        <section className="student-stat-grid" aria-label="Resumen académico y de asistencia">
          <StatCard label="Asistencia registrada" value={`${attendance.recorded}`} detail="registros capturados" icon={CalendarDays} />
          <StatCard label="Asistencia" value={attendance.attendanceRate === null ? '—' : `${attendance.attendanceRate}%`} detail={`${attendance.present} presentes · ${attendance.late} tardanzas · ${attendance.absent} ausencias`} icon={Shield} />
          <StatCard label="Tardanzas" value={attendance.late} detail="registros de tardanza" icon={CalendarDays} />
          <StatCard label="Promedio académico" value={academic.average === null ? '—' : gradeText(academic.average)} detail={`${academic.count} calificaciones registradas`} icon={BookOpen} />
          <StatCard label="Promedio técnico" value={technical.average === null ? '—' : `${gradeText(technical.average)}%`} detail={`${technical.count} actividades evaluadas`} icon={GraduationCap} />
        </section>

        <div className="student-content-grid">
          <section className="student-card">
            <div className="student-card-heading"><div><p className="student-eyebrow">Registro académico</p><h2>Calificaciones</h2></div><BookOpen size={19} /></div>
            <GradeTable title="Académicas" rows={summary.academicGrades} columns={[
              ['Asignatura / competencia', (row) => [row.asignatura, row.asignatura ? row.competencia : null].filter(Boolean).join(' · ') || row.competencia],
              ['Período', (row) => row.periodo],
              ['Nota', (row) => gradeText(row.nota)],
            ]} />
            <GradeTable title="Técnicas" rows={summary.technicalGrades} columns={[
              ['Módulo / resultado', (row) => [row.asignatura, row.resultado].filter(Boolean).join(' · ')],
              ['Actividad', (row) => row.actividad],
              ['Puntos', (row) => `${gradeText(row.puntos)} / ${gradeText(row.puntos_maximos)}`],
              ['Porcentaje', (row) => {
                const percentage = averageTechnicalGrade(row)
                return percentage === null ? '—' : `${gradeText(percentage)}%`
              }],
            ]} />
            {summary.periodGrades.length > 0 && <GradeTable title="Calificaciones por período" rows={summary.periodGrades} columns={[
              ['Resultado', (row) => row.resultado],
              ['Período', (row) => row.periodo],
              ['Nota', (row) => gradeText(row.nota)],
            ]} />}
            <p className="student-footnote">Los promedios se calculan solo con notas registradas; no sustituyen el resultado oficial del centro.</p>
          </section>

          <section className="student-card">
            <div className="student-card-heading"><div><p className="student-eyebrow">Control diario</p><h2>Asistencia</h2></div><CalendarDays size={19} /></div>
            <div className="student-attendance-breakdown">
              <span><strong>{attendance.present}</strong> presentes</span>
              <span><strong>{attendance.absent}</strong> ausencias</span>
              <span><strong>{attendance.late}</strong> tardanzas</span>
              <span><strong>{attendance.excused}</strong> excusas</span>
            </div>
            <div className="student-record-list">
              {recentAttendance.map((record) => <div className="student-record-row" key={record.id}>
                <time>{formatDate(record.fecha)}</time><AttendanceBadge state={record.estado} />
              </div>)}
              {!recentAttendance.length && <p className="student-empty">Aún no hay registros de asistencia.</p>}
            </div>
            {summary.attendance.length > recentAttendance.length && <p className="student-footnote">Mostrando los 12 registros más recientes; los indicadores consideran todo el historial capturado.</p>}
            <p className="student-footnote">El porcentaje se calcula solo con registros presentes, tardanzas y ausencias. Excusas, retiros y días sin captura no forman parte del denominador.</p>
          </section>
        </div>

        <div className="student-content-grid student-content-secondary">
          <section className="student-card">
            <div className="student-card-heading"><div><p className="student-eyebrow">Evaluaciones</p><h2>Completivas y extraordinarias</h2></div><BookOpen size={19} /></div>
            <div className="student-record-list">
              {summary.specialEvaluations.map((evaluation) => <div className="student-evaluation" key={evaluation.id}>
                <div><strong>{evaluation.asignatura || 'Asignatura'}</strong><span>{evaluation.area === 'tecnica' ? 'Técnica' : 'Académica'} · {evaluation.tipo} · {evaluation.anio_escolar}</span></div>
                <div><AttendanceBadge state={evaluation.asistencia} /><strong>{evaluation.calificacion === null ? '—' : gradeText(evaluation.calificacion)}</strong></div>
              </div>)}
              {!summary.specialEvaluations.length && <p className="student-empty">No hay evaluaciones especiales registradas.</p>}
            </div>
          </section>

          <section className="student-card">
            <div className="student-card-heading"><div><p className="student-eyebrow">Comunicación</p><h2>Avisos de seguimiento</h2></div><Shield size={19} /></div>
            <div className="student-record-list">
              {summary.notices.map((notice) => <article className="student-notice" key={notice.id}>
                <div><strong>{notice.titulo}</strong><time>{formatDate(notice.fecha)}</time></div>
                <p>{notice.mensaje}</p>
              </article>)}
              {!summary.notices.length && <p className="student-empty">No hay avisos de seguimiento para mostrar.</p>}
            </div>
            <p className="student-footnote">Este apartado muestra únicamente avisos redactados para ti. Las notas internas del personal permanecen privadas.</p>
          </section>
        </div>
      </>}

    <footer className="student-portal-footer"><Shield size={14} /> Tu expediente solo está disponible para la cuenta institucional vinculada.</footer>
    </>}
  </main>
}

function StatCard({ label, value, detail, icon: Icon }) {
  return <article className="student-stat-card"><span className="student-stat-icon"><Icon size={17} /></span><span className="student-stat-label">{label}</span><strong>{value}</strong><small>{detail}</small></article>
}

function GradeTable({ title, rows, columns }) {
  return <div className="student-grade-group">
    <h3>{title}</h3>
    {rows.length
      ? <div className="student-table-scroll"><table className="student-grade-table"><thead><tr>{columns.map(([label]) => <th key={label}>{label}</th>)}</tr></thead>
        <tbody>{rows.map((row) => <tr key={row.id}>{columns.map(([label, render]) => <td key={label}>{render(row) || '—'}</td>)}</tr>)}</tbody>
      </table></div>
      : <p className="student-empty">No hay calificaciones registradas.</p>}
  </div>
}

function AttendanceBadge({ state }) {
  const value = String(state || '').toLowerCase()
  const label = ({ presente: 'Presente', ausente: 'Ausente', tardanza: 'Tardanza', tarde: 'Tardanza', retraso: 'Tardanza', excusa: 'Excusa', retiro: 'Retiro' })[value] || state || '—'
  const tone = ['presente'].includes(value) ? 'positive' : ['ausente'].includes(value) ? 'negative' : ['tardanza', 'tarde', 'retraso'].includes(value) ? 'warning' : 'neutral'
  return <span className={`student-attendance-badge ${tone}`}>{label}</span>
}
