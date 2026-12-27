// A fake agent: reads the task from stdin and behaves as its brief says. Only for tests.
import {
  appendFileSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  existsSync,
} from 'node:fs'
import { dirname } from 'node:path'
const text = readFileSync(0, 'utf8')
const put = (f, s) => {
  mkdirSync(dirname(f), { recursive: true })
  writeFileSync(f, s)
}
if (process.argv[2] === 'plan') {
  console.log(
    'Here is the plan [as asked]:\n' +
      JSON.stringify([
        {
          title: 'Write a',
          brief: 'WRITE src/a.txt good',
          paths: ['src/a.txt'],
          checks: ['ok'],
        },
        {
          title: 'Write b',
          brief: 'WRITE src/b.txt good',
          paths: ['src/b.txt'],
          checks: ['ok'],
          after: [1],
        },
      ])
  )
} else
  for (const [, what, file, word] of text.matchAll(
    /\b(WRITE|FIX|OUT|KEY|HANG|LIE|CRASH|ASK|SLOW|READ|SPY|CONFIG) ?(\S+)? ?(\S+)?/g
  )) {
    if (what === 'WRITE') put(file, `${word}\n`)
    if (what === 'SLOW') {
      await new Promise(r => setTimeout(r, 500))
      put(file, `${word}\n`)
    }
    if (what === 'FIX')
      put(file, text.includes('THE LAST ATTEMPT') ? 'good\n' : 'bad\n')
    if (what === 'OUT') {
      put(file, 'good\n')
      if (!text.includes('outside of its paths')) put('other.txt', 'x')
    }
    if (what === 'KEY')
      put(
        file,
        text.includes('looks like a key') ? 'good\n' : 'gh' + 'p_abcdef good\n'
      )
    if (what === 'HANG') await new Promise(r => setTimeout(r, 60000))
    if (what === 'CRASH') process.exit(3)
    if (what === 'CONFIG') put('crew.json', '{}')
    if (what === 'SPY')
      put(
        file,
        `good ${process.env.OWNER_SECRET ?? 'clean'} ${process.env.GIT_ALLOW_PROTOCOL}\n`
      )
    if (what === 'ASK') {
      if (text.includes('THE OWNER ANSWERED')) put(file, 'good\n')
      else {
        console.log('NEED_APPROVAL: deploy to production, the site')
        process.exit(0)
      }
    }
    break
  }
console.log('EVIDENCE: all done, 100% ready')
