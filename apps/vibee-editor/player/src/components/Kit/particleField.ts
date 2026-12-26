/**
 * THE PARTICLE FACTORY OF THE UI KIT, BEHIND ONE CANVAS.
 *
 * `/kit/particles.wasm` is the factory's own field (t27.ai/uikit/studio, module
 * particle_control, compiled from specs/particle_control.t27): it reads a
 * picture, turns it into star particles, gathers them out of a cloud and moves
 * them away from the hand. The Kit's rule is one engine, so nothing of the
 * motion is written here: this file feeds it a drawing and paints its arrays.
 * The one thing the painter adds is a slow turn of everything outside the icon.
 *
 * There is ONE field and ONE canvas for the app. A new drawing is a new target
 * for the same particles, so they fly from one step's icon into the next.
 */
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
  half_w(): number
  half_h(): number
  point_px(height: number, dpr: number): number
  normalize_bitmap(w: number, h: number): number
  read_bitmap(w: number, h: number, step: number, mode: number): number
  start(): void
  step(ms: number, x: number, y: number, on: number): void
  retarget(repool: number): void
  gather(): void
}

/** The order of the K_* constants of specs/particle_control.t27. */
const SLOT = { gatherMs: 6, aspect: 11, particleSize: 14 }
/** What the studio's "Copy settings" gave for a drawing of this size. */
const GATHER_MS = 2200
const GRAIN = 0.0055
const SAMPLING = 2
const BITMAP = 1100
/** The drawing takes this part of the canvas; the rest is room to fly in. */
export const DRAWING_SHARE = 0.72
/** One turn of the ring, in milliseconds. */
const TURN_MS = 60_000

const VERTEX = `attribute vec3 p; attribute vec3 c; attribute float g;
uniform vec2 board; uniform float point; uniform float turn; uniform float time; uniform float icon;
varying vec3 v;
void main() {
  float r = length(p.xy);
  float k = smoothstep(icon, icon * 1.35, r);
  float a = turn * k;
  vec2 q = mat2(cos(a), sin(a), -sin(a), cos(a)) * p.xy;
  q *= 1.0 + k * 0.02 * sin(time * 0.9 + r * 9.0);
  float z = 1.15 - p.z;
  gl_Position = vec4(q / board * 1.15, 0.0, z);
  gl_PointSize = max(1.0, point * g / z);
  float glint = fract(sin(dot(p.xy, vec2(12.9898, 78.233))) * 43758.5453);
  v = c * mix(1.0, 0.45 + 0.75 * pow(0.5 + 0.5 * sin(time * (0.6 + 1.8 * glint) + glint * 40.0), 2.0), k);
}`
const FRAGMENT = `precision mediump float; varying vec3 v;
void main() { float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(v * (1.0 - smoothstep(0.25, 1.0, d)), 1.0); }`

/** One drawing for the factory: the engraving with the icon in its open middle. */
export function drawingOf(rings: string[], icon: string): string {
  const pad = 100 / DRAWING_SHARE
  // Every second line of the engraving: particles need air between them.
  const lines = rings
    .filter((_, i) => i % 2 === 0)
    .map(
      (d, i) =>
        `<path d="${d}" stroke-opacity="${(0.4 + 0.1 * i).toFixed(2)}"/>`
    )
    .join('')
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${BITMAP}" height="${BITMAP}" viewBox="${-pad} ${-pad} ${2 * pad} ${2 * pad}" fill="none" stroke="#f8f8f8" stroke-linecap="round" stroke-linejoin="round">` +
    `<g stroke-width="0.45">${lines}</g>` +
    `<g transform="translate(-27 -27) scale(2.25)" stroke-width="1.3">${icon}</g></svg>`
  )
}

interface Stage {
  canvas: HTMLCanvasElement
  /** `turns`: the ring around the icon goes round; an emblem stands upright. */
  show(svg: string, turns?: boolean): Promise<void>
}

let stage: Promise<Stage | null> | null = null

/** The field, or null where it cannot run: the caller keeps its still drawing. */
export function starStage(): Promise<Stage | null> {
  stage ??= build().catch(() => null)
  return stage
}

