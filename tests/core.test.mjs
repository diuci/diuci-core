import test from 'node:test'
import assert from 'node:assert/strict'
import { getSite, getSites, renderFooter, renderHeader, renderTabBar } from '../src/render/static.mjs'
import { absoluteUrl, escapeHtml, renderMeta, renderRobots, renderSitemap } from '../src/render/seo.mjs'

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
