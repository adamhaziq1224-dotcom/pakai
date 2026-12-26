/** Sends PAKAI's /api requests through Android to the PAKAI website, which holds the Gemini key. The app itself has no key. */
declare const pakaiOnline: { send(id: number, path: string, body: string | null): void; cancel(id: number): void }

const waiting = new Map<number, (status: number, text: string) => void>(), local = window.fetch.bind(window)
let last = 0

function send(path: string, body: string | null, signal?: AbortSignal | null) {
  return new Promise<Response>((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason)
    const id = ++last
    const stop = () => { waiting.delete(id); pakaiOnline.cancel(id); reject(signal!.reason) }
    signal?.addEventListener('abort', stop, { once: true })
    waiting.set(id, (status, text) => {
      waiting.delete(id)
      signal?.removeEventListener('abort', stop)
      if (status) resolve(new Response(text, { status, headers: { 'Content-Type': 'application/json' } }))
      else reject(new TypeError('No connection'))
    })
    pakaiOnline.send(id, path, body)
  })
}

/** The free server sleeps when nobody uses it. This wakes it early, so the first request does not have to wait. */
let woken = 0
function wake() {
  if (document.hidden || Date.now() - woken < 600_000) return
  woken = Date.now()
  send('/api/status', null).catch(() => { woken = 0 })
}

Object.assign(window, {
  /** Called by Android with the answer. Status 0 means there was no connection. */
  pakaiReply: (id: number, status: number, text: string) => waiting.get(id)?.(status, text),
  fetch(input: RequestInfo | URL, init?: RequestInit) {
    if (typeof input !== 'string' || !input.startsWith('/api/')) return local(input, init)
    // Gemini is always offered. Without a connection the request fails with a clear message and PAKAI matches on the phone.
    if (input === '/api/status') { wake(); return Promise.resolve(Response.json({ configured: true })) }
    return send(input, String(init?.body ?? ''), init?.signal)
  },
})
document.addEventListener('visibilitychange', wake)
