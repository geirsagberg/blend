const bundle = await Bun.build({ entrypoints: [import.meta.dir + "/main.ts"] })
if (!bundle.success) throw new AggregateError(bundle.logs)
const server = Bun.serve({
  hostname: "127.0.0.1",
  port: Number(process.env.PORT ?? 4278),
  fetch(request) {
    const path = new URL(request.url).pathname
    if (path === "/main.js") return new Response(bundle.outputs[0])
    if (path === "/" || /^\/assets\/[a-z0-9_-]+\.(jpg|hdr)$/.test(path))
      return new Response(Bun.file(import.meta.dir + (path === "/" ? "/index.html" : path)))
    return new Response(null, {status:404})
  },
})
export default server
if (import.meta.main) console.log(server.url.href)
