import { createClient, type SupabaseClient } from '@supabase/supabase-js'

export type DocumentRead = {path: string; method: 'GET' | 'POST'; query: string; body?: Record<string, unknown>}
export type DocumentReadResult = {status: 'ready'; data: unknown} | {status: 'unavailable' | 'denied'}
const service = 'https://documents.invalid'
const prefix = '/rest/v1/'
export let supabase: SupabaseClient | null = null
export const isSupabaseConfigured = false

const reply = (status: number, data: unknown) => new Response(JSON.stringify(data), {
  status, headers: {'Content-Type': 'application/json'},
})

export function bindDocumentClient(read: (input: DocumentRead) => Promise<DocumentReadResult>) {
  let active = true
  const client = createClient(service, 'native-transport', {
    accessToken: async () => null,
    auth: {autoRefreshToken: false, detectSessionInUrl: false, persistSession: false},
    global: {
      fetch: async (input, init) => {
        const request = new Request(input, init)
        const url = new URL(request.url)
        const path = url.pathname.slice(prefix.length)
        const method = request.method
        const permitted = url.origin === service && url.pathname.startsWith(prefix)
          && ((method === 'GET' && /^[a-z_]+$/.test(path)) || (method === 'POST' && /^rpc\/[a-z_]+$/.test(path)))
        if (!active || !permitted) return reply(403, {code: '42501', message: 'Consulta no autorizada.'})
        if (request.signal.aborted) throw new DOMException('Consulta cancelada.', 'AbortError')
        try {
          const result = await read({
            path, method, query: url.search.slice(1),
            ...(method === 'POST' ? {body: await request.json() as Record<string, unknown>} : {}),
          })
          if (request.signal.aborted) throw new DOMException('Consulta cancelada.', 'AbortError')
          if (!active || result.status === 'denied') return reply(403, {code: '42501', message: 'Consulta no autorizada.'})
          if (result.status === 'ready') return reply(200, result.data ?? null)
        } catch (error) {
          if (request.signal.aborted) throw error
        }
        return reply(503, {message: 'Comprueba la conexión y vuelve a consultar.'})
      },
    },
  })
  supabase = client
  return () => {
    active = false
    if (supabase === client) supabase = null
  }
}
