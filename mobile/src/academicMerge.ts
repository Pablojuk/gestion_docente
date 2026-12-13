export function combineFields<T extends Record<string, unknown>>(
  original: T | null | undefined, local: T, official: T | null | undefined,
) {
  if (original === undefined || original === null && official) return { proposal: local, review: true }
  if (original && !official) return { proposal: local, review: true }
  const values = { ...local }
  let review = false
  const equal = (left: unknown, right: unknown) => (left ?? null) === (right ?? null)
  for (const key of Object.keys(local) as (keyof T)[]) {
    const before = original?.[key]
    const after = official?.[key]
    if (equal(before, after)) continue
    if (equal(local[key], before) && official) values[key] = official[key]
    else if (!equal(local[key], after)) review = true
  }
  return { proposal: values, review }
}
