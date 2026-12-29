import { createRequire } from 'node:module'
import fs from 'node:fs'
import path from 'node:path'
const e = createRequire('/')(process.env.ESBUILD)
const S = process.cwd() + '/src'
const stub = new Set()
const r = await e.build({
  entryPoints: ['/home/claude/hx/main.tsx'],
  bundle: true,
  outfile: '/home/claude/hx/out/app.js',
  format: 'esm',
  splitting: false,
  jsx: 'automatic',
  nodePaths: [process.cwd() + '/node_modules'],
  loader: { '.svg': 'dataurl', '.png': 'dataurl', '.woff2': 'dataurl' },
  external: ['/fonts/*', '/kit/*'],
  logLevel: 'error',
  logLimit: 12,
  define: {
    'import.meta.env': JSON.stringify({
      DEV: false,
      PROD: true,
      MODE: 'production',
      VITE_API_URL: 'https://app.t27.ai',
      VITE_ADMIN_IDS: '111',
      BASE_URL: '/',
    }),
  },
  plugins: [
    {
      name: 'a',
      setup(b) {
        b.onLoad({ filter: /src\/App\.tsx$/ }, a => {
          let s = fs.readFileSync(a.path, 'utf8')
          const i = s.indexOf('function ProfileNeedsSignIn'),
            j = s.indexOf('/**', i)
          return {
            loader: 'tsx',
            resolveDir: S,
            contents:
              "import {Link} from 'react-router-dom';import {useLanguage} from '@/hooks/useLanguage';import {isTelegram} from '@/lib/telegram';import {TelegramLoginButton} from '@/components/Auth/TelegramLoginButton';import '@/components/Kit/kit.css';import {FirstScreen} from '@/components/Welcome/FirstScreen';import {currentDoor} from '@/lib/door';import '@/components/Passport/Passport.css';export " +
              s.slice(i, j),
          }
        })
        b.onResolve({ filter: /^@\// }, a => {
          const p = path.join(S, a.path.slice(2))
          for (const x of ['', '.ts', '.tsx', '/index.ts', '/index.tsx'])
            if (fs.existsSync(p + x) && fs.statSync(p + x).isFile())
              return { path: p + x }
          stub.add(a.path)
          return { path: a.path, namespace: 'stub' }
        })
        b.onResolve({ filter: /^@vibee\/atoms$/ }, () => ({
          path: path.resolve('../packages/vibee-atoms/src/index.ts'),
        }))
        b.onResolve({ filter: /^[a-z@]/ }, async a => {
          if (a.pluginData?.n || a.path.startsWith('data:')) return
          const x = await b.resolve(a.path, {
            kind: a.kind,
            resolveDir: a.resolveDir,
            importer: a.importer,
            pluginData: { n: 1 },
          })
          if (x.errors.length || x.external || !path.isAbsolute(x.path)) {
            stub.add(a.path)
            return { path: a.path, namespace: 'stub' }
          }
          return x
        })
        b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({
          contents:
            'const P=new Proxy(function(){},{get:(t,k)=>k==="__esModule"?false:k===Symbol.toPrimitive?()=>"x":P,apply:()=>P,construct:()=>P});module.exports=P',
          loader: 'js',
        }))
      },
    },
  ],
})
console.log('stubs', [...stub].join(' '))
