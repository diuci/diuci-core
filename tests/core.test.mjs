import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { getSite, getSites, renderFooter, renderHeader, renderTabBar } from '../src/render/static.mjs'
import { absoluteUrl, escapeHtml, renderMeta, renderRobots, renderSitemap } from '../src/render/seo.mjs'
import { selftest as themeSelftest } from '../src/runtime/theme.mjs'
import { CHROME_ICONS } from '../src/config/icons.mjs'

test('统一体系恰好八个站点且顺序固定', () => {
  assert.deepEqual(getSites().map(site => site.id), ['home', 'k12', 'ciju', 'jiagu', 'lian', 'zimi', 'handle', 'play'])
})

test('桌面顶栏与移动底栏使用不同词句标签', () => {
  const header = renderHeader({ currentSite: 'ciju' })
  const tabs = renderTabBar({ currentSite: 'ciju' })
  assert.match(header, /好词好句/)
  assert.doesNotMatch(header, /月冕|大作战/)
  assert.match(header, /class="dc-global-search"/)
  assert.match(header, /action="https:\/\/diuci\.com\/search\/"/)
  assert.match(tabs, />词句</)
  const tabCount = [...tabs.matchAll(/class="([^"]*)"/g)].filter(match => match[1].split(/\s+/).includes('dc-tab')).length
  assert.equal(tabCount, 8)
})

test('当前站在顶栏、菜单和底栏各标记一次', () => {
  assert.equal((renderHeader({ currentSite: 'k12' }).match(/aria-current="page"/g) || []).length, 2)
  assert.equal((renderTabBar({ currentSite: 'k12' }).match(/aria-current="page"/g) || []).length, 1)
})

test('八站页脚内容完全一致并指向主站法律中心', () => {
  const footer = renderFooter()
  for (const site of getSites()) assert.equal(renderFooter({ currentSite: site.id }), footer)
  assert.match(footer, /https:\/\/diuci\.com\/legal\//)
  assert.match(footer, /中文学习与文字乐园/)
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
  assert.match(renderSitemap([{ loc: 'https://diuci.com/' }]), /<loc>https:\/\/diuci.com\/<\/loc>/)
  assert.match(renderRobots({ origin: 'https://diuci.com' }), /Allow: \//)
})

test('主题机械件自检通过（含 cookie secure 标志）', () => {
  assert.deepEqual(themeSelftest(), [])
})

test('外壳图标只有 CHROME_ICONS 一个来源，静态渲染与 Vue 组件不得手抄路径', () => {
  const header = renderHeader({ currentSite: 'home' })
  for (const name of ['bars', 'x', 'search', 'sun', 'moon']) {
    assert.ok(header.includes(CHROME_ICONS[name]), `静态顶栏缺少图标 ${name}`)
  }
  const vue = readFileSync(new URL('../src/components/SiteHeader.vue', import.meta.url), 'utf8')
  assert.ok(vue.includes('CHROME_ICONS'), 'SiteHeader.vue 未引用 CHROME_ICONS')
  const literalPaths = [...vue.matchAll(/ d="([^"$]+)"/g)].map(m => m[1]).filter(d => d.startsWith('M'))
  assert.deepEqual(literalPaths, [], 'SiteHeader.vue 存在手抄的图标路径，会与其他实现漂移')
})
