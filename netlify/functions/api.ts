import { createApp } from '../../api/app.ts'
import { connect } from '../../api/db.ts'

export const config = { path: '/api/*' }
let api: ReturnType<typeof createApp> | undefined

export default async function handler(request: Request): Promise<Response> {
  const headers = {
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Content-Type': 'application/json; charset=utf-8',
  }
  const { method } = request
  if (method !== 'GET' && method !== 'HEAD') {
    return Response.json(
      { error: 'method_not_allowed' },
      {
        status: 405,
        headers: { ...headers, Allow: 'GET, HEAD' },
      },
    )
  }

  try {
    const environment = process.env.NETLIFY_DEV === 'true' ? 'netlify-dev' : 'netlify'
    api ??= createApp(connect(process.env.DATABASE_URL), environment)
    const result = await api.inject({ method, url: new URL(request.url).pathname })
    return new Response(method === 'HEAD' ? null : result.body, { status: result.statusCode, headers })
  } catch {
    // An unconfigured deploy preview can still render the bundled demo.
    const body = method === 'HEAD' ? null : JSON.stringify({ ok: false, error: 'database_unavailable' })
    return new Response(body, { status: 503, headers })
  }
}
