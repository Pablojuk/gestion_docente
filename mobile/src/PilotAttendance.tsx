import { useCallback, useEffect, useRef, useState } from 'react'
import { App as NativeApp } from '@capacitor/app'
import type { AcademicCapture, AcademicContext, AcademicSelection, AttendanceSync } from './academicContext'
import { fechaLocal } from '../../src/lib/asistencia'
import type { MarcaAsistencia, SesionAsistencia } from '../../src/features/asistencia/repository'
import {
  onAuthorizedAttendanceClosed, openAuthorizedAttendance, type AttendanceDraft,
  type AuthorizedAttendanceConnection, type AuthorizedSession, type AuthorizedStorageResult,
} from './localAttendance'

const unlockMessages: Record<Exclude<AuthorizedStorageResult['status'], 'open'>, string> = {
  verificationRequired: 'Protección preparada. Confirma otra vez para abrir el almacenamiento.',
  noPermit: 'Se requiere una autorización vigente.',
  locked: 'Aplicación bloqueada.',
  cancelled: 'Desbloqueo cancelado.',
  lockout: 'Android bloqueó temporalmente el desbloqueo.',
  unavailable: 'El desbloqueo seguro no está disponible.',
  noCredential: 'Configura una credencial segura en Android.',
  keyUnavailable: 'Se requiere recuperación autorizada. El borrador permanece cifrado.',
  busy: 'Ya hay un desbloqueo en curso.',
  biometric: 'Verifica la biometría en Android.',
  credential: 'Verifica la credencial segura del dispositivo.',
}

export type PilotClass = { record: SesionAsistencia; roster: AuthorizedSession }

