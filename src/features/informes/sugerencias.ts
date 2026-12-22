import { aLetra } from '../../lib/cuaderno-insumos'
import { grupoElemental } from '../boletines/plantilla'

type TextosPedagogicos = { observacion: string; recomendacion: string }

const catalogo: Record<string, TextosPedagogicos> = {
  destacado: {
    observacion: 'El estudiante demuestra un dominio sólido de los aprendizajes evaluados.',
    recomendacion: 'Proponer ejercicios de profundización y aplicar los aprendizajes a situaciones cotidianas.',
  },
  satisfactorio: {
    observacion: 'El estudiante alcanza los aprendizajes evaluados y puede seguir consolidándolos.',
    recomendacion: 'Mantener una rutina de estudio y practicar con los ejemplos señalados por el docente.',
  },
  proceso: {
    observacion: 'El estudiante muestra avances en los aprendizajes evaluados y requiere fortalecer algunos de ellos.',
    recomendacion: 'Revisar las actividades del período y acordar con el docente una práctica breve y frecuente.',
  },
  refuerzo: {
    observacion: 'Los resultados del período muestran aprendizajes que requieren refuerzo.',
    recomendacion: 'Acordar actividades guiadas de refuerzo con el docente y revisar los avances en casa.',
  },
  incompleto: {
    observacion: 'El registro académico del período aún está incompleto.',
    recomendacion: 'Consultar con el docente las actividades o valoraciones pendientes antes de establecer un resultado definitivo.',
  },
}

export function sugerirTextos(nota: number | null, completo: boolean, elemental: boolean) {
  if (nota === null || !completo) return catalogo.incompleto
  if (elemental) {
    const letra = aLetra(nota)
    const grupo = grupoElemental(letra)?.clave
    return catalogo[letra === 'A+' || letra === 'A-' ? 'destacado'
      : grupo === 'alcanzado' ? 'satisfactorio' : grupo === 'proceso' ? 'proceso' : 'refuerzo']
  }
  return catalogo[nota >= 900 ? 'destacado' : nota >= 700 ? 'satisfactorio' : nota >= 401 ? 'proceso' : 'refuerzo']
}
