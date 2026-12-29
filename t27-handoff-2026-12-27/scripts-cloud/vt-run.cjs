// minimal vitest look-alike: node vt-run.cjs <root> <testfile>
const path = require('path'),
  fs = require('fs'),
  Module = require('module')
const [, , ROOT, FILE] = process.argv
process.chdir(ROOT)
const es = require(process.env.ESBUILD),
  ts = require('/opt/npm-tools/node_modules/typescript')
const R = Module.createRequire(ROOT + '/package.json')
;(async () => {
  const { JSDOM } = R('jsdom')
  const dom = new JSDOM(
    '<!doctype html><html><head></head><body></body></html>',
    { url: 'http://localhost:3000/', pretendToBeVisual: true }
  )
  const w = dom.window
  globalThis.jsdom = dom
  for (const k of Object.getOwnPropertyNames(w)) {
    if (
      k in globalThis &&
      ![
        'navigator',
        'Event',
        'EventTarget',
        'CustomEvent',
        'MessageEvent',
        'AbortController',
        'AbortSignal',
        'Blob',
        'File',
        'FormData',
        'localStorage',
        'sessionStorage',
        'location',
      ].includes(k)
    )
      continue
    try {
      Object.defineProperty(globalThis, k, {
        get: () => w[k],
        set(v) {
          Object.defineProperty(globalThis, k, {
            value: v,
            writable: true,
            configurable: true,
          })
        },
        configurable: true,
      })
    } catch {}
  }
  globalThis.window = globalThis
  globalThis.self = globalThis
  globalThis.document = w.document
  globalThis.IS_REACT_ACT_ENVIRONMENT = undefined
  globalThis.top = globalThis
  globalThis.parent = globalThis
  for (const m of [
    'addEventListener',
    'removeEventListener',
    'dispatchEvent',
    'getComputedStyle',
    'matchMedia',
  ])
    if (w[m]) globalThis[m] = w[m].bind(w)
  globalThis.__vitest_worker__ = {
    ctx: {},
    config: {},
    environment: { name: 'jsdom' },
    evaluatedModules: null,
    durations: {},
    current: undefined,
    providedContext: {},
  }
  const VX = await import(ROOT + '/node_modules/vitest/dist/index.js')
  const expect = VX.expect,
    chai = VX.chai
  const root = { name: '', kids: [], be: [], ae: [], ba: [], aa: [], p: null }
  let cur = root
  const mk = kind => {
    const add = (name, f, t, skip) => {
      if (typeof f === 'object' && f) {
        ;[f, t] = [t, f]
      }
      if (kind === 'describe') {
        const s = {
          name,
          kids: [],
          be: [],
          ae: [],
          ba: [],
          aa: [],
          p: cur,
          skip,
        }
        cur.kids.push(s)
        const o = cur
        cur = s
        f && f()
        cur = o
      } else cur.kids.push({ name, f, skip, p: cur })
    }
    const a = (n, f, t) => add(n, f, t)
    a.skip = (n, f, t) => add(n, f, t, 1)
    a.skipIf = c => (c ? a.skip : a)
    a.runIf = c => (c ? a : a.skip)
    a.todo = () => {}
    a.only = a
    a.concurrent = a
    a.sequential = a
    a.each =
      (tab, ...v) =>
      (n, f, t) => {
        tab.forEach((row, i) => {
          const args = Array.isArray(row) ? row : [row]
          let j = 0
          const nm = String(n)
            .replace(/%[sdifjo#%]/g, () => String(args[j++]))
            .replace(/\$(\w+)/g, (_, k) => String(row?.[k]))
          add(nm, () => f(...args), t)
        })
      }
    return a
  }
  const describe = mk('describe'),
    it = mk('it')
  const HM = {}
  let hi = 0
  const mocks = new Map(),
    cache = new Map()
  const stubs = [],
    envs = []
  const cbk = (f, to) => (to === 'be' ? cur.be.push(f) : 0)
  const ABS = (id, from) => {
    let p = id.startsWith('@/')
      ? path.join(ROOT, 'src', id.slice(2))
      : id === '@vibee/atoms'
        ? path.join(ROOT, '../packages/vibee-atoms/src/index.ts')
        : id.startsWith('.')
          ? path.resolve(path.dirname(from), id)
          : path.isAbsolute(id)
            ? id
            : null
    if (!p) return id
    const q = p.match(/\?.*$/)?.[0] || ''
    p = p.replace(/\?.*$/, '')
    for (const x of [
      '',
      '.ts',
      '.tsx',
      '.mjs',
      '.js',
      '.json',
      '/index.ts',
      '/index.tsx',
    ])
      if (fs.existsSync(p + x) && fs.statSync(p + x).isFile()) return p + x + q
    return p
  }
  const vi = Object.assign(Object.create(VX.vi), {
    hoisted: f => {
      const i = hi++
      return i in HM ? HM[i] : (HM[i] = f())
    },
    mocked: x => x,
    mock() {},
    unmock() {},
    doMock(id, f) {
      mocks.set(ABS(id, FILE_ABS), { f })
    },
    doUnmock(id) {
      mocks.delete(ABS(id, FILE_ABS))
    },
    importActual: async id => load(ABS(id, FILE_ABS), true),
    resetModules() {
      cache.clear()
    },
    setConfig() {},
    stubEnv(k, v) {
      envs.push([k, globalThis.__env[k]])
      globalThis.__env[k] = v
      process.env[k] = v
    },
    unstubAllEnvs() {
      while (envs.length) {
        const [k, v] = envs.pop()
        if (v === undefined) {
          delete globalThis.__env[k]
          delete process.env[k]
        } else globalThis.__env[k] = v
      }
    },
  })
  for (const k of [
    'fn',
    'spyOn',
    'isMockFunction',
    'stubGlobal',
    'unstubAllGlobals',
    'useFakeTimers',
    'useRealTimers',
    'advanceTimersByTime',
    'advanceTimersByTimeAsync',
    'runAllTimers',
    'runAllTimersAsync',
    'runOnlyPendingTimers',
    'setSystemTime',
    'getTimerCount',
    'waitFor',
    'waitUntil',
    'clearAllMocks',
    'resetAllMocks',
    'restoreAllMocks',
    'advanceTimersToNextTimer',
    'isFakeTimers',
    'getMockedSystemTime',
  ])
    if (VX.vi[k])
      vi[k] = (...a) => {
        const r = VX.vi[k](...a)
        return r === VX.vi ? vi : r
      }
  const RT = setTimeout
  const LU = await import(
    ROOT + '/node_modules/lucide-react/dist/esm/lucide-react.js'
  )
  const React = R('react')
  const PT = p => React.createElement(React.Fragment, null, p.children)
  const STUB = new Proxy(PT, {
    get: (t, k) =>
      k === '__esModule'
        ? true
        : k === 'default'
          ? STUB
          : typeof k === 'symbol' || k === 'then'
            ? undefined
            : k in t && k !== 'name'
              ? t[k]
              : STUB,
  })
  globalThis.__env = {
    DEV: false,
    PROD: false,
    MODE: 'test',
    SSR: false,
    BASE_URL: '/',
    VITEST: true,
  }
  process.env.VITEST = 'true'
  process.env.NODE_ENV = 'test'
  const VT = {
    describe,
    suite: describe,
    it,
    test: it,
    expect,
    vi,
    vitest: vi,
    assert: VX.assert,
    beforeEach: f => cur.be.push(f),
    afterEach: f => cur.ae.unshift(f),
    beforeAll: f => cur.ba.push(f),
    afterAll: f => cur.aa.unshift(f),
    expectTypeOf: VX.expectTypeOf,
  }
  const FILE_ABS = path.join(ROOT, FILE)
  function hoist(src, f) {
    if (!/vi\.(mock|hoisted|unmock)/.test(src)) return [src, []]
    const sf = ts.createSourceFile(
      f,
      src,
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TSX
    )
    const top = [],
      m = []
    let rest = ''
    let at = 0
    for (const st of sf.statements) {
      const t = st.getText()
      let e = null
      if (
        ts.isExpressionStatement(st) &&
        /^vi\s*\.\s*mock\s*\(/.test(t) &&
        ts.isCallExpression(st.expression)
      ) {
        e = 1
        const a = st.expression.arguments
        m.push(1)
        top.push(
          `__mock(${ts.isCallExpression(a[0]) ? a[0].arguments[0].getText() : a[0].getText()},${a[1] ? a[1].getText() : 'undefined'});`
        )
      } else if (
        (/=\s*vi\s*\.\s*hoisted\s*\(/.test(t) && ts.isVariableStatement(st)) ||
        /^(await )?vi\.hoisted/.test(t)
      ) {
        e = 1
        top.push(t)
      }
      if (e) {
        rest += src.slice(at, st.getStart())
        at = st.getEnd()
      }
    }
    rest += src.slice(at)
    return [rest, top]
  }
  function mockValue(m, abs) {
    if (!('v' in m)) {
      if (!m.f) {
        m.v = {}
      } else m.v = m.f(() => load(abs, true))
    }
    return m.v
  }
  function load(abs, actual) {
    if (!actual && mocks.has(abs)) {
      const m = mocks.get(abs)
      const v = mockValue(m, abs)
      if (v && typeof v.then === 'function')
        throw Object.assign(new Error('async mock ' + abs), { wait: m })
      return v.__esModule
        ? v
        : Object.defineProperty(Object.assign({}, v), '__esModule', {
            value: true,
          })
    }
    if (!path.isAbsolute(abs)) {
      if (abs === 'vitest') return VT
      if (abs === 'lucide-react') return LU
      if (
        /^(@tamagui|tamagui|react-native|@remotion|remotion|date-fns)/.test(abs)
      )
        return STUB
      if (abs === '@testing-library/react') throw new Error('no RTL')
      return R(abs)
    }
    if (/TamaguiProvider\.tsx$|tamagui\.config/.test(abs)) return STUB
    if (/\?raw$/.test(abs))
      return {
        __esModule: true,
        default: fs.readFileSync(abs.replace(/\?.*/, ''), 'utf8'),
      }
    if (cache.has(abs)) return cache.get(abs).exports
    if (/\.(css|svg|png|jpe?g|webp|mp[34])$/.test(abs)) {
      return { __esModule: true, default: abs }
    }
    if (/\.json$/.test(abs)) return JSON.parse(fs.readFileSync(abs, 'utf8'))
    if (/node_modules/.test(abs)) return R(abs)
    let src = fs.readFileSync(abs, 'utf8')
    let top = []
    if (abs === FILE_ABS) [src, top] = hoist(src, abs)
    const out = x =>
      es.transformSync(x, {
        loader: abs.endsWith('.tsx')
          ? 'tsx'
          : /\.m?js$/.test(abs)
            ? 'jsx'
            : 'ts',
        format: 'cjs',
        target: 'es2022',
        jsx: 'automatic',
        supported: { 'dynamic-import': false },
        define: {
          'import.meta.env': 'globalThis.__env',
          'import.meta.url': '__url',
          'import.meta.dirname': '__dirname',
        },
        tsconfigRaw: {},
        sourcefile: abs,
      }).code
    const code =
      (top.length
        ? 'const {vi,vitest}=__vt;' +
          es
            .transformSync(
              'async function q(){' +
                top.join('\n').replace(/export /g, '') +
                '}',
              {
                loader: 'tsx',
                jsx: 'automatic',
                format: 'cjs',
                supported: { 'dynamic-import': false },
              }
            )
            .code.replace(/^([\s\S]*?)async function q\(\) \{/, (m, p) => p)
            .replace(/\}\s*$/, '')
        : '') +
      '\n' +
      out(src).replace(
        top.length ? /^var import_vitest/m : /$^/,
        'var import_vitest'
      )
    const mod = { exports: {} }
    cache.set(abs, mod)
    const rq = id => {
      const v = load(ABS(id, abs))
      return v
    }
    rq.resolve = id => ABS(id, abs)
    const f = new (Object.getPrototypeOf(async function () {}).constructor)()
    const fnc = new Function(
      'module',
      'exports',
      'require',
      '__url',
      '__dirname',
      '__filename',
      '__mock',
      '__vt',
      code + '\n//# sourceURL=' + abs
    )
    fnc(
      mod,
      mod.exports,
      rq,
      require('url').pathToFileURL(abs).href,
      path.dirname(abs),
      abs,
      (id, g) => {
        mocks.set(ABS(id, abs), {
          f: g && typeof g !== 'function' ? undefined : g,
        })
      },
      VT
    )
    return mod.exports
  }
  Object.assign(globalThis, {
    describe,
    it,
    test: it,
    expect,
    vi,
    beforeEach: VT.beforeEach,
    afterEach: VT.afterEach,
    beforeAll: VT.beforeAll,
    afterAll: VT.afterAll,
  })
  for (let n = 0; n < 40; n++) {
    try {
      hi = 0
      cache.clear()
      root.kids = []
      root.be = []
      root.ae = []
      root.aa = []
      root.ba = []
      cur = root
      if (process.env.SETUP !== '0')
        try {
          load(path.join(ROOT, 'src/test/setup.ts'))
        } catch (e) {
          if (n === 0 && process.env.V) console.log('setup', e.message)
        }
      load(FILE_ABS)
      break
    } catch (e) {
      if (e.wait) {
        e.wait.v = await e.wait.v
        const keep = new Map(mocks)
        const o = mocks.set.bind(mocks)
        mocks.set = (k, v) =>
          keep.has(k) && 'v' in keep.get(k) ? mocks : o(k, v)
        continue
      }
      throw e
    }
  }
  let pass = 0,
    fail = 0,
    skip = 0
  const chain = s => {
    const a = []
    for (; s; s = s.p) a.unshift(s)
    return a
  }
  const run = async s => {
    for (const f of s.ba) await f()
    for (const k of s.kids) {
      if (k.skip) {
        skip++
        continue
      }
      if (k.kids) {
        await run(k)
        continue
      }
      const c = chain(k.p)
      let err = null
      try {
        for (const x of c)
          for (const f of x.be) {
            const r = await f()
            if (typeof r === 'function') k.after = [r]
          }
        await Promise.race([
          k.f({
            expect,
            skip() {
              throw { skip: 1 }
            },
          }),
          new Promise((_, j) => RT(() => j(new Error('timeout 20s')), 20000)),
        ])
      } catch (e) {
        err = e
      }
      try {
        for (const x of [...c].reverse()) for (const f of x.ae) await f()
      } catch (e) {
        err ??= e
      }
      if (err && !err.skip) {
        fail++
        console.log(
          '  FAIL',
          chain(k.p)
            .map(x => x.name)
            .join(' > ') +
            ' > ' +
            k.name,
          '\n     ',
          String(err.message || err)
            .slice(0, 400)
            .replace(/\n/g, '\n      ')
        )
      } else pass++
    }
    for (const f of s.aa) await f()
  }
  await run(root)
  console.log(
    `${fail ? '✗' : '✓'} ${FILE} ${pass} pass ${fail} fail ${skip} skip`
  )
  process.exit(fail ? 1 : 0)
})().catch(e => {
  console.log('! ' + FILE + ' CRASH ' + String(e.stack || e).slice(0, 500))
  process.exit(2)
})
