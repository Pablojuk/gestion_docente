export function quitarObservacionesDeAprendizaje(raiz: ParentNode) {
  raiz.querySelectorAll('.bloque-observaciones, aside.observaciones').forEach(nodo => nodo.remove())
  for (const titulo of raiz.querySelectorAll('section > h2')) {
    if (titulo.textContent?.trim() === 'Observaciones y recomendaciones de aprendizaje') titulo.parentElement?.remove()
  }
}
