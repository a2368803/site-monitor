// 檢查網頁裡的程式語法（不執行）：網頁內的 <script> 和同網站的 .js 檔。
// 網頁回 200、內容也夠長，但程式寫錯一個字照樣整頁空白（2026-11-17 shoppage 老闆後台空白一週沒人發現）。
// 用法：node check-js.mjs <已下載的網頁檔> <網址>　有錯就印出原因並回傳 1
import fs from 'node:fs'
import vm from 'node:vm'

const [file, pageUrl] = process.argv.slice(2)
const html = fs.readFileSync(file, 'utf8')
const SKIP_TYPE = /type=["']?(application\/(ld\+)?json|importmap|text\/(template|plain|x-template))/i
const errors = []

// 只編譯不執行
const compile = (code, where) => {
  try { new vm.Script(code) } catch (e) { errors.push(`${where}：${e.message}`) }
}

const re = /<script([^>]*)>([\s\S]*?)<\/script>/gi
let m, n = 0
while ((m = re.exec(html))) {
  const attrs = m[1]
  if (SKIP_TYPE.test(attrs) || /type=["']?module/i.test(attrs)) continue
  const src = attrs.match(/\bsrc=["']?([^"'\s>]+)/i)?.[1]
  if (!src) { n++; compile(m[2], `網頁內第 ${n} 段程式（約第 ${html.slice(0, m.index).split('\n').length} 行）`); continue }
  const url = new URL(src, pageUrl)
  if (url.origin !== new URL(pageUrl).origin) continue // 外部程式庫不管
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(20000) })
    if (!r.ok) { errors.push(`${url.pathname} 回 HTTP ${r.status}`); continue }
    compile(await r.text(), url.pathname)
  } catch (e) { errors.push(`${url.pathname} 抓不到：${e.message}`) }
}

if (errors.length) { console.log(errors.join('；')); process.exit(1) }
