import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { renderFooter, renderHeader, renderTabBar } from '../src/render/static.mjs'
import { renderMeta, renderRobots, renderSitemap } from '../src/render/seo.mjs'
import { CHROME_ICONS, ICON_PATHS } from '../src/config/icons.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const config = JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'config', 'sites.json'), 'utf8'))
const problems = []
const expected = ['home', 'k12', 'ciju', 'jiagu', 'lian', 'zimi', 'handle', 'play']
const ids = config.sites.map(site => site.id)
if (JSON.stringify(ids) !== JSON.stringify(expected)) problems.push(`站点顺序应为 ${expected.join(',')}`)
if (new Set(ids).size !== ids.length) problems.push('站点 id 重复')
if (new Set(config.sites.map(site => site.href)).size !== config.sites.length) problems.push('站点域名重复')
for (const site of config.sites) {
  if (!site.label || !site.shortLabel || !site.brandName || !site.seal) problems.push(`${site.id} 缺少展示字段`)
  if (!ICON_PATHS[site.icon]) problems.push(`${site.id} 缺少图标 ${site.icon}`)
  if (!/^https:\/\/[a-z0-9.-]+\/$/.test(site.href)) problems.push(`${site.id} 域名格式无效`)
}
const ciju = config.sites.find(site => site.id === 'ciju')
if (ciju?.label !== '好词好句' || ciju?.shortLabel !== '词句') problems.push('词句站桌面/移动标签错误')
const serialized = JSON.stringify(config)
if (/moon|inkwave|月冕|大作战/.test(serialized)) problems.push('统一体系不得包含月冕或大作战')
const tokens = fs.readFileSync(path.join(ROOT, 'src/styles/tokens.css'), 'utf8')
const ui = fs.readFileSync(path.join(ROOT, 'src/styles/ui.css'), 'utf8')
const chrome = fs.readFileSync(path.join(ROOT, 'src/styles/chrome.css'), 'utf8')
// 用正则而非字面子串断言：格式化换行/加空格不该误红，吸顶回归照样能拦住
const has = (text, re) => re.test(text)
if (!has(chrome, /\.dc-nav\s*\{[^}]*position:\s*relative[^}]*z-index:\s*60/)) problems.push('全站顶栏应为 relative + z-index:60')
if (has(chrome, /\.dc-nav\s*\{[^}]*position:\s*sticky/)) problems.push('全站顶栏应随页面滚动，不得吸顶')
for (const needle of [['--dc-container', /--dc-container:\s*1160px/], ['--dc-control-h', /--dc-control-h:\s*44px/], ['--dc-fs-control', /--dc-fs-control:\s*15px/], ['--dc-font-body', /--dc-font-body:\s*var\(--round\)/], ['--dc-fs-h1', /--dc-fs-h1:\s*clamp\(30px,\s*3\.6vw,\s*44px\)/]]) {
  if (!has(tokens, needle[1])) problems.push('设计令牌缺少 ' + needle[0])
}
for (const needle of [['.dc-container', /\.dc-container\b/], ['.vp-doc', /\.vp-doc\b/], ['.dc-button', /\.dc-button\b/], ['.Layout .VPDoc', /\.Layout\s+\.VPDoc\b/], ['body 字体', /font-family:\s*var\(--dc-font-body\)/], ['控件字号', /font-size:\s*var\(--dc-fs-control\)/]]) {
  if (!has(ui, needle[1])) problems.push('统一 UI 层缺少 ' + needle[0])
}
const header = renderHeader({ currentSite: 'ciju' })
const footer = renderFooter()
const tabs = renderTabBar({ currentSite: 'k12' })
// 图标单一来源护栏：静态渲染必须输出 CHROME_ICONS；SiteHeader.vue 不得手抄路径
{
  const vueHeader = fs.readFileSync(path.join(ROOT, 'src/components/SiteHeader.vue'), 'utf8')
  if (!vueHeader.includes('CHROME_ICONS')) problems.push('SiteHeader.vue 未从 icons.mjs 引用外壳图标')
  const literalPaths = [...vueHeader.matchAll(/ d="([^"$]+)"/g)].map(m => m[1]).filter(d => d.startsWith('M'))
  if (literalPaths.length) problems.push('SiteHeader.vue 手抄了图标路径：' + literalPaths.join(' / '))
  for (const [name, d] of Object.entries(CHROME_ICONS)) {
    if (!header.includes(d)) problems.push(`静态顶栏缺少图标 ${name}`)
  }
}
if ((header.match(/class="dc-nav-links"/g) || []).length !== 1) problems.push('顶栏结构错误')
if ((header.match(/aria-current="page"/g) || []).length !== 2) problems.push('顶栏当前站标记错误')
const tabCount = [...tabs.matchAll(/class="([^"]*)"/g)].filter(match => match[1].split(/\s+/).includes('dc-tab')).length
if (tabCount !== 8) problems.push('移动底栏必须为八项')
if (!header.includes('好词好句') || !tabs.includes('词句')) problems.push('词句站标签未正确生成')
if (/mailto:|hi@diuci\.com/.test(footer)) problems.push('页脚不得暴露明文邮箱')
if (!footer.includes(config.legalUrl) || !footer.includes(config.footerText)) problems.push('页脚未使用统一法律入口与文案')
if (!header.includes(config.searchUrl) || !header.includes('class="dc-global-search"')) problems.push('顶栏缺少统一全站搜索')
if (/aria-current/.test(footer)) problems.push('页脚不得因当前站产生差异')

const meta = renderMeta({ title: '测试', description: '说明', canonical: 'https://diuci.com/', jsonLd: [{ '@type': 'WebSite' }] })
if (!meta.includes('rel="canonical"') || !meta.includes('application/ld+json')) problems.push('SEO 元信息不完整')
if (!renderSitemap([{ loc: 'https://diuci.com/' }]).includes('<urlset')) problems.push('sitemap 生成失败')
if (!renderRobots({ origin: 'https://diuci.com' }).includes('Sitemap: https://diuci.com/sitemap.xml')) problems.push('robots 生成失败')

if (problems.length) {
  console.error(problems.join('\n'))
  process.exit(1)
}
console.log('[diuci-core] 配置、渲染与 SEO 契约通过')
