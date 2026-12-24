import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { getActiveTab, getBrand, getGroups, getSite, getSites, getTabs, renderFooter, renderHeader, renderNotFoundPage, renderStandalonePage, renderTabBar } from '../src/render/static.mjs'
import { absoluteUrl, escapeHtml, renderMeta, renderRobots, renderSitemap } from '../src/render/seo.mjs'
import { selftest as themeSelftest } from '../src/runtime/theme.mjs'
import { CHROME_ICONS } from '../src/config/icons.mjs'

test('统一体系恰好八个站点且顺序固定', () => {
  assert.deepEqual(getSites().map(site => site.id), ['home', 'k12', 'ciju', 'jiagu', 'lian', 'zimi', 'handle', 'play'])
})

test('四支柱分组覆盖除首页外的全部站点且顺序固定', () => {
  const groups = getGroups()
  assert.deepEqual(groups.map(group => group.id), ['xue', 'zan', 'dong', 'wan'])
  assert.deepEqual(groups.map(group => group.label), ['读诗', '好句', '汉字', '游戏'])
  assert.deepEqual(groups.map(group => group.sites), [['k12'], ['ciju'], ['jiagu', 'zimi', 'handle'], ['play', 'lian']])
  assert.equal(groups[0].hub, 'https://diuci.com/xue/')
  assert.equal(groups[3].hub, 'https://diuci.com/wan/')
  assert.equal(getBrand().tagline, '中文游乐园')
  assert.equal(getBrand().slogan, '读诗词，写汉字，说好句，玩语文')
})

test('品牌更名：学语文与积累馆进入顶栏与页脚', () => {
  const header = renderHeader({ currentSite: 'ciju' })
  assert.match(header, /积累馆/)
  assert.match(header, /class="dc-global-search"/)
  assert.match(header, /action="https:\/\/diuci\.com\/search\/"/)
  assert.doesNotMatch(header, /月冕|大作战/)
  for (const group of getGroups()) {
    assert.ok(header.includes(`aria-controls="dcNav-${group.id}"`), `顶栏缺少 ${group.id} 下拉`)
    assert.ok(header.includes(group.hub), `顶栏缺少 ${group.id} 总览链接`)
  }
  assert.match(renderHeader({ currentSite: 'k12' }), /学语文/)
})

test('当前站在顶栏、菜单和底栏各标记一次', () => {
  assert.equal((renderHeader({ currentSite: 'k12' }).match(/aria-current="page"/g) || []).length, 2)
  assert.equal((renderHeader({ currentSite: 'home' }).match(/aria-current="page"/g) || []).length, 2)
  assert.equal((renderTabBar({ currentSite: 'k12' }).match(/aria-current="page"/g) || []).length, 1)
})

test('移动底栏为五格：首页 + 读诗 / 好句 / 汉字 / 游戏四个方向', () => {
  const tabs = getTabs()
  assert.deepEqual(tabs.map(tab => tab.label), ['首页', '读诗', '好句', '汉字', '游戏'])
  assert.deepEqual(tabs.map(tab => tab.href), ['https://diuci.com/', 'https://k12.diuci.com/', 'https://ciju.diuci.com/', 'https://diuci.com/dong/', 'https://diuci.com/wan/'])
  assert.equal(getActiveTab('home'), 'home')
  assert.equal(getActiveTab('k12'), 'xue')
  assert.equal(getActiveTab('ciju'), 'zan')
  assert.equal(getActiveTab('jiagu'), 'dong')
  assert.equal(getActiveTab('zimi'), 'dong')
  assert.equal(getActiveTab('handle'), 'dong')
  assert.equal(getActiveTab('play'), 'wan')
  assert.equal(getActiveTab('lian'), 'wan')
  const bar = renderTabBar({ currentSite: 'jiagu' })
  assert.match(bar, /class="dc-tab on" href="https:\/\/diuci\.com\/dong\/" aria-current="page"/)
  assert.equal((bar.match(/class="dc-tab on"/g) || []).length, 1)
  const tabCount = [...bar.matchAll(/class="([^"]*)"/g)].filter(match => match[1].split(/\s+/).includes('dc-tab')).length
  assert.equal(tabCount, 5)
  const pillarBar = renderTabBar({ currentSite: 'home', activeTab: 'wan' })
  assert.match(pillarBar, /class="dc-tab on" href="https:\/\/diuci\.com\/wan\/" aria-current="page"/)
  assert.doesNotMatch(pillarBar, /class="dc-tab on" href="https:\/\/diuci\.com\/"/)
})

