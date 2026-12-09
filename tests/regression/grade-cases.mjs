const item = (id, tipo) => ({ id, tipo, titulo: id })
export const regular = [item('a', 'aporte'), item('p', 'proyecto'), item('e', 'evaluacion')]
const multiples = [item('b', 'aporte'), ...regular, item('q', 'proyecto')]
const base = { a: 800, p: 800, e: 900 }

export const gradeCases = [
  { id: 'CAL-01', notes: base, expected: 815 },
  { id: 'CAL-02', notes: { a: 100, p: 100, e: 100 }, expected: 100 },
  { id: 'CAL-03', notes: { a: 1000, p: 1000, e: 1000 }, expected: 1000 },
  { id: 'CAL-04', notes: { a: 0, p: 100, e: 100 }, expected: 30 },
  { id: 'CAL-05', notes: { p: 100, e: 100 }, expected: null },
  { id: 'CAL-06', notes: { a: 800, p: 800 }, expected: null },
  { id: 'CAL-07', insumos: [], notes: {}, expected: null },
  { id: 'CAL-08', insumos: multiples, notes: { ...base, a: 800, b: 801, q: 600 }, expected: 790 },
  { id: 'CAL-09', insumos: multiples, notes: { ...base, a: 800, b: 801, q: 600 }, weight: 10, expected: 810 },
  { id: 'CAL-10', notes: { a: 401, p: 401, e: 401 }, expected: 401 },
  { id: 'CAL-11', notes: { a: 699, p: 701, e: 899 }, improvements: { a: 1000, p: 1000, e: 1000 }, expected: 856 },
  { id: 'CAL-12', notes: { a: 700, p: 700, e: 900 }, improvements: { a: 1000, p: 1000, e: 1000 }, expected: 730 },
  { id: 'CAL-13', notes: { a: 600, p: 400, e: 699 }, improvements: { a: 900, p: 1000, e: 802 }, expected: 735 },
  { id: 'CAL-14', notes: { a: 600, p: 400, e: 699 }, improvements: { a: 900, p: 1000 }, expected: 734 },
  { id: 'CAL-15', notes: base, project: 700, expected: 800 },
  { id: 'CAL-16', notes: base, project: 900, weight: 20, expected: 830 },
  { id: 'CAL-17', notes: { a: 799, p: 799, e: 807 }, expected: 800 },
  { id: 'CAL-18', notes: base, weight: 0, expected: 830 },
  { id: 'CAL-19', notes: base, weight: 30, expected: 800 },
]

const behaviors = ['conciencia_social', 'pensamiento_etico', 'empatia', 'relaciones_interpersonales']
const schoolSkills = [...behaviors, 'i5', 'i6', 'i7', 'i8', 'i9']
const skills = ids => ids.map(id => item(id, 'aporte'))
const scores = (ids, score) => Object.fromEntries(ids.map(id => [id, score]))
const ovp = ['o1', 'o2', 'o3', 'o4', 'o5']

export const specialCases = [
  { id: 'CUAL-01', profile: 'lectura', subject: 'ASIG-00B', insumos: skills(['a', 'b']), notes: { a: 799, b: 800 }, expected: 799 },
  { id: 'CUAL-02', profile: 'lectura', subject: 'ASIG-00B', insumos: skills(['a', 'b']), notes: { a: 799 }, expected: null },
  { id: 'CUAL-03', profile: 'civica', subject: 'ASIG-00A', insumos: skills(schoolSkills), notes: scores(schoolSkills, 300), expected: 27 },
  { id: 'CUAL-04', profile: 'civica', subject: 'ASIG-00A', insumos: skills(schoolSkills), notes: { ...scores(schoolSkills, 300), i9: 0 }, expected: null },
  { id: 'CUAL-05', profile: 'comportamiento', subject: 'ASIG-00C', insumos: skills(schoolSkills), notes: scores(schoolSkills, 400), expected: 16 },
  { id: 'CUAL-06', profile: 'ovp', subject: 'ASIG-000', insumos: skills(ovp), notes: scores(ovp, 200), expected: 5 },
  { id: 'CUAL-07', profile: 'ovp', subject: 'ASIG-000', insumos: skills(ovp), notes: { ...scores(ovp, 300), o5: 100 }, expected: null },
]
