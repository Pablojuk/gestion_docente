import { test } from 'node:test'
import assert from 'node:assert/strict'
import { combineFields } from '../../mobile/src/academicMerge.ts'

test('combines changes on different attendance fields without losing either', () => {
  const base = {estado:'P',observacion:''}
  const local = {estado:'AT',observacion:''}
  const current = {estado:'P',observacion:'Observación oficial'}
  assert.deepEqual(combineFields(base,local,current), {
    proposal:{estado:'AT',observacion:'Observación oficial'}, review:false,
  })
})

test('requires review when proposals diverge on the same grade or attendance field', () => {
  assert.equal(combineFields({value:700},{value:750},{value:800}).review,true)
  assert.equal(combineFields({estado:'P'},{estado:'AT'},{estado:'FI'}).review,true)
})

test('never reconstructs missing history or treats an absent value as zero', () => {
  assert.equal(combineFields(undefined,{value:750},{value:800}).review,true)
  assert.equal(combineFields({value:null},{value:750},{value:0}).review,true)
  assert.equal(combineFields(null,{value:750},null).review,false)
})