test('八站页脚内容完全一致并指向主站法律中心', () => {
  const footer = renderFooter()
  for (const site of getSites()) assert.equal(renderFooter({ currentSite: site.id }), footer)
  assert.match(footer, /https:\/\/diuci\.com\/legal\//)
  assert.match(footer, /中文游乐园/)
  assert.doesNotMatch(footer, /大语文学习乐园/)
  assert.match(footer, /学语文/)
  assert.match(footer, /积累馆/)
  assert.doesNotMatch(footer, /aria-current/)
})

test('页脚不暴露明文邮箱', () => {
  const footer = renderFooter()
  assert.doesNotMatch(footer, /mailto:|hi@diuci\.com/)
})

test('未知站点会明确失败', () => {
  assert.throws(() => getSite('missing'), /未知站点/)
})

test('SEO 输出可解析且转义用户文本', () => {
  assert.equal(escapeHtml('<a&"'), '&lt;a&amp;&quot;')
  assert.equal(absoluteUrl('https://diuci.com', '/search/?q=你好'), 'https://diuci.com/search/?q=%E4%BD%A0%E5%A5%BD')
  const meta = renderMeta({ title: '<测试>', description: '说明', canonical: 'https://diuci.com/', jsonLd: [{ '@type': 'WebSite', name: '<测试>' }] })
  assert.match(meta, /&lt;测试&gt;/)
  assert.doesNotMatch(meta, /<script type="application\/ld\+json">.*<测试>/)
  assert.match(renderSitemap([{ loc: 'https://diuci.com/' }]), /<loc>https:\/\/diuci\.com\/<\/loc>/)
  assert.match(renderRobots({ origin: 'https://diuci.com' }), /Allow: \//)
})

test('主题机械件自检通过（含 cookie secure 标志）', () => {
  assert.deepEqual(themeSelftest(), [])
})

test('外壳图标只有 CHROME_ICONS 一个来源，静态渲染与 Vue 组件不得手抄路径', () => {
  const header = renderHeader({ currentSite: 'home' })
  for (const name of ['bars', 'x', 'search', 'sun', 'moon', 'caret']) {
    assert.ok(header.includes(CHROME_ICONS[name]), `静态顶栏缺少图标 ${name}`)
  }
  const vue = readFileSync(new URL('../src/components/SiteHeader.vue', import.meta.url), 'utf8')
  assert.ok(vue.includes('CHROME_ICONS'), 'SiteHeader.vue 未引用 CHROME_ICONS')
  assert.ok(vue.includes('ICON_PATHS'), 'SiteHeader.vue 未引用 ICON_PATHS 方向图标')
  const literalPaths = [...vue.matchAll(/ d="([^"$]+)"/g)].map(m => m[1]).filter(d => d.startsWith('M'))
  assert.deepEqual(literalPaths, [], 'SiteHeader.vue 存在手抄的图标路径，会与其他实现漂移')
})

test('v2 导航方向：读诗 / 好句 / 汉字 / 游戏带图标与方向色标记', () => {
  const header = renderHeader({ currentSite: 'jiagu' })
  for (const label of ['读诗', '好句', '汉字', '游戏']) assert.ok(header.includes(`</svg>${label}<svg class="dc-caret"`), `顶栏按钮缺少图标或文字 ${label}`)
  for (const id of ['xue', 'zan', 'dong', 'wan']) assert.ok(header.includes(`data-group="${id}"`), `顶栏缺少 data-group=${id}`)
  assert.match(header, /<svg class="dc-nav-gicon"/)
  assert.match(renderTabBar({ currentSite: 'home' }), /<span class="tx">读诗<\/span>/)
  const notFound = renderNotFoundPage({ currentSite: 'k12' })
  assert.match(notFound, /四个方向，随便逛逛/)
  assert.doesNotMatch(notFound, /四个学习入口/)
})

test('静态独立页统一壳由核心生成并带 skip-link / main / mountChrome', () => {
  const html = renderStandalonePage({
    title: '独立页', description: '说明', canonical: 'https://jiagu.diuci.com/stories/ri/',
    currentSite: 'jiagu', mainClass: 'story-page dc-page-in', mainHtml: '<h1>日</h1>',
    stylesheets: ['/stories/core/tokens.css'], scripts: ['<script type="module">import { mountChrome } from "/stories/core/navigation.mjs";mountChrome();</script>']
  })
  assert.match(html, /id="main-content" class="story-page dc-page-in" tabindex="-1"/)
  assert.match(html, /class="dc-skip-link" href="#main-content"/)
  assert.match(html, /dc-tabbar/)
  assert.match(html, /mountChrome\(\)/)
  assert.match(html, /meta name="theme-color"/)
  assert.equal((html.match(/<main\b/g) || []).length, 1)
})

test('统一 404 页带搜索、返回入口与当前站导航', () => {
  const html = renderNotFoundPage({ currentSite: 'k12' })
  assert.match(html, /class="dc-not-found"/)
  assert.match(html, /action="https:\/\/diuci\.com\/search\/"/)
  assert.match(html, /学语文/)
  assert.equal((html.match(/<main\b/g) || []).length, 1)
})

test('progress.mjs 导出/导入与复习状态纯函数自检', async () => {
  const mod = await import('../src/runtime/progress.mjs')
  const site = 'k12'
  const state = mod.emptyProgress(site)
  state.favorites['poem:1'] = { type: 'poem', id: '1', title: '测试', url: '/poems/1', addedAt: 1 }
  state.reviews['poem:1'] = { box: 0, due: 1, last: 0, lapses: 0 }
  const code = mod.encodeExport(site, state)
  assert.ok(code.startsWith('DCP1-'))
  const decoded = mod.decodeExport(code)
  assert.equal(decoded.site, site)
  assert.equal(decoded.data.favorites['poem:1'].title, '测试')
  assert.equal(mod.decodeExport('bad-code'), null)
})
