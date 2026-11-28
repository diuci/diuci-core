import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const SRC = path.join(ROOT, 'src')
const DIST = path.join(ROOT, 'dist')

fs.rmSync(DIST, { recursive: true, force: true })
fs.cpSync(SRC, DIST, { recursive: true })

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