async function build(): Promise<Stage | null> {
  const canvas = document.createElement('canvas')
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false })
  if (!gl) return null
  const answer = await fetch('/kit/particles.wasm')
  if (!answer.ok) return null
  const { instance } = await WebAssembly.instantiate(
    await answer.arrayBuffer(),
    {}
  )
  const w = instance.exports as unknown as Field
  w.reset_knobs()
  w.apply_preset(0)
  w.set_knob(SLOT.aspect, 1)
  w.set_knob(SLOT.gatherMs, GATHER_MS)
  w.set_knob(SLOT.particleSize, GRAIN)

  let at: Record<string, WebGLUniformLocation | null> = {}
  let buffers: Array<[WebGLBuffer | null, number, () => number]> = []
  const setup = () => {
    const program = gl.createProgram()
    for (const [kind, text] of [
      [gl.VERTEX_SHADER, VERTEX],
      [gl.FRAGMENT_SHADER, FRAGMENT],
    ] as const) {
      const s = gl.createShader(kind)
      if (!s) continue
      gl.shaderSource(s, text)
      gl.compileShader(s)
      gl.attachShader(program, s)
    }
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error('gl')
    gl.useProgram(program)
    gl.enable(gl.BLEND)
    gl.blendEquation(gl.MAX)
    gl.clearColor(0, 0, 0, 1)
    at = Object.fromEntries(
      ['board', 'point', 'turn', 'time', 'icon'].map(n => [
        n,
        gl.getUniformLocation(program, n),
      ])
    )
    buffers = (
      [
        ['p', 3, () => w.pos_ptr()],
        ['c', 3, () => w.col_ptr()],
        ['g', 1, () => w.scale_ptr()],
      ] as const
    ).map(([name, size, ptr]) => {
      const b = gl.createBuffer()
      const place = gl.getAttribLocation(program, name)
      gl.bindBuffer(gl.ARRAY_BUFFER, b)
      gl.enableVertexAttribArray(place)
      gl.vertexAttribPointer(place, size, gl.FLOAT, false, 0, 0)
      return [b, size, ptr]
    })
  }
  setup()

  let lost = false
  canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault()
    lost = true
  })
  canvas.addEventListener('webglcontextrestored', () => {
    setup()
    lost = false
  })
  const hand = [0, 0, 0]
  const move = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect()
    hand[0] = (((e.clientX - r.left) / r.width) * 2 - 1) * w.half_w()
    hand[1] = (1 - ((e.clientY - r.top) / r.height) * 2) * w.half_h()
    hand[2] = 1
  }
  canvas.addEventListener('pointermove', move)
  canvas.addEventListener('pointerdown', move)
  for (const k of ['pointerleave', 'pointerup', 'pointercancel'] as const)
    canvas.addEventListener(k, () => {
      hand[2] = 0
    })

  let running = false
  let started = false
  let turning = true
  let last = 0
  const frame = (now: number) => {
    // Off the page the field stands still and costs nothing; show() wakes it.
    if (!canvas.isConnected) {
      running = false
      last = 0
      return
    }
    requestAnimationFrame(frame)
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const side = Math.round(canvas.clientWidth * dpr)
    if (lost || !side) return
    if (canvas.width !== side) {
      canvas.width = canvas.height = side
      gl.viewport(0, 0, side, side)
    }
    w.step(last ? Math.min(now - last, 50) : 0, hand[0], hand[1], hand[2])
    last = now
    const n = w.count_all()
    gl.uniform2f(at.board, w.half_w(), w.half_h())
    gl.uniform1f(at.point, w.point_px(side, dpr))
    gl.uniform1f(
      at.turn,
      turning ? ((now % TURN_MS) / TURN_MS) * Math.PI * 2 : 0
    )
    gl.uniform1f(at.time, (now % 3_600_000) / 1000)
    // Between the icon (27 of 100) and the ring (about 58 of 100).
    gl.uniform1f(at.icon, w.half_h() * DRAWING_SHARE * 0.4)
    for (const [b, size, ptr] of buffers) {
      gl.bindBuffer(gl.ARRAY_BUFFER, b)
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array(w.memory.buffer, ptr(), n * size),
        gl.DYNAMIC_DRAW
      )
    }
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.drawArrays(gl.POINTS, 0, n)
  }

  let ticket = 0
  return {
    canvas,
    async show(svg, turns = true) {
      const mine = ++ticket
      const image = new Image()
      image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
      await image.decode()
      if (mine !== ticket) return
      turning = turns
      const bake = document.createElement('canvas')
      bake.width = bake.height = BITMAP
      const ctx = bake.getContext('2d')
      if (!ctx) throw new Error('2d')
      ctx.drawImage(image, 0, 0, BITMAP, BITMAP)
      const { data } = ctx.getImageData(0, 0, BITMAP, BITMAP)
      new Uint8Array(w.memory.buffer, w.bitmap_ptr(), data.length).set(data)
      const mode = w.normalize_bitmap(BITMAP, BITMAP)
      if (!w.read_bitmap(BITMAP, BITMAP, SAMPLING, mode))
        throw new Error('no ink')
      if (started) {
        w.retarget(0)
        w.gather()
      } else {
        w.start()
        started = true
      }
      if (!running) {
        running = true
        requestAnimationFrame(frame)
      }
    },
  }
}
