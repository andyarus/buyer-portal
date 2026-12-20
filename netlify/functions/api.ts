import { createApp } from '../../api/app.ts'
import { connect } from '../../api/db.ts'

export const config = { path: '/api/*' }
let api: ReturnType<typeof createApp> | undefined

export default async function handler(request: Request): Promise<Response> {
  const headers = {'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}
  const method = request.method
  if (method !== 'GET' && method !== 'POST') return new Response(null,{status:405,headers:{...headers, Allow:'GET, POST'}})
  if (Number(request.headers.get('content-length')) > 256) return Response.json({error:'invalid_request'},{status:413,headers})
  const url = new URL(request.url).pathname
  // The Netlify dev proxy also retries missing paths with an .html suffix.
  if (url.includes('.')) return Response.json({error:'not_found'},{status:404,headers})
  try {
    api ??= createApp(connect(process.env.DATABASE_URL),process.env.NETLIFY_DEV === 'true' ? 'netlify-dev' : 'netlify')
    const result = await api.inject({
      method, url,
      headers: {'content-type':request.headers.get('content-type') || ''},
      payload:method === 'POST' ? await request.text() : undefined
    })
    return new Response(result.body,{status:result.statusCode,headers:{...headers,'Content-Type':'application/json; charset=utf-8'}})
  } catch {
    console.warn(process.env.DATABASE_URL ? "Function unavailable" : "DATABASE_URL is missing")
    return Response.json({ok:false,error:'database_unavailable'},{status:503,headers})
  }
}
