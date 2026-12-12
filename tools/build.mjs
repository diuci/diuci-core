import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const SRC = path.join(ROOT, 'src')
const DIST = path.join(ROOT, 'dist')

fs.rmSync(DIST, { recursive: true, force: true })
fs.cpSync(SRC, DIST, { recursive: true })
// LICENSE 必须进 dist：各站 vendor 由 dist 整体复制而来，词句站构建时从 vendor 拷
// LICENSE 进产物；此前 LICENSE 只在仓根，vendor 里根本没有，那句拷贝一直静默跳过。
fs.copyFileSync(path.join(ROOT, 'LICENSE'), path.join(DIST, 'LICENSE'))

const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'))
fs.writeFileSync(path.join(DIST, 'version.json'), JSON.stringify({ name: pkg.name, version: pkg.version }, null, 2) + '\n')

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(dir, entry.name)
    return entry.isDirectory() ? walk(full) : [full]
  })
}

const files = walk(DIST).map(file => path.relative(DIST, file).split(path.sep).join('/')).sort()
fs.writeFileSync(path.join(DIST, 'manifest.json'), JSON.stringify({ version: pkg.version, files }, null, 2) + '\n')
console.log(`[diuci-core] 构建完成：${pkg.version}，${files.length} 个文件`)
