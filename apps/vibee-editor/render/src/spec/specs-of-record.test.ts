import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'
import {
  checkRepo,
  checkSpec,
  notLoweredOf,
  readTestReport,
  type Problem,
} from '../../../../../scripts/check-t27-specs.mjs'
import {
  door,
  lowers,
  TS_INT,
  zigExport,
  zigFns,
} from '../../../../../scripts/t27-logic.mjs'

/**
 * EVERY VENDORED SPEC OBEYS THE LAWS (scripts/check-t27-specs.mjs).
 *
 * Owner, 2026-09-27: "make the specs the standard by default, with scripts
 * where .t27 is checked strictly". The same check runs in pre-commit and in
 * `bun run verify`; here it runs with the render's tests, so a spec whose
 * generated module drifted, whose tests are not run against the host, or
 * whose numbers a host file restates, reddens the suite.
 *
 * A gate that cannot fail protects nothing, so every law is shown failing on
 * a fixture made from a real spec: one change, one named law.
 */
const HERE = __dirname
const DIR = 'apps/vibee-editor/render/src/spec'
const real = {
  file: `${DIR}/crm-lead-magnet.t27`,
  spec: readFileSync(join(HERE, 'crm-lead-magnet.t27'), 'utf8'),
  gen: readFileSync(join(HERE, 'crm-lead-magnet.gen.ts'), 'utf8'),
  test: readFileSync(join(HERE, 'crm-lead-magnet.test.ts'), 'utf8'),
  hostFiles: [
    {
      path: 'apps/vibee-editor/render/src/agent/crm-deliver-tool.ts',
      text: "import * as LM from '../spec/crm-lead-magnet.gen'\n",
    },
  ],
  ignore: `${DIR}/*.gen.ts\n`,
  // Still a hand-written mirror: named in scripts/t27-specs.json "mirrored".
  mirrored: true,
}
const laws = (p: Problem[]) => [...new Set(p.map(x => x.law))]

describe('the specs of record in this repository', () => {
  // A scan of the whole repository: ~0.2 s by itself (0.5 s before
  // 2026-10-08), but a full run of 500+ files in parallel made it 6.7 s once,
  // past vitest's default 5 s. The limit is the run's load, not this check.
  it('every vendored spec obeys every law, and every cited spec is bound or known', () => {
    const bad = checkRepo()
    expect(
      bad,
      bad.map(b => `${b.spec}: [${b.law}] ${b.what}`).join('\n')
    ).toEqual([])
  }, 20_000)

  it('the real spec passes on the fixture harness (the controls below start from green)', () => {
    expect(checkSpec(real)).toEqual([])
  })
})

