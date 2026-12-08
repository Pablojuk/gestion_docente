import { valoracionesDelInforme } from '../features/detalle-notas/valoraciones'
import type { InformeNotas } from '../features/detalle-notas/datos'
import './detalle-notas.css'

export const fechaEnlaceNotas = (fecha: string) => new Intl.DateTimeFormat('es-EC', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Guayaquil',
}).format(new Date(fecha))

export function InformeDetalleNotas({ informe }: { informe: InformeNotas }) {
  const { grupos, resultado, desarrollo } = valoracionesDelInforme(informe)

  return <article className="detalle-notas-informe">
    <header>
      <p className="detalle-notas-materia">{informe.materia}</p>
      <h2>{informe.estudiante}</h2>
      <p>{informe.curso} · Paralelo {informe.paralelo} · {informe.periodo} · {informe.trimestre}</p>
    </header>
    {!desarrollo && <p className="detalle-notas-resultado">Resultado del trimestre <strong>{resultado ?? 'Pendiente'}</strong></p>}
    {!grupos.length && <p className="detalle-notas-vacio">Todavía no hay registros guardados para esta selección.</p>}
    {grupos.map(grupo => <section className="detalle-notas-grupo" key={grupo.id}>
      <h3>{grupo.titulo}</h3>
      <ul>
        {grupo.filas.map(fila => <li key={fila.id}>
          <div className="detalle-notas-fila">
            <span>{fila.titulo}</span>
            <strong className={fila.nota ? 'detalle-notas-valor' : 'detalle-notas-pendiente'}>{fila.nota || 'Pendiente'}</strong>
          </div>
          {fila.mejora && <p className="detalle-notas-mejora">Mejora <strong>{fila.mejora}</strong> · Nota aplicada <strong>{fila.aplicada}</strong></p>}
        </li>)}
      </ul>
    </section>)}
  </article>
}
