import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"

const PORT = 3000
const FRAME_RATE = 100
const FRAMES_DIR = join(import.meta.dir, "frames")

const CLEAR = "\x1b[H"
const RESET = "\x1b[0m"
const COLORS = [
  "\x1b[31m", "\x1b[33m", "\x1b[32m", 
  "\x1b[36m", "\x1b[34m", "\x1b[35m"
]

const frames = readdirSync(FRAMES_DIR)
  .filter(f => f.endsWith(".txt"))
  .sort((a, b) => parseInt(a) - parseInt(b))
  .map(file => readFileSync(join(FRAMES_DIR, file), "utf-8"))

if (!frames.length) process.exit(1)

const colorize = (tmpl: string, color: string) => {
  const parts = tmpl.split("%s")
  let res = ""
  for (let i = 0; i < parts.length - 1; i++) {
    res += parts[i] + (i % 2 === 0 ? color : RESET)
  }
  return res + parts[parts.length - 1]
}

console.log(`Running at http://localhost:${PORT}`)

Bun.serve({
  port: PORT,
  fetch(req) {
    if (!req.headers.get("User-Agent")?.toLowerCase().includes("curl")) {
      return Response.redirect("https://fernan-do.dev", 302)
    }

    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode("\x1b[2J\x1b[3J\x1b[H\x1b[?25l"))
        
        let i = 0
        let timer: ReturnType<typeof setTimeout>

        const render = () => {
          const raw = frames[i % frames.length] as string
          const color = COLORS[i % COLORS.length] as string
          const output = CLEAR + colorize(raw, color)

          controller.enqueue(new TextEncoder().encode(output))
          i++
          timer = setTimeout(render, FRAME_RATE)
        }

        render()
        return () => clearTimeout(timer)
      },
      cancel() {}
    })

    return new Response(stream, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-cache",
        "Connection": "keep-alive"
      }
    })
  }
})