import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { renderFooter, renderHeader, renderNotFoundPage, renderStandalonePage, renderTabBar } from '../src/render/static.mjs'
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
if (ciju?.label !== '积累馆' || ciju?.shortLabel !== '积累馆' || ciju?.brandName !== '积累馆') problems.push('积累馆桌面/移动标签错误')
const k12 = config.sites.find(site => site.id === 'k12')
if (k12?.label !== '学语文' || k12?.brandName !== '学语文') problems.push('学语文站点标签错误')
if (config.brand?.name !== '丢词夺理' || config.brand?.tagline !== '中文游乐园' || config.brand?.slogan !== '读诗词，写汉字，说好句，玩语文') problems.push('总品牌字段不完整（v2 副品牌应为 中文游乐园）')
const groupIds = ['xue', 'zan', 'dong', 'wan']
const groupLabels = ['读诗', '好句', '汉字', '游戏']
const groups = config.groups || []
if (JSON.stringify(groups.map(group => group.id)) !== JSON.stringify(groupIds)) problems.push(`支柱分组顺序应为 ${groupIds.join(',')}`)
if (JSON.stringify(groups.map(group => group.label)) !== JSON.stringify(groupLabels)) problems.push(`导航分组名应为 ${groupLabels.join('/')}（儿童看得懂的动作词）`)
const grouped = []
for (const group of groups) {
  if (!group.label || !group.name || !group.blurb || !group.hub || !ICON_PATHS[group.icon]) problems.push(`分组 ${group.id} 缺少展示字段`)
  if (!/^https:\/\/diuci\.com\/[a-z]+\/$/.test(group.hub || '')) problems.push(`分组 ${group.id} 总览地址无效`)
  for (const id of group.sites || []) {
    if (!ids.includes(id) || id === 'home') problems.push(`分组 ${group.id} 含非法站点 ${id}`)
    grouped.push(id)
  }
}
if (new Set(grouped).size !== grouped.length) problems.push('同一站点被分进多个支柱')
const nonHome = ids.filter(id => id !== 'home')
if (JSON.stringify([...grouped].sort()) !== JSON.stringify([...nonHome].sort())) problems.push('八个站点必须全部落在四个支柱分组中')
for (const site of config.sites) if (!site.desc) problems.push(`${site.id} 缺少一句话说明`)
const serialized = JSON.stringify(config)
if (/moon\.diuci|inkwave|ink\.diuci|月冕|大作战/.test(serialized)) problems.push('统一体系不得包含月冕或大作战')
const tokens = fs.readFileSync(path.join(ROOT, 'src/styles/tokens.css'), 'utf8')
const ui = fs.readFileSync(path.join(ROOT, 'src/styles/ui.css'), 'utf8')
const chrome = fs.readFileSync(path.join(ROOT, 'src/styles/chrome.css'), 'utf8')
// 用正则而非字面子串断言：格式化换行/加空格不该误红，吸顶回归照样能拦住
const has = (text, re) => re.test(text)
if (!has(chrome, /\.dc-nav\s*\{[^}]*position:\s*relative[^}]*z-index:\s*60/)) problems.push('全站顶栏应为 relative + z-index:60')
if (has(chrome, /\.dc-nav\s*\{[^}]*position:\s*sticky/)) problems.push('全站顶栏应随页面滚动，不得吸顶')
{
  const linksRule = (chrome.match(/\.dc-nav-links\s*\{[^}]*\}/) || [''])[0]
  if (/overflow(?:-x|-y)?\s*:\s*(?:auto|hidden|scroll|clip)/.test(linksRule)) problems.push('顶栏分组容器不得裁剪下拉面板（overflow 必须可见）')
  if (!/overflow\s*:\s*visible/.test(linksRule)) problems.push('顶栏分组容器应显式 overflow:visible')
  if (!/\.dc-nav-panel\s*\{[^}]*position:\s*absolute[^}]*z-index:\s*75/.test(chrome)) problems.push('顶栏下拉面板应为 absolute + z-index:75，避免被正文盖住')
}
for (const needle of [['--dc-container', /--dc-container:\s*1160px/], ['--dc-control-h', /--dc-control-h:\s*48px/], ['--dc-fs-control', /--dc-fs-control:\s*16px/], ['--dc-font-body', /--dc-font-body:\s*var\(--sans\)/], ['--dc-fs-h1', /--dc-fs-h1:\s*clamp\(32px,\s*4vw,\s*48px\)/], ['--dc-tap-h', /--dc-tap-h:\s*48px/], ['--dc-fs-body', /--dc-fs-body:\s*17px/], ['方向色-读诗', /--dc-g-xue:\s*#b23a25/], ['方向色-好句', /--dc-g-zan:\s*#8c5e16/], ['方向色-汉字', /--dc-g-dong:\s*#3f6e5e/], ['方向色-游戏', /--dc-g-wan:\s*#3c5a78/], ['游乐园点色', /--sun:\s*#f0a81c/]]) {
  if (!has(tokens, needle[1])) problems.push('设计令牌缺少 ' + needle[0])
}
// v2 亲和力护栏：标题圆体、正文系统圆体；导航按钮有方向图标；三个圆钮热区外扩
if (!/--dc-font-heading:\s*var\(--round\)/.test(tokens)) problems.push('设计令牌缺少 --dc-font-heading: var(--round)')
if (!/--round:"ZCOOL KuaiLe","PingFang SC"/.test(tokens)) problems.push('--round 应回退到系统圆体栈（PingFang SC 优先）')
if (!/--sans:"PingFang SC","HarmonyOS Sans SC"/.test(tokens)) problems.push('--sans 应为系统圆体优先栈')
if (!/\.dc-nav-gicon\s*\{/.test(chrome)) problems.push('顶栏分组按钮缺少方向图标样式 .dc-nav-gicon')
if (!/\.dc-tab\.on\s*\{[^}]*color:\s*var\(--g/.test(chrome)) problems.push('移动底栏当前项应使用方向色（--g）高亮')
if (!/\.dc-nav-gbtn\{[^}]*min-height|\.dc-nav-gbtn\{[^}]*height:\s*44px/.test(chrome)) problems.push('顶栏导航按钮热区应 ≥ 44px')
for (const needle of [['.dc-container', /\.dc-container\b/], ['.vp-doc', /\.vp-doc\b/], ['.dc-button', /\.dc-button\b/], ['.Layout .VPDoc', /\.Layout\s+\.VPDoc\b/], ['body 字体', /font-family:\s*var\(--dc-font-body\)/], ['控件字号', /font-size:\s*var\(--dc-fs-control\)/], ['.dc-skip-link', /\.dc-skip-link\b/], ['.dc-empty', /\.dc-empty\b/], ['.dc-toast', /\.dc-toast\b/], ['focus-visible', /:focus-visible/], ['打印样式', /@media print/]]) {
  if (!has(ui, needle[1])) problems.push('统一 UI 层缺少 ' + needle[0])
}
if (!/outline:\s*3px solid var\(--dc-focus\)/.test(ui)) problems.push('焦点环应为 3px 可见描边')
if (!/html body input\[type="search"\][\s\S]*?font-size:\s*16px/.test(ui)) problems.push('输入框字号应 ≥ 16px（防 iOS 自动放大）')
const header = renderHeader({ currentSite: 'ciju' })
if (!header.includes('class="dc-skip-link" href="#main-content"')) problems.push('顶栏缺少跳到正文链接')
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
for (const group of groups) {
  if (!header.includes(`aria-controls="dcNav-${group.id}"`) || !header.includes(`id="dcNav-${group.id}"`)) problems.push(`顶栏缺少 ${group.id} 下拉分组`)
  if (!header.includes(group.hub)) problems.push(`顶栏缺少 ${group.id} 总览链接`)
}
const tabCount = [...tabs.matchAll(/class="([^"]*)"/g)].filter(match => match[1].split(/\s+/).includes('dc-tab')).length
if (tabCount !== 5) problems.push('移动底栏必须为五项（首页 + 学攒懂玩）')
for (const label of ['首页', '读诗', '好句', '汉字', '游戏']) if (!tabs.includes(`>${label}</span>`)) problems.push(`移动底栏缺少 ${label}`)
for (const group of groups) {
  if (!header.includes(`data-group="${group.id}"`)) problems.push(`顶栏缺少分组方向标记 data-group=${group.id}`)
  if (!header.includes('class="dc-nav-gicon"')) problems.push('顶栏缺少方向图标')
}
if (!header.includes('积累馆') || !header.includes('学语文')) problems.push('学语文 / 积累馆标签未正确生成')
if (!tabs.includes('aria-current="page"') || !tabs.includes('https://diuci.com/dong/') || !tabs.includes('https://diuci.com/wan/')) problems.push('移动底栏支柱总览链接或当前标记错误')
if (/mailto:|hi@diuci\.com/.test(footer)) problems.push('页脚不得暴露明文邮箱')
if (!footer.includes(config.legalUrl) || !footer.includes(config.footerText)) problems.push('页脚未使用统一法律入口与文案')
if (config.sites.some(site => !footer.includes(`>${site.label}</a>`))) problems.push('页脚必须列出全部八个站点')
if (!header.includes(config.searchUrl) || !header.includes('class="dc-global-search"')) problems.push('顶栏缺少统一全站搜索')
if (/aria-current/.test(footer)) problems.push('页脚不得因当前站产生差异')

const meta = renderMeta({ title: '测试', description: '说明', canonical: 'https://diuci.com/', jsonLd: [{ '@type': 'WebSite' }] })
if (!meta.includes('rel="canonical"') || !meta.includes('application/ld+json')) problems.push('SEO 元信息不完整')
if (!renderSitemap([{ loc: 'https://diuci.com/' }]).includes('<urlset')) problems.push('sitemap 生成失败')
if (!renderRobots({ origin: 'https://diuci.com' }).includes('Sitemap: https://diuci.com/sitemap.xml')) problems.push('robots 生成失败')

{
  const standalone = renderStandalonePage({
    title: '独立页测试', description: '说明', canonical: 'https://diuci.com/test/',
    currentSite: 'jiagu', mainClass: 'dc-page-in', mainHtml: '<h1>独立页</h1>',
    stylesheets: ['/a.css'], scripts: ['<script type="module">import { mountChrome } from "/core/navigation.mjs";mountChrome();</script>']
  })
  for (const needle of ['<!doctype html>', 'id="main-content"', 'class="dc-skip-link"', '/a.css', 'mountChrome()', 'THEME_BOOTSTRAP']) {
    if (needle === 'THEME_BOOTSTRAP') continue
    if (!standalone.includes(needle)) problems.push('独立静态页壳缺少 ' + needle)
  }
  if (!standalone.includes('data-theme') && !standalone.includes('dc-theme')) problems.push('独立静态页壳缺少主题首帧脚本')
  if ((standalone.match(/<main\b/g) || []).length !== 1) problems.push('独立静态页壳必须有且只有一个 main')
  const nf = renderNotFoundPage({ currentSite: 'k12' })
  if (!nf.includes('dc-not-found') || !nf.includes('dc-global-search')) problems.push('统一 404 页缺少空状态或搜索入口')
}
// ── v2.3 核心止血守卫（2026-12-29）：下面每条都对应审计报告里一处实测回归 ──
if (!/\*,\s*\*::before,\s*\*::after\s*\{[^}]*box-sizing:\s*border-box/.test(ui)) problems.push('ui.css 缺少全局 box-sizing:border-box（P0-1：无 reset 的站 a.dc-button 会变 70px）')
{
  const btnRule = (chrome.match(/\.dc-button\s*\{[^}]*\}/) || [''])[0]
  if (!/line-height\s*:\s*1\.2/.test(btnRule)) problems.push('.dc-button 必须显式 line-height（P0-1：<a> 继承 1.8 会比 <button> 高 3px）')
  const chipRule = (chrome.match(/\.dc-chip\s*\{[^}]*\}/) || [''])[0]
  if (!/min-height\s*:\s*36px/.test(chipRule)) problems.push('.dc-chip 默认应为 36px 小胶囊（操作型入口另设 44px）')
  const toolRule = (chrome.match(/\.dc-tool-btn\s*\{[^}]*\}/) || [''])[0]
  if (!/width\s*:\s*44px[^}]*height\s*:\s*44px|height\s*:\s*44px[^}]*width\s*:\s*44px/.test(toolRule)) problems.push('.dc-tool-btn 应为 44×44 圆钮（P0-5：曾被 min-height:48 拉成 40×48 椭圆）')
  const brandRule = (chrome.match(/\.dc-brand-s\s*\{[^}]*\}/) || [''])[0]
  if (!/font-size\s*:\s*1[3-9]px/.test(brandRule)) problems.push('.dc-brand-s 字号应 ≥13px（P0-6：品牌副题原为 11px/窄屏 10px）')
  if (/\.dc-tool-btn[^{]*\{[^}]*min-height\s*:\s*var\(--dc-control-h\)/.test(ui)) problems.push('ui.css 不得再把 .dc-tool-btn 拉进 48px 控件家族')
}
if (!/html body \.dc-foot nav a\s*\{[^}]*color:\s*var\(--ink-soft\)/.test(ui)) problems.push('ui.css 缺少页脚链接覆写（P0-3：裸链接朱砂规则会把整排页脚刷红）')
const stripCssComments = text => text.replace(/\/\*[\s\S]*?\*\//g, '')
if (/--card-bg\b/.test(stripCssComments(ui))) problems.push('ui.css 仍引用未定义令牌 --card-bg（P0-4）')
for (const n of [1, 2, 3, 4, 5, 6, 7]) {
  const re = new RegExp(`--dc-day-${n}\\s*:\\s*#[0-9a-fA-F]{6}`)
  const hits = (tokens.match(new RegExp(re, 'g')) || []).length
  if (hits < 3) problems.push(`tokens.css 的 --dc-day-${n} 必须有亮色 + 暗色两套（含 prefers-color-scheme 首帧回退，共 3 处）`)
}
if (!/:root\[data-text-size="large"\]\s*\{\s*zoom:\s*1\.12/.test(ui)) problems.push('ui.css 大字模式缺少根 zoom 兜底（P0-7：站点 px 小字不随 --dc-fs-* 放大）')
if (!/\.VPLocalNav button\s*\{[^}]*min-height:\s*44px/.test(ui)) problems.push('ui.css 应将 VitePress 移动目录/回到顶部按钮规范到 44px 胶囊')
if (problems.length) {
  console.error(problems.join('\n'))
  process.exit(1)
}
console.log('[diuci-core] 配置、渲染与 SEO 契约通过')
