import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const DIST = path.join(ROOT, 'dist')
const args = process.argv.slice(2)
const check = args.includes('--check')
const targetArg = args.find(arg => arg.startsWith('--target='))
const target = path.resolve(targetArg ? targetArg.slice('--target='.length) : process.cwd())
const vendor = path.join(target, 'vendor', 'diuci-core')
const lockPath = path.join(target, 'diuci-core.lock.json')

function sha256(file) {
  let buf = fs.readFileSync(file)
  // 文本按 LF 规范化后哈希：Windows 工作区 CRLF 与 Linux CI / Git 远端 LF 必须得到同一摘要
  if (!buf.includes(0)) {
    const text = buf.toString('utf8')
    if (text.includes('\r\n')) buf = Buffer.from(text.replace(/\r\n/g, '\n'), 'utf8')
  }
  return crypto.createHash('sha256').update(buf).digest('hex')
}

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(dir, entry.name)
    return entry.isDirectory() ? walk(full) : [full]
  })
}

function readLock() {
  if (!fs.existsSync(lockPath)) throw new Error(`缺少 ${lockPath}，请先同步核心`)
  return JSON.parse(fs.readFileSync(lockPath, 'utf8'))
}

function assertVendor(lock, dir = vendor, label = 'vendor/diuci-core') {
  const problems = []
  for (const [rel, hash] of Object.entries(lock.files)) {
    const file = path.join(dir, rel)
    if (!fs.existsSync(file)) problems.push(`缺少 ${label}/${rel}`)
    else if (sha256(file) !== hash) problems.push(`${label}/${rel} 哈希不一致`)
  }
  const expected = Object.keys(lock.files).sort()
  const actual = fs.existsSync(dir) ? walk(dir).map(file => path.relative(dir, file).split(path.sep).join('/')).sort() : []
  for (const rel of actual) if (!expected.includes(rel)) problems.push(`${label}/${rel} 是多余文件`)
  return problems
}

// 静态 404 / offline 页直接引用 public/vendor/diuci-core；这些目录随产物提交，
// 必须在同步核心时一并更新，否则会停留在旧版顶栏与交互脚本。
const mirrorDests = ['public/vendor', 'app/public/vendor']
  .map(rel => path.join(target, rel, 'diuci-core'))
  .filter(dest => fs.existsSync(path.dirname(dest)))

if (check) {
  const problems = assertVendor(readLock())
  for (const dest of mirrorDests) {
    const rel = path.relative(target, dest).split(path.sep).join('/')
    problems.push(...assertVendor(readLock(), dest, rel))
  }
  if (problems.length) throw new Error(problems.join('\n'))
  console.log('[diuci-core] vendor 与锁文件一致')
  process.exit(0)
}

if (!fs.existsSync(path.join(DIST, 'manifest.json'))) {
  console.error('[diuci-core] 缺少 dist，请先运行 npm run build')
  process.exit(1)
}

const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'))
fs.rmSync(vendor, { recursive: true, force: true })
fs.cpSync(DIST, vendor, { recursive: true })
for (const dest of mirrorDests) {
  fs.rmSync(dest, { recursive: true, force: true })
  fs.cpSync(DIST, dest, { recursive: true })
}
const files = Object.fromEntries(walk(vendor).map(file => [path.relative(vendor, file).split(path.sep).join('/'), sha256(file)]))
fs.writeFileSync(lockPath, JSON.stringify({ name: pkg.name, version: pkg.version, files }, null, 2) + '\n')
console.log(`[diuci-core] 已同步 ${pkg.version} 到 ${vendor}${mirrorDests.length ? `（并镜像到 ${mirrorDests.length} 个 public/vendor）` : ''}`)