export function usePilotAttendance(enabled: boolean) {
  const [academic, setAcademic] = useState<{ context: AcademicContext; remainingMs: number; snapshot: number; pending: number } | null>(null)
  const [sync, setSync] = useState<AttendanceSync>()
  const [academicNotice, setAcademicNotice] = useState('')
  const [sessions, setSessions] = useState<PilotClass[] | null>(null)
  const [selected, setSelected] = useState<PilotClass | null>(null)
  const [draft, setDraft] = useState<AttendanceDraft | null>(null)
  const [dirty, setDirty] = useState(false)
  const [hasSaved, setHasSaved] = useState(false)
  const [notice, setNotice] = useState(unlockMessages.locked)
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const connection = useRef<AuthorizedAttendanceConnection | null>(null)
  const mounted = useRef(false)
  const generation = useRef(0)
  const pending = useRef<number | null>(null)
  const previousRefresh = useRef(0)
  const refreshing = useRef(false)

  const clear = useCallback((message: string = unlockMessages.locked) => {
    const previous = connection.current
    connection.current = null
    generation.current += 1
    pending.current = null
    previousRefresh.current = 0
    setAcademic(null)
    setSync(undefined)
    setAcademicNotice('')
    setSessions(null)
    setSelected(null)
    setDraft(null)
    setDirty(false)
    setHasSaved(false)
    setBusy(false)
    setNotice(message)
    return previous
  }, [])

  useEffect(() => {
    if (!enabled) {
      clear()
      setReady(false)
      return
    }
    let active = true
    mounted.current = true
    const closeVisible = () => {
      if (!active || connection.current === null) return
      void clear()?.close().catch(() => undefined)
    }
    const storage = onAuthorizedAttendanceClosed(event => {
      if (active && connection.current?.matchesClosure(event)) clear()
    }).then(handle => {
      if (active) setReady(true)
      return handle
    }).catch(() => {
      if (active) setNotice('No se pudo verificar el bloqueo de Android.')
      return undefined
    })
    const app = NativeApp.addListener('appStateChange', ({ isActive }) => {
      if (!isActive) closeVisible()
    }).catch(() => undefined)
    const visibility = () => { if (document.hidden) closeVisible() }
    document.addEventListener('visibilitychange', visibility)
    return () => {
      active = false
      mounted.current = false
      generation.current += 1
      pending.current = null
      const previous = connection.current
      connection.current = null
      void previous?.close().catch(() => undefined)
      document.removeEventListener('visibilitychange', visibility)
      void storage.then(handle => handle?.remove()).catch(() => undefined)
      void app.then(handle => handle?.remove()).catch(() => undefined)
    }
  }, [clear, enabled])

  function current(version: number) {
    return mounted.current && !document.hidden && generation.current === version
  }

  function begin() {
    const version = ++generation.current
    pending.current = version
    setBusy(true)
    return version
  }

  function finish(version: number) {
    if (mounted.current && pending.current === version) {
      pending.current = null
      setBusy(false)
    }
  }

  async function unlock() {
    if (!enabled || !ready || pending.current !== null || connection.current !== null) return
    const version = begin()
    setNotice('Confirma el desbloqueo seguro en Android.')
    try {
      const result = await openAuthorizedAttendance()
      if (!current(version)) {
        if (result.status === 'open') void result.storage.close().catch(() => undefined)
        return
      }
      if (result.status !== 'open') {
        setNotice(unlockMessages[result.status])
        return
      }
      connection.current = result.storage
      const allowed = await result.storage.listSessions()
      const classes = await Promise.all(allowed.map(async roster => {
        const record = await result.storage.readSession(roster.id)
        return record ? { roster, record } : null
      }))
      if (!current(version)) return
      setSessions(classes.filter((item): item is PilotClass => item !== null))
      setNotice('Almacenamiento autorizado.')
    } catch {
      if (current(version)) void clear('Aplicación bloqueada. Vuelve a desbloquear para continuar.')?.close().catch(() => undefined)
    } finally {
      finish(version)
    }
  }

  useEffect(() => {
    if (!academic) return
    const expires = window.setTimeout(() => {
      setAcademic(null)
      setAcademicNotice('Actualiza el horario para volver a consultar los datos académicos.')
    }, academic.remainingMs)
    return () => window.clearTimeout(expires)
  }, [academic?.snapshot, academic?.remainingMs])

  async function loadAcademic(refresh: boolean) {
    const storage = connection.current
    if (!enabled || !storage || pending.current !== null) return
    const version = begin()
    try {
      const result = await storage.readAcademic(refresh)
      if (!current(version)) return
      if (result.status === 'ready') {
        setAcademic(result)
        setAcademicNotice('')
      } else if (result.status === 'missing' || result.status === 'locked') {
        setAcademic(null)
        setAcademicNotice('El horario descargado requiere una actualización autorizada.')
      } else {
        setAcademicNotice('No se pudo actualizar el horario. Si hay una copia vigente, puedes seguir consultándola.')
      }
    } catch {
      if (current(version)) setAcademicNotice('No se pudo consultar el horario académico.')
    } finally {
      finish(version)
    }
  }

  async function refreshAhead(afterConfirmation: boolean) {
    const storage = connection.current
    if (!storage || refreshing.current || pending.current !== null) return
    const alive = () => connection.current === storage && !document.hidden
    refreshing.current = true
    try {
      const cached = await storage.readAcademic(false)
      if (!alive()) return
      if (cached.status === 'ready') {
        setAcademic(value => value?.snapshot === cached.snapshot ? value : cached)
        if (!afterConfirmation && cached.remainingMs > 24 * 60 * 60_000 - 15 * 60_000) return
      }
      if (!afterConfirmation && previousRefresh.current && performance.now() - previousRefresh.current < 180_000) return
      previousRefresh.current = performance.now()
      const updated = await storage.readAcademic(true)
      if (alive() && updated.status === 'ready') setAcademic(updated)
    } catch {
      // The last valid context remains available if the gateway cannot be reached.
    } finally { refreshing.current = false }
  }

  async function syncStatus(selection?: AcademicSelection) {
    const storage = connection.current
    if (!storage) return
    try {
      const result = await storage.syncStatus(selection)
      if (connection.current !== storage || document.hidden) return
      setSync({ pending: result.pending, gate: result.gate, resolutions: result.resolutions })
      return result
    } catch { return undefined }
  }

  async function retryAttendance(selection: AcademicSelection) {
    try { await connection.current?.retryAttendance(selection) }
    catch { /* The existing capture remains encrypted. */ }
  }

  async function reviewAttendance(selection: AcademicSelection, operation?: string) {
    const storage = connection.current
    if (!storage || pending.current !== null) return
    const version = begin()
    try {
      const result = await storage.readAcademic(true)
      if (!current(version) || result.status !== 'ready') return
      const selected = { ...selection, snapshot: result.snapshot }
      if (operation) await storage.reconcileAttendance({ ...selected, operation })
      const comparison = await storage.inspectAttendance(selected)
      if (!current(version)) return
      setAcademic(result)
      return { selection: selected, comparison, context: result.context }
    } catch {
      if (current(version)) setAcademicNotice('No se pudo verificar la versión oficial.')
    } finally { finish(version) }
  }

  async function acceptOfficialAttendance(selection: AcademicSelection, operation: string) {
    const storage = connection.current
    if (!storage || pending.current !== null) return false
    const version = begin()
    try {
      const result = await storage.acceptOfficialAttendance({ ...selection, operation })
      return current(version) && result.status === 'resolved'
    } catch { return false }
    finally { finish(version) }
  }

  async function openAcademic(selection: AcademicSelection): Promise<AcademicCapture | undefined> {
    const storage = connection.current
    if (!enabled || !storage || pending.current !== null) return
    const version = begin()
    try {
      const result = await storage.attendanceCapture(selection)
      if (current(version)) return result
    } catch {
      if (current(version)) setAcademicNotice('Registro no permitido. Actualiza el horario e inténtalo de nuevo.')
    } finally { finish(version) }
  }

  async function saveAcademic(selection: AcademicSelection, marks: AttendanceDraft['marks'],
    enqueue: boolean, reviewed: boolean, replaces?: string) {
    const storage = connection.current
    if (!enabled || !storage || pending.current !== null) return
    const version = begin()
    try {
      const result = await storage.saveAcademicCapture({ ...selection, marks, enqueue, reviewed, replaces })
      if (!current(version)) return
      if (result.pending !== undefined) {
        const count = result.pending
        setAcademic(value => value ? { ...value, pending: count } : value)
      }
      return result.status
    } catch {
      return current(version) ? 'unavailable' : undefined
    } finally { finish(version) }
  }

  async function consult(roster: AuthorizedSession) {
    const storage = connection.current
    if (!enabled || !storage || pending.current !== null) return
    const version = begin()
    setSelected(null)
    setDraft(null)
    setNotice('Consultando asistencia…')
    try {
      const [record, saved] = await Promise.all([storage.readSession(roster.id), storage.readDraft(roster.id)])
      if (!current(version)) return
      if (!record) {
        setNotice('La sesión de asistencia no está disponible.')
        return
      }
      setSelected({ record, roster })
      setDraft(saved ?? { sessionId: roster.id, marks: {} })
      setDirty(false)
      setHasSaved(saved !== null)
      setNotice(saved ? 'Borrador recuperado.' : 'Sesión de asistencia abierta.')
    } catch {
      if (current(version)) void clear()?.close().catch(() => undefined)
    } finally {
      finish(version)
    }
  }

  async function save() {
    const storage = connection.current
    if (!enabled || !storage || !draft || !selected || selected.record.fecha > fechaLocal() || pending.current !== null) return
    const version = begin()
    try {
      await storage.saveDraft(draft)
      if (current(version)) {
        setDirty(false)
        setHasSaved(true)
        setNotice('Borrador guardado en este dispositivo.')
      }
    } catch {
      if (current(version)) void clear('No se confirmó el guardado. Vuelve a desbloquear y revisa el borrador.')?.close().catch(() => undefined)
    } finally {
      finish(version)
    }
  }

  function changeMark(student: string, mark?: MarcaAsistencia) {
    if (!enabled || !selected || selected.record.fecha > fechaLocal() ||
        !selected.roster.students.includes(student) || pending.current !== null) return
    setDraft(value => {
      if (!value) return value
      const marks = { ...value.marks }
      if (mark) marks[student] = mark
      else delete marks[student]
      return { ...value, marks }
    })
    setDirty(true)
    setNotice('Cambios sin guardar.')
  }

  function closeEditor() {
    if (pending.current !== null) return
    setSelected(null)
    setDraft(null)
    setDirty(false)
    setHasSaved(false)
    setNotice('Almacenamiento autorizado.')
  }

  return {
    sessions: enabled ? sessions : null, gradePortal: enabled && sessions ? connection.current : null,
    selected: enabled ? selected : null,
    draft: enabled ? draft : null,
    academic: enabled ? academic?.context : undefined, academicSnapshot: academic?.snapshot,
    academicPending: sync?.pending ?? academic?.pending, syncGate: sync?.gate, resolutions: sync?.resolutions ?? [], syncStatus, retryAttendance,
    academicNotice, loadAcademic, refreshAhead, openAcademic, saveAcademic, reviewAttendance, acceptOfficialAttendance,
    dirty, hasSaved, notice, ready: enabled && ready, busy,
    unlock, consult, save, changeMark, closeEditor,
    lock: () => void clear()?.close().catch(() => undefined),
  }
}