describe('each law fails when it should', () => {
  const swap = (text: string, from: string, to: string) => {
    expect(text.includes(from), `fixture anchor: ${from}`).toBe(true)
    return text.replace(from, to)
  }

  it('gen-values: the generated module says another number', () => {
    const gen = swap(real.gen, 'OP_TOKENS = 12', 'OP_TOKENS = 13')
    expect(laws(checkSpec({ ...real, gen }))).toEqual(['gen-values'])
  })

  it('gen-values: an array const of the table drifts in the generated module', () => {
    // bot-topic-tabs.t27 keeps its tab table in array consts (`: [6]u32`);
    // the checker once read only scalars, and a drifted colour slipped by.
    const ROOT_SPEC = join(HERE, '..', '..', '..', '..', '..', 'src', 'spec')
    const tabs = {
      file: 'src/spec/bot-topic-tabs.t27',
      spec: readFileSync(join(ROOT_SPEC, 'bot-topic-tabs.t27'), 'utf8'),
      gen: readFileSync(join(ROOT_SPEC, 'bot-topic-tabs.gen.ts'), 'utf8'),
      test: readFileSync(join(ROOT_SPEC, 'bot-topic-tabs.test.ts'), 'utf8'),
      hostFiles: [
        {
          path: 'src/navigation/topics/tabs.ts',
          text: "import * as SPEC from '@/spec/bot-topic-tabs.gen'\n",
        },
      ],
      ignore: 'src/spec/*.gen.ts\n',
      mirrored: true,
    }
    expect(checkSpec(tabs)).toEqual([])
    const gen = swap(tabs.gen, '[7322096, 16749490,', '[7322096, 9363846,')
    expect(laws(checkSpec({ ...tabs, gen }))).toEqual(['gen-values'])
    const spec = swap(tabs.spec, '"wallet", "hive"]', '"wallet", "bees"]')
    expect(laws(checkSpec({ ...tabs, spec }))).toContain('gen-values')
  })

  it('gen-extra: the generated module declares something the spec does not', () => {
    const gen = swap(real.gen, '"KIND", "ID"', '"KIND", "EXTRA", "ID"')
    expect(laws(checkSpec({ ...real, gen }))).toEqual(['gen-extra'])
  })

  it('gen-header and binding-test: a missing module, a missing test', () => {
    expect(laws(checkSpec({ ...real, gen: null }))).toContain('gen-header')
    expect(laws(checkSpec({ ...real, test: null }))).toEqual(['binding-test'])
  })

  it('gen-ignored: prettier would reformat the compiler bytes', () => {
    expect(laws(checkSpec({ ...real, ignore: '' }))).toEqual(['gen-ignored'])
  })

  it('ascii: one non-ASCII letter in the spec', () => {
    const spec = swap(
      real.spec,
      '// the caption carries',
      '// the caption carriés'
    )
    expect(laws(checkSpec({ ...real, spec }))).toContain('ascii')
  })

  it('footer: the TRINITY line is gone from the end', () => {
    const spec = real.spec.trimEnd().replace(/\/\/ phi\^2[^\n]*$/, '')
    expect(laws(checkSpec({ ...real, spec }))).toContain('footer')
  })

  it('braced-tests: a test that opens no brace, and one that asserts nothing', () => {
    const open = swap(
      real.spec,
      'test "a row of three is split; a row of two stands" {',
      'test "a row of three is split; a row of two stands"'
    )
    expect(laws(checkSpec({ ...real, spec: open }))).toContain('braced-tests')
    const empty = swap(
      real.spec,
      'assert(PREP_LABEL_NAMES_ASPECT);',
      'const x = 1;'
    )
      .replace('assert(rows_for(3) == 2);', '')
      .replace('assert(rows_for(2) == 1);', '')
      .replace('assert(rows_for(1) == 1);', '')
      .replace('assert(rows_for(4) == 2);', '')
    expect(laws(checkSpec({ ...real, spec: empty }))).toContain('braced-tests')
  })

  it('binding-titles: a spec test that nobody runs against the host', () => {
    const test = swap(
      real.test,
      'a row of three is split; a row of two stands',
      'a row of three is cut'
    )
    const bad = checkSpec({ ...real, test })
    expect(laws(bad)).toEqual(['binding-titles'])
    expect(bad[0].what).toMatch('a row of three is split')
  })

  it('host-imports: vendored and never imported', () => {
    expect(laws(checkSpec({ ...real, hostFiles: [] }))).toEqual([
      'host-imports',
    ])
  })

  it('restated: a file of the vertical types a spec value instead of importing it', () => {
    const hostFiles = [
      ...real.hostFiles,
      {
        path: 'apps/vibee-editor/render/src/kie-image.ts',
        text:
          "import * as LM from './spec/crm-lead-magnet.gen'\n" +
          "export const LEAD_MAGNET_RESOLUTION = '1K'\n",
      },
    ]
    const bad = checkSpec({ ...real, hostFiles })
    expect(laws(bad)).toEqual(['restated'])
    expect(bad[0].what).toMatch('LEAD_MAGNET_RESOLUTION')
    // A file outside the vertical may say '1K' for its own reasons.
    const unrelated = [
      ...real.hostFiles,
      { path: 'x.ts', text: "export const VIDEO_RESOLUTION = '1K'\n" },
    ]
    expect(checkSpec({ ...real, hostFiles: unrelated })).toEqual([])
  })

  it('version-note: the header notes a version VERSION does not say', () => {
    /*
     * crm-story-reel carried notes v12, v13 and v14 while VERSION still said
     * 11 (27.09.2026): three turns bumped the header and not the number.
     */
    // Below line 2, which must stay the spec's path (header-path).
    const [first, path, ...rest] = real.spec.split('\n')
    const noted = (n: number) =>
      [first, path, `// v${n} (2026-09-27): a later version.`, ...rest].join(
        '\n'
      )
    expect(laws(checkSpec({ ...real, spec: noted(3) }))).toEqual([
      'version-note',
    ])
    // The note that agrees with VERSION is no problem, and neither is none.
    expect(checkSpec({ ...real, spec: noted(2) })).toEqual([])
  })

  it('frame and module: the spec names another repository', () => {
    const spec = swap(
      real.spec,
      'pub const REPO : str = "999-multibots-telegraf";',
      'pub const REPO : str = "trinity";'
    )
    expect(laws(checkSpec({ ...real, spec }))).toContain('frame')
  })
})

