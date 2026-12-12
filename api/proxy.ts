/**
 * Dataproxy på Vercel: /api/v1/* -> smart-home-API:t.
 *
 * Kräver en inloggad session. Logiken ligger i server/handlers.ts så att
 * Vites dev-server kör exakt samma kod.
 *
 * ROUTING: zero-config-katalogen /api stöder inte catch-all i filnamnet –
 * `api/[...path].ts` tolkades som ETT segment bokstavligen döpt "...path", så
 * /api/v1/plugs gav 404. Därför pekar en rewrite i vercel.json hit.
 */
export { handleProxy as default } from '../server/handlers.js'
