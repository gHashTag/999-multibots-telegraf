/**
 * THE AGENTS IN THEIR CIRCLES, OF STAR PARTICLES. One field of the factory
 * (public/kit/particles.wasm, the engine of particleField.ts) for each mark; a
 * painter puts the three beside each other on one canvas, each where its link
 * stands at that moment. The path itself is CSS (CrewOrbit.css), so a press
 * and a drawing can never part.
 */
import { markPicture, type DustMark } from './dustMarks'

interface Field {
  memory: WebAssembly.Memory
  set_knob(slot: number, value: number): void
  reset_knobs(): void
  apply_preset(i: number): void
  bitmap_ptr(): number
  pos_ptr(): number
  col_ptr(): number
  scale_ptr(): number
  count_all(): number
  half_h(): number
  point_px(height: number, dpr: number): number
  normalize_bitmap(w: number, h: number): number
  read_bitmap(w: number, h: number, step: number, mode: number): number
  start(): void
  step(ms: number, x: number, y: number, on: number): void
}

const SLOT = { gatherMs: 6, aspect: 11, particleSize: 14 }
const BITMAP = 420
const SHARE = 0.8
/** The board of one mark, in sizes of its link. */
const ROOM = 1.5

const VERTEX = `attribute vec3 p; attribute vec3 c; attribute float g;
uniform vec2 at; uniform vec2 size; uniform float point; uniform float time; uniform float edge;
varying vec3 v;
void main() {
  float z = 1.15 - p.z;
  gl_Position = vec4(at + p.xy * size * 1.15 / z, 0.0, 1.0);
  gl_PointSize = max(1.0, point * g / z);
  // Loose grains fade towards the edge of the board: round, never a square.
  float loose = 1.0 - smoothstep(edge * 0.62, edge * 0.98, length(p.xy));
  float glint = fract(sin(dot(p.xy, vec2(12.9898, 78.233))) * 43758.5453);
  v = c * loose * (0.72 + 0.5 * pow(0.5 + 0.5 * sin(time * (0.6 + 1.8 * glint) + glint * 40.0), 2.0));
}`
const FRAGMENT = `precision mediump float; varying vec3 v;
void main() { float d = length(gl_PointCoord - 0.5) * 2.0; float a = 1.0 - smoothstep(0.25, 1.0, d); gl_FragColor = vec4(v * a, a); }`

async function fieldOf(module: WebAssembly.Module, mark: DustMark) {
  const w = (await WebAssembly.instantiate(module, {}))
    .exports as unknown as Field
  w.reset_knobs()
  w.apply_preset(0)
  w.set_knob(SLOT.aspect, 1)
  w.set_knob(SLOT.gatherMs, 2200)
  w.set_knob(SLOT.particleSize, 0.0075)
  const image = new Image()
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markPicture(mark, BITMAP, SHARE, 1.05))}`
  await image.decode()
  const bake = document.createElement('canvas')
  bake.width = bake.height = BITMAP
  const ctx = bake.getContext('2d')
  if (!ctx) throw new Error('2d')
  ctx.drawImage(image, 0, 0, BITMAP, BITMAP)
  const { data } = ctx.getImageData(0, 0, BITMAP, BITMAP)
  new Uint8Array(w.memory.buffer, w.bitmap_ptr(), data.length).set(data)
  if (!w.read_bitmap(BITMAP, BITMAP, 2, w.normalize_bitmap(BITMAP, BITMAP)))
    throw new Error('no ink')
  w.start()
  return w
}

/** Paints until the returned call; throws where the factory cannot run. */
export async function flyCrew(
  canvas: HTMLCanvasElement,
  crew: readonly { mark: DustMark; at: HTMLElement }[],
  stopped: () => boolean
): Promise<void> {
  const gl = canvas.getContext('webgl2', { antialias: false })
  if (!gl) throw new Error('webgl2')
  const answer = await fetch('/kit/particles.wasm')
  if (!answer.ok) throw new Error('factory')
  const module = await WebAssembly.compile(await answer.arrayBuffer())
  const fields = await Promise.all(crew.map(c => fieldOf(module, c.mark)))
  if (stopped()) return
  const program = gl.createProgram()
  for (const [kind, text] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const s = gl.createShader(kind)
    if (!s) throw new Error('shader')
    gl.shaderSource(s, text)
    gl.compileShader(s)
    gl.attachShader(program, s)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error('gl')
  gl.useProgram(program)
  gl.enable(gl.BLEND)
  gl.blendEquation(gl.MAX)
  const u = (name: string) => gl.getUniformLocation(program, name)
  const at = u('at')
  const size = u('size')
  const point = u('point')
  const time = u('time')
  const edge = u('edge')
  const buffers = [
    ['p', 3],
    ['c', 3],
    ['g', 1],
  ].map(([name, width]) => ({
    buffer: gl.createBuffer(),
    place: gl.getAttribLocation(program, name as string),
    width: width as number,
  }))
  let last = 0
  const frame = (now: number) => {
    if (stopped()) {
      gl.getExtension('WEBGL_lose_context')?.loseContext()
      return
    }
    requestAnimationFrame(frame)
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const box = canvas.getBoundingClientRect()
    // Scrolled away: nothing is drawn and nothing is counted.
    if (!box.width || box.bottom < 0 || box.top > window.innerHeight) {
      last = 0
      return
    }
    const W = Math.round(box.width * dpr)
    const H = Math.round(box.height * dpr)
    if (canvas.width !== W || canvas.height !== H) {
      canvas.width = W
      canvas.height = H
    }
    gl.viewport(0, 0, W, H)
    gl.clear(gl.COLOR_BUFFER_BIT)
    const ms = last ? Math.min(now - last, 50) : 0
    last = now
    gl.uniform1f(time, (now % 3_600_000) / 1000)
    fields.forEach((w, i) => {
      const r = crew[i].at.getBoundingClientRect()
      w.step(ms, 0, 0, 0)
      const n = w.count_all()
      const board = r.width * ROOM
      gl.uniform1f(edge, w.half_h())
      gl.uniform2f(
        at,
        ((r.left + r.width / 2 - box.left) / box.width) * 2 - 1,
        1 - ((r.top + r.height / 2 - box.top) / box.height) * 2
      )
      gl.uniform2f(
        size,
        board / box.width / w.half_h(),
        board / box.height / w.half_h()
      )
      gl.uniform1f(point, w.point_px(board * dpr, dpr))
      const ptr = [w.pos_ptr(), w.col_ptr(), w.scale_ptr()]
      buffers.forEach((b, k) => {
        gl.bindBuffer(gl.ARRAY_BUFFER, b.buffer)
        gl.bufferData(
          gl.ARRAY_BUFFER,
          new Float32Array(w.memory.buffer, ptr[k], n * b.width),
          gl.DYNAMIC_DRAW
        )
        gl.enableVertexAttribArray(b.place)
        gl.vertexAttribPointer(b.place, b.width, gl.FLOAT, false, 0, 0)
      })
      gl.drawArrays(gl.POINTS, 0, n)
    })
  }
  requestAnimationFrame(frame)
}