describe('t27c test-report is read by its table, not its exit code', () => {
  it('a table with failures is failures, whatever the exit code said', () => {
    // Measured 2026-09-27: `t27c test-report` exits 0 with "FAIL 2" below.
    const out = [
      '--- test report: specs/automation/x.t27 ---',
      '  pass  one',
      '  FAIL  two',
      '',
      '  tests       2',
      '  pass        1',
      '  FAIL        1',
      '  rate    50.0%',
    ].join('\n')
    expect(readTestReport(out)).toEqual({ tests: 2, fail: 1, failed: ['two'] })
    expect(readTestReport('nothing ran')).toEqual({
      tests: null,
      fail: null,
      failed: [],
    })
  })
})

/**
 * THE LOGIC IS THE SPEC'S (owner, 2026-10-09: "write the logic in .t27 and in
 * no other way"; "forbid new logic in the bot in other languages"). A spec
 * with fns runs from its compiled bodies, <id>.logic.ts; a hand-written
 * mirror is debt in "mirrored", which only shrinks and admits nobody new.
 */
describe('the logic runs from the spec', () => {
  const office = {
    file: `${DIR}/bot-office-crm.t27`,
    spec: readFileSync(join(HERE, 'bot-office-crm.t27'), 'utf8'),
    gen: readFileSync(join(HERE, 'bot-office-crm.gen.ts'), 'utf8'),
    test: readFileSync(join(HERE, 'bot-office-crm.test.ts'), 'utf8'),
    logic: readFileSync(join(HERE, 'bot-office-crm.logic.ts'), 'utf8'),
    hostFiles: [
      {
        path: 'apps/vibee-editor/render/src/agent/office-crm.ts',
        text: "import * as SPEC from '../spec/bot-office-crm.gen'\nimport { mayAssign } from '../spec/bot-office-crm.logic'\n",
      },
    ],
    ignore: `${DIR}/*.gen.ts\n`,
  }

  it('the office spec with its compiled logic is green (the controls start here)', () => {
    expect(checkSpec(office)).toEqual([])
  })

  it('logic-required: a spec with fns and no compiled logic, not named as debt', () => {
    expect(laws(checkSpec({ ...office, logic: null }))).toEqual([
      'logic-required',
    ])
    expect(checkSpec({ ...office, logic: null, mirrored: true })).toEqual([])
  })

  it('logic-hash: the logic was compiled from another version of the spec', () => {
    const spec = office.spec.replace(
      'pub const CLIENT_CARD_TASKS_MAX : u32 = 5;',
      'pub const CLIENT_CARD_TASKS_MAX : u32 = 5; '
    )
    expect(spec).not.toBe(office.spec)
    expect(laws(checkSpec({ ...office, spec }))).toContain('logic-hash')
  })

  it('mirror: a host file of the vertical retypes a fn the spec compiles', () => {
    const hostFiles = [
      {
        path: 'apps/vibee-editor/render/src/agent/office-crm.ts',
        text: "import * as SPEC from '../spec/bot-office-crm.gen'\nexport function mayAssign(a: boolean) {\n  return a\n}\n",
      },
    ]
    const bad = checkSpec({ ...office, hostFiles })
    expect(laws(bad)).toEqual(['mirror'])
    expect(bad[0].what).toMatch(/may_assign/)
  })

  it('mirror: a hand copy of a str fn fails like any other (#3941)', () => {
    // course-outreach v2: may_send takes a str, verdict returns one, number_ok
    // takes a u32. Every one of them is compiled now, so none may be retyped.
    const outreach = {
      file: `${DIR}/course-outreach.t27`,
      spec: readFileSync(join(HERE, 'course-outreach.t27'), 'utf8'),
      gen: readFileSync(join(HERE, 'course-outreach.gen.ts'), 'utf8'),
      test: readFileSync(join(HERE, 'course-outreach.test.ts'), 'utf8'),
      logic: readFileSync(join(HERE, 'course-outreach.logic.ts'), 'utf8'),
      ignore: `${DIR}/*.gen.ts\n`,
    }
    expect(notLoweredOf(outreach.logic)).toEqual([])
    // As the script writes it, before prettier wraps it.
    expect(
      notLoweredOf('export const __NOT_LOWERED__ = Object.freeze(["a_b","c"])')
    ).toEqual(['a_b', 'c'])
    const host = (body: string) => [
      {
        path: 'apps/vibee-editor/render/src/agent/course-outreach.ts',
        text: `import * as SPEC from '../spec/course-outreach.gen'\n${body}`,
      },
    ]
    // The control starts green: the host names the compiled bodies.
    expect(
      checkSpec({
        ...outreach,
        hostFiles: host(
          "export { maySend } from '../spec/course-outreach.logic'\n"
        ),
      })
    ).toEqual([])
    for (const [copy, fn] of [
      ['export function maySend(a: unknown) {\n  return a\n}\n', 'may_send'],
      [
        "export function verdict(g: number, n: boolean) {\n  return n ? 'not' : 'unknown'\n}\n",
        'verdict',
      ],
      [
        'export function bioNext(f: number, r: number) {\n  return f\n}\n',
        'bio_next',
      ],
      ['export function numberOk(n: number) {\n  return n\n}\n', 'number_ok'],
    ]) {
      const bad = checkSpec({ ...outreach, hostFiles: host(copy) })
      expect(laws(bad)).toEqual(['mirror'])
      expect(bad[0].what).toMatch(new RegExp(`spec fn ${fn}\\b`))
    }
    // __NOT_LOWERED__ exempts nothing any more: a fn the backend still could
    // not lower is lowered, never retyped.
    const unlowered = outreach.logic.replace(
      /__NOT_LOWERED__ = [^\n]*/,
      '__NOT_LOWERED__ = Object.freeze(["may_send"])'
    )
    const bad = checkSpec({
      ...outreach,
      logic: unlowered,
      hostFiles: host('export function maySend(a: unknown) {\n  return a\n}\n'),
    })
    expect(laws(bad)).toEqual(['mirror'])
    expect(bad[0].what).toMatch(/does not lower yet/)
  })

  it('t27-logic lowers a str fn: bytes in, (ptr, len) out', () => {
    const fns = zigFns(
      [
        'fn verdict(groups: u8, negated: bool) []const u8 {',
        'fn may_send(answer: []const u8) bool {',
        'fn number_ok(n: u32) bool {',
        'fn total(n: u64) u64 {',
        'fn __t27_assert_fail(comptime fmt: []const u8, args: anytype) noreturn {',
      ].join('\n')
    )
    expect(fns.map(f => [f.name, f.ret])).toEqual([
      ['verdict', '[]const u8'],
      ['may_send', 'bool'],
      ['number_ok', 'bool'],
      ['total', 'u64'],
    ])
    const [verdict, maySend, numberOk] = fns
    // A str argument crosses as (ptr, len) and is rebuilt as a slice.
    expect(zigExport(maySend)).toBe(
      'export fn t27_may_send(answer__p: u32, answer__n: u32) bool { return may_send(t27__in(answer__p, answer__n)); }'
    )
    expect(door(maySend)).toContain('...str(answer, held, ')
    expect(door(maySend)).toContain('strCall(held =>')
    // A str result is written to the slot and read back.
    expect(zigExport(verdict)).toBe(
      'export fn t27_verdict(groups: u8, negated: bool) void { t27__out(verdict(groups, negated)); }'
    )
    expect(door(verdict)).toContain('return strOut()')
    expect(door(verdict)).toContain('): string {')
    // A fn without a str is exported exactly as before #3941.
    expect(zigExport(numberOk)).toBe(
      'export fn t27_number_ok(n: u32) bool { return number_ok(n); }'
    )
    expect(door(numberOk)).not.toContain('strCall')
  })

  it('t27-logic reads a pub fn as well as a private one', () => {
    const fns = zigFns(
      [
        'pub fn decode_opcode(byte: u32) u32 {',
        'fn has_imm(op: u32) bool {',
      ].join('\n')
    )
    expect(fns.map(f => [f.name, f.ret])).toEqual([
      ['decode_opcode', 'u32'],
      ['has_imm', 'bool'],
    ])
    expect(zigExport(fns[0])).toBe(
      'export fn t27_decode_opcode(byte: u32) u32 { return decode_opcode(byte); }'
    )
  })

  // #4017: most specs/ml entry points take an `index: usize`. On wasm32 a
  // usize is 32 bits, so it lowers exactly as u32 does.
  const usizeFns = () =>
    zigFns(
      [
        'pub fn softmax_at(a: f64, b: f64, c: f64, temperature: f64, index: usize) f64 {',
        'fn pick(which: usize) usize {',
      ].join('\n')
    )

  /**
   * The door of `pick`, run against a real wasm32 module: `t27_pick(i32) i32`
   * hands its argument back, the shape Zig gives `fn (usize) usize`.
   */
  const pickDoor = () => {
    const name = [...'t27_pick'].map(c => c.charCodeAt(0))
    const wasm = Uint8Array.from([
      ...[0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00],
      ...[0x01, 0x06, 0x01, 0x60, 0x01, 0x7f, 0x01, 0x7f], // type (i32) -> i32
      ...[0x03, 0x02, 0x01, 0x00], // one function of that type
      ...[0x07, 2 + name.length + 2, 0x01, name.length, ...name, 0x00, 0x00],
      ...[0x0a, 0x06, 0x01, 0x04, 0x00, 0x20, 0x00, 0x0b], // local.get 0
    ])
    const W = new WebAssembly.Instance(new WebAssembly.Module(wasm)).exports
    const pick = usizeFns()[1]
    const js = ts.transpileModule(
      [...TS_INT, door(pick).replace(/^export /m, '')].join('\n'),
      { compilerOptions: { target: ts.ScriptTarget.ES2022 } }
    ).outputText
    return new Function('W', `${js}\nreturn pick`)(W) as (v: number) => number
  }

  it('t27-logic lowers a usize fn as a 32-bit integer (#4017)', () => {
    const fns = usizeFns()
    expect(fns.map(f => [f.name, f.ret, lowers(f)])).toEqual([
      ['softmax_at', 'f64', true],
      ['pick', 'usize', true],
    ])
    expect(zigExport(fns[0])).toBe(
      'export fn t27_softmax_at(a: f64, b: f64, c: f64, temperature: f64, index: usize) f64 { return softmax_at(a, b, c, temperature, index); }'
    )
    expect(door(fns[0])).toContain(
      "int(index, 0, 4294967295, 'softmax_at.index')"
    )
    const pick = pickDoor()
    expect(pick(0)).toBe(0)
    expect(pick(3)).toBe(3)
    // The top of the range crosses as i32 -1 and comes back unsigned.
    expect(pick(4294967295)).toBe(4294967295)
  })

  it('t27-logic refuses a usize the wasm32 type cannot hold', () => {
    const pick = pickDoor()
    expect(() => pick(-1)).toThrow(RangeError)
    expect(() => pick(4294967296)).toThrow(RangeError)
    expect(() => pick(1.5)).toThrow(RangeError)
  })

  it('t27-logic reads only the bits of a narrow result', () => {
    // Zig 0.16 compiled review-jam's jam_is_queens_turn(0) to an i32 of 250:
    // the low bit is false, the rest is noise. Each export here returns 506
    // (0x1fa), or -6 for the signed ones, and each door must read its own type.
    const names = ['t27_flag', 't27_byte', 't27_word', 't27_tiny', 't27_short']
    const bodies = [
      [0x41, 0xfa, 0x03], // i32.const 506
      [0x41, 0xfa, 0x03],
      [0x41, 0xfa, 0x03],
      [0x41, 0x7a], // i32.const -6
      [0x41, 0x7a],
    ]
    const exp = names.flatMap((n, i) => [
      n.length,
      ...[...n].map(c => c.charCodeAt(0)),
      0x00,
      i,
    ])
    const code = bodies.flatMap(b => [b.length + 2, 0x00, ...b, 0x0b])
    const wasm = Uint8Array.from([
      ...[0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00],
      ...[0x01, 0x05, 0x01, 0x60, 0x00, 0x01, 0x7f], // type () -> i32
      ...[0x03, 0x06, 0x05, 0x00, 0x00, 0x00, 0x00, 0x00],
      ...[0x07, exp.length + 1, names.length, ...exp],
      ...[0x0a, code.length + 1, bodies.length, ...code],
    ])
    const W = new WebAssembly.Instance(new WebAssembly.Module(wasm)).exports
    const fns = zigFns(
      [
        'pub fn flag() bool {',
        'pub fn byte() u8 {',
        'pub fn word() u16 {',
        'pub fn tiny() i8 {',
        'pub fn short() i16 {',
      ].join('\n')
    )
    const js = ts.transpileModule(
      fns.map(f => door(f).replace(/^export /m, '')).join('\n'),
      { compilerOptions: { target: ts.ScriptTarget.ES2022 } }
    ).outputText
    const got = new Function(
      'W',
      `${js}\nreturn [flag(), byte(), word(), tiny(), short()]`
    )(W)
    expect(got).toEqual([false, 250, 506, -6, -6])
  })

  it('t27-logic gives a param named by a reserved word a door that parses', () => {
    // review-jam.t27: `jam_action(case: u8)`. Zig takes `case`; TypeScript does not.
    const [act] = zigFns('pub fn jam_action(case: u8) u8 {')
    expect(zigExport(act)).toBe(
      'export fn t27_jam_action(case: u8) u8 { return jam_action(case); }'
    )
    const src = door(act)
    expect(src).toContain('export function jamAction(case_: number): number')
    expect(src).toContain("int(case_, 0, 255, 'jam_action.case')")
    const out = ts.transpileModule([...TS_INT, src].join('\n'), {
      reportDiagnostics: true,
      compilerOptions: { target: ts.ScriptTarget.ES2022 },
    })
    expect(out.diagnostics?.map(d => d.messageText)).toEqual([])
    const jamAction = new Function(
      'W',
      `${out.outputText.replace(/^export /m, '')}\nreturn jamAction`
    )({ t27_jam_action: (c: number) => (c > 9 ? 9 : c) }) as (
      c: number
    ) => number
    expect(jamAction(4)).toBe(4)
    expect(jamAction(200)).toBe(9)
    expect(() => jamAction(256)).toThrow(RangeError)
  })

  it('host-imports: an import of the compiled logic alone binds the host', () => {
    const hostFiles = [
      {
        path: 'apps/vibee-editor/render/src/agent/office-crm.ts',
        text: "import { mayAssign } from '../spec/bot-office-crm.logic'\n",
      },
    ]
    expect(checkSpec({ ...office, hostFiles })).toEqual([])
    expect(laws(checkSpec({ ...office, hostFiles: [] }))).toContain(
      'host-imports'
    )
  })

  it('ratchet: a spec that runs from its logic is still named as debt', () => {
    expect(laws(checkSpec({ ...office, mirrored: true }))).toEqual(['ratchet'])
  })

  it('the debt only shrinks: no more mirrored vendored specs than on 2026-10-09', () => {
    const manifest = JSON.parse(
      readFileSync(
        join(HERE, '..', '..', '..', '..', '..', 'scripts', 't27-specs.json'),
        'utf8'
      )
    )
    /*
     * The manifest's "mirrored" also holds full-repo job cards under specs/
     * and src/spec/999... (the manifest says so): those are too new-genre to
     * bind and keep no host logic, so they are not the vendored mirror debt.
     * Counting them made the old 2026-10-09 ceiling 92 instead of 36; the
     * debt is the vendored specs that still have a .gen.ts and no .logic.ts.
     */
    const root = join(HERE, '..', '..', '..', '..', '..')
    const vendored = manifest.mirrored.filter((p: string) =>
      existsSync(join(root, p.replace(/\.t27$/, '.gen.ts')))
    )
    expect(vendored.length).toBeLessThanOrEqual(36)
    expect(new Set(vendored).size).toBe(vendored.length)
  })

  it('the compiled logic is the spec: its own test vectors hold on the wasm', async () => {
    const L = await import('./bot-office-crm.logic')
    expect(L.mayAssign(true, false, true, true)).toBe(true)
    expect(L.mayAssign(true, true, true, true)).toBe(false)
    expect(L.cardTasksShown(6)).toBe(5)
    expect(L.__NOT_LOWERED__).toEqual([])
    expect(() => L.cardTasksShown(-1)).toThrow(RangeError)
    expect(() => L.assignOk(1.5, 2)).toThrow(RangeError)
  })
})
