// 把站点 HTML 里内联的主题引导脚本刷新为 THEME_BOOTSTRAP 正本。
// 背景：各站源 index.html 必须内联引导脚本（要在 CSS 之前执行），但静态 HTML
// 没法在构建时 import 运行时模块，只能手抄一份；手抄就会在核心升级后过期，
// 各站 check:core 的逐字比对随即报红。本工具负责把过期副本刷回正本。
//
// 用法：node tools/sync-bootstrap.mjs [--target=目录] [--root=扫描根]
//   默认扫描 --target（缺省为当前工作目录），跳过 node_modules/vendor/dist/.git。
// 退出码：0 成功（含无需刷新）；1 出错。有文件被刷新时逐行打印。
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const TOOL_DIR = path.dirname(fileURLToPath(import.meta.url))

async function loadBootstrap() {
  const candidates = [
    path.join(TOOL_DIR, '..', 'vendor', 'diuci-core', 'runtime', 'theme.mjs'),
    path.join(TOOL_DIR, '..', 'src', 'runtime', 'theme.mjs'),
    path.join(TOOL_DIR, '..', '..', 'diuci-core', 'src', 'runtime', 'theme.mjs')
  ]
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      const mod = await import(pathToFileURL(candidate).href)
      return mod.THEME_BOOTSTRAP
    }
  }
  throw new Error('找不到 diuci-core 的 theme.mjs（vendor 或 src 或并排仓目录）')
}

function arg(name) {
  const hit = process.argv.find(a => a.startsWith(`--${name}=`))
  return hit ? hit.slice(name.length + 3) : null
}

const SKIP_DIRS = new Set(['node_modules', 'vendor', 'dist', '.git', '.workbuddy', 'coverage'])

function walkHtml(dir, out) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) walkHtml(full, out)
    } else if (entry.name.endsWith('.html')) out.push(full)
  }
}

const bootstrap = await loadBootstrap()
const target = path.resolve(arg('target') || arg('root') || process.cwd())
const files = []
walkHtml(target, files)

let updated = 0
let scanned = 0
for (const file of files) {
  const html = fs.readFileSync(file, 'utf8')
  // 只认「旧版内联引导」特征：写 dc-theme cookie 且没有 secure 标志
  if (!html.includes("document.cookie = 'dc-theme='") || html.includes(';secure')) continue
  scanned++
  const re = /<script\b[^>]*>(?:(?!<\/script>)[\s\S])*?document\.cookie = 'dc-theme='(?:(?!<\/script>)[\s\S])*?<\/script>/
  if (!re.test(html)) {
    console.error(`[bootstrap] ${path.relative(target, file)} 有旧引导特征但没找到完整 script 块，请人工处理`)
    process.exitCode = 1
    continue
  }
  fs.writeFileSync(file, html.replace(re, `<script>${bootstrap}</script>`))
  updated++
  console.log(`[bootstrap] 已刷新 ${path.relative(target, file)}`)
}
if (!updated) console.log(`[bootstrap] ${path.basename(target)}：无需刷新（扫描 ${files.length} 个 HTML）`)
else console.log(`[bootstrap] 共刷新 ${updated} 个文件`)