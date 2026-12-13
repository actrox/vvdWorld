const { verifyDenseGraph } = require('./dense-graph-check')
const { _electron } = require('playwright-core')
/* global window, document */
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')
const root = path.resolve(__dirname, '..')
// 独立用户目录避免布局验收写入日常项目。
async function main() {
  const env = {
    ...process.env,
    WDWORLD_PREVIEW: '1',
    WDWORLD_TEST_USER_DATA: fs.mkdtempSync(path.join(os.tmpdir(), 'wdworld-layout-')),
  }
  delete env.ELECTRON_RUN_AS_NODE
  const highDpi = process.argv.includes('--high-dpi')
  const app = await _electron.launch({
    executablePath: process.env.WDWORLD_TEST_ELECTRON || require('electron'),
    args: [...(highDpi ? ['--force-device-scale-factor=1.25'] : []), root],
    env,
  })
  const captureLayout = async (name, url) => {
    const capture = await app.evaluate(async ({ BrowserWindow }, targetUrl) => {
      const windows = BrowserWindow.getAllWindows()
      const view = (targetUrl ? windows.find((win) => win.webContents.getURL() === targetUrl) : windows[0])
        .webContents
      await view.capturePage(undefined, { stayHidden: true, stayAwake: true })
      await new Promise((resolve) => setTimeout(resolve, 200))
      return (await view.capturePage(undefined, { stayHidden: true, stayAwake: true }))
        .toPNG()
        .toString('base64')
    }, url)
    fs.mkdirSync(path.join(root, 'test-results'), { recursive: true })
    fs.writeFileSync(
      path.join(root, 'test-results', `layout-${name}${highDpi ? '-125dpi' : ''}.png`),
      Buffer.from(capture, 'base64'),
    )
  }
  const errors = []
  try {
    const page = await app.firstWindow()
    page.setDefaultTimeout(20000)
    if (highDpi) assert(await page.evaluate(() => window.devicePixelRatio >= 1.24))
    page.on('pageerror', (e) => errors.push(e.message))
    await page.locator('.language-picker').selectOption('zh-CN')
    await page.locator('[data-mode="free"]').click()
    await page.locator('.welcome-panel').waitFor()
    await captureLayout('welcome')
    if (process.argv.includes('--welcome-only')) return
    if (process.argv.includes('--dense-only')) {
      await app.evaluate(({ BrowserWindow }) => {
        const window = BrowserWindow.getAllWindows()[0]
        window.setMinimumSize(800, 600)
        window.setSize(1440, 960)
      })
      await verifyDenseGraph(page, app, captureLayout)
      assert.deepEqual(errors, [])
      return
    }

    await page.getByRole('button', { name: /打开示例世界/ }).click()
    await page.locator('.workspace-shell').waitFor()
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setMinimumSize(800, 600))
    const pages = [
      ['创作总览', '.creation-overview', 'overview'],
      ['OC 创作者', '.character-shell', 'characters'],
      ['世界观设定', '.workspace-shell', 'world'],
      ['地图', '.map-workbench', 'map'],
      ['关系图谱', '.graph-workbench', 'graph'],
      ['故事时间线', '.timeline-workbench', 'timeline'],
      ['小说 AI 辅助', '.novel-shell', 'novel'],
      ['酒馆制作', '.workshop-shell', 'tavern'],
      ['TRPG 主持人', '.workshop-shell', 'trpg'],
      ['局域网房间', '.lan-workspace', 'lan'],
    ]
    for (const width of [1440, 1000, 800]) {
      await app.evaluate(
        ({ BrowserWindow }, width) => BrowserWindow.getAllWindows()[0].setSize(width, 960),
        width,
      )
      for (const [name, selector, file] of pages) {
        if (file === 'lan' && width === 1440) {
          await page.locator('.mode-bar').getByRole('button', { name: '酒馆制作', exact: true }).click()
          await page.getByRole('button', { name: '进入对话房间', exact: true }).click()
        } else if (file === 'map') {
          await page.locator('.mode-bar').getByRole('button', { name: '世界观设定', exact: true }).click()
          await page.locator('.view-switcher').getByRole('button', { name, exact: true }).click()
        } else await page.locator('.mode-bar').getByRole('button', { name, exact: true }).click()
        const surface = page.locator(selector)
        await surface.waitFor()
        if (file === 'characters') {
          const back = page.getByRole('button', { name: '返回画廊', exact: true })
          if (await back.isVisible()) await back.click()
          await page.locator('.character-gallery').waitFor()
          if (width === 1440) {
            for (const name of ['zhou-lan', 'chen-du']) {
              const portrait = page.locator('.character-gallery img[src*="' + name + '"]')
              await portrait.waitFor()
              assert(await portrait.evaluate((img) => img.complete && img.naturalWidth > 0))
            }
          }
        }
        if (file === 'lan' && width === 1440) {
          await captureLayout('lan-setup')
          await page.getByLabel('玩家发言后自动回复').uncheck()
          assert.equal(await page.getByLabel('房间类型', { exact: true }).inputValue(), 'tavern')
          await page.getByRole('button', { name: '创建房间', exact: true }).click()
          await page.getByRole('button', { name: '结束房间', exact: true }).waitFor()
          await page.locator('.conversation-character').waitFor()
          await page.getByLabel('对话内容', { exact: true }).fill('窗外的雨停了，我们从港口开始新的故事。')
          await page.getByRole('button', { name: '发送', exact: true }).click()
          await page
            .getByRole('log')
            .getByText('窗外的雨停了，我们从港口开始新的故事。', { exact: false })
            .waitFor()
          await page.evaluate(async () => {
            for (let index = 1; index <= 12; index++) {
              const result = await window.lanRoom.action({ action: 'chat', text: '长对话验收消息 ' + index })
              if (!result.ok) throw new Error(result.error)
            }
          })
          const log = page.getByRole('log')
          await log.getByText('长对话验收消息 12', { exact: false }).waitFor()
          await log.evaluate((element) => {
            element.scrollTop = 0
          })
          await page.getByRole('button', { name: '跳到最新消息', exact: true }).click()
          assert(
            await log.evaluate(
              (element) => element.scrollHeight - element.clientHeight - element.scrollTop < 32,
            ),
          )
          await page.getByRole('button', { name: '手动保存记录', exact: true }).click()
          await page.locator('.tavern-session-records button').first().click()
          await page
            .locator('.tavern-session-transcript')
            .getByText('窗外的雨停了，我们从港口开始新的故事。', { exact: false })
            .waitFor()
          await page.getByRole('button', { name: '返回当前对话', exact: true }).click()
          await page.getByRole('log').waitFor()
          await page.getByRole('button', { name: '结束房间', exact: true }).click()
          await page.locator('.tavern-offline-library .tavern-session-records button').first().click()
          await page
            .locator('.tavern-session-transcript')
            .getByText('窗外的雨停了，我们从港口开始新的故事。', { exact: false })
            .waitFor()
          await captureLayout('tavern-history-1440')
          await page.getByRole('button', { name: '返回开房设置', exact: true }).click()
          await page.getByRole('button', { name: '创建房间', exact: true }).click()
          await page.getByRole('log').waitFor()
        }
        if (file === 'graph') {
          await page.getByLabel('聚焦条目').selectOption('')
          assert.equal(await page.getByLabel('聚焦条目').inputValue(), '')
          await page.locator('.graph-relation-list button').first().click()
          assert.equal(await page.locator('.graph-relation-detail img').count(), 2)
        }
        if (file === 'timeline') {
          await page.locator('.timeline-lane-event').first().click()
          await page.locator('.timeline-event-detail').waitFor()
          const links = page.locator('.timeline-link-panel')
          if (width === 1440) {
            await links.getByText('添加事件连线', { exact: true }).click()
            const destination = await page
              .locator('.timeline-lane-event')
              .last()
              .getAttribute('data-timeline-event')
            await links.getByLabel('目标事件', { exact: true }).selectOption(destination)
            await links.getByLabel('事件关系说明', { exact: true }).fill('因果检验')
            await links.getByRole('button', { name: '保存事件连线', exact: true }).click()
          }
          await links.getByText('因果检验', { exact: true }).waitFor()
          await page.locator('.timeline-connectors span').first().waitFor()

          const layout = page.locator('.timeline-view-controls')
          await layout.getByRole('button', { name: '比例时间轴', exact: true }).click()
          const markers = page.locator('.timeline-scale-markers button')
          const positions = await markers.evaluateAll((nodes) =>
            nodes.map((node) => parseFloat(node.style.left)).sort((a, b) => a - b),
          )
          assert.equal(positions[0], 0)
          assert.equal(positions[positions.length - 1], 100)
          assert(
            positions.some(
              (left, index) =>
                index > 0 && index < positions.length - 1 && left !== (100 * index) / (positions.length - 1),
            ),
          )
          await markers.first().click()
          await page.locator('.timeline-event-detail').waitFor()
          await captureLayout(`timeline-scale-${width}`)
          await layout.getByRole('button', { name: '时间轴', exact: true }).click()
        }
        if (file === 'world') {
          const item = page.locator('[data-entry-id]').first()
          if (await item.count()) {
            await item.click()
            await page.locator('.world-reader h1').waitFor()
            if (width === 1440) {
              await page.getByRole('button', { name: '编辑条目', exact: true }).click()
              const summary = page.getByLabel('条目摘要', { exact: true })
              const original = await summary.inputValue()
              await summary.fill('阅读页保存验证')
              await page.getByRole('button', { name: '返回阅读', exact: true }).click()
              await page.locator('.world-reader').getByText('阅读页保存验证', { exact: true }).waitFor()
              await page.getByRole('button', { name: '编辑条目', exact: true }).click()
              await summary.fill(original)
              await page.getByRole('button', { name: '返回阅读', exact: true }).click()
              await page.locator('.world-reader h1').waitFor()
            }
          }
        }
        if (file === 'trpg' && width === 1440) {
          await page
            .locator('#workshop-scene')
            .getByLabel('场景与分支')
            .fill('旧钟楼入口\n钟声停止后，调查员抵达石阶。\n\n地下回廊\n潮湿的走廊通向旧档案室。')
          await page
            .locator('.workshop-section-nav')
            .getByRole('button', { name: /线索与秘密/ })
            .click()
          await page
            .locator('#workshop-clues')
            .getByLabel('线索与获取途径')
            .fill('门牌上的旧年号\n遗失的钥匙')
          await page.locator('.workshop-section-nav').getByRole('button', { name: /场景/ }).click()
          assert.equal(await page.locator('.trpg-scene-cards button').count(), 2)
          const cover = page.getByLabel('场景封面', { exact: true })
          await cover.selectOption({ index: 1 })
          const coverId = await cover.inputValue()
          await page.locator('.trpg-current-scene .trpg-scene-cover').waitFor()
          await page.locator('.trpg-scene-cards button').nth(1).click()
          assert.equal(await cover.inputValue(), '')
          await page.locator('.trpg-scene-cards button').first().click()
          assert.equal(await cover.inputValue(), coverId)

          await page.locator('.trpg-clue-row input').first().check()
          await page
            .locator('.workshop-section-nav')
            .getByRole('button', { name: /线索与秘密/ })
            .click()
          assert.match(
            await page.locator('#workshop-clues').getByLabel('线索与获取途径').inputValue(),
            /\[x\] 门牌上的旧年号/,
          )
          await page.locator('.workshop-section-nav').getByRole('button', { name: /场景/ }).click()
        }
        if (file === 'trpg' && width === 1440) {
          await page.locator('.trpg-live-controls').getByRole('button', { name: '进入跑团房间' }).click()
          await page.getByLabel('玩家发言后自动回复').uncheck()
          await page.getByRole('button', { name: '创建房间', exact: true }).click()
          const roomCode = page.locator('.lan-invite strong')
          await roomCode.waitFor()
          const room = await page.evaluate(async () => (await window.lanRoom.state()).state)
          const guestWindow = app.waitForEvent('window')
          await app.evaluate(({ BrowserWindow }, url) => {
            const guest = new BrowserWindow({
              show: false,
              webPreferences: {
                sandbox: true,
                nodeIntegration: false,
                contextIsolation: true,
                backgroundThrottling: false,
              },
            })
            void guest.loadURL(url)
          }, 'http://127.0.0.1:' + room.port)
          const guest = await guestWindow
          await guest.locator('#language').selectOption('en')
          await guest.locator('#code').fill(room.code)
          await guest.locator('#name').fill('验收玩家')
          await guest.getByRole('button', { name: 'Join', exact: true }).click()
          await guest.locator('#room').waitFor()
          assert.equal(await guest.locator('#sceneImage').isVisible(), false)
          await page.locator('.mode-bar').getByRole('button', { name: 'TRPG 主持人', exact: true }).click()
          const panel = page.locator('.trpg-live-controls')
          await panel.getByText('验收玩家', { exact: true }).waitFor()
          await page.locator('.trpg-current-scene .trpg-scene-cover').waitFor()
          const publication = page.locator('.trpg-scene-publication')
          await publication.locator('summary').click()
          assert.equal(await publication.getByLabel('玩家可见文案').inputValue(), '')
          await publication.getByLabel('玩家可见文案').fill('旧钟楼入口的门半开着。')
          await publication.getByLabel('同时公开场景封面', { exact: true }).check()
          await publication.getByRole('button', { name: '预览公开场景' }).click()
          await publication.locator('.trpg-public-preview').getByText('旧钟楼入口的门半开着。').waitFor()
          assert.equal(
            await page.evaluate(async () => (await window.lanRoom.state()).state.scene),
            room.scene,
          )
          assert.equal(await guest.locator('#sceneImage').isVisible(), false)
          await publication.getByRole('button', { name: '确认发布场景' }).click()
          await publication.getByText('已发布公开场景', { exact: true }).waitFor()
          await guest.locator('#sceneImage').waitFor()
          await guest.waitForFunction(() => document.querySelector('#sceneImage').naturalWidth > 0)
          assert.equal(await guest.locator('#scene').textContent(), '旧钟楼入口的门半开着。')
          await captureLayout('trpg-player-scene', guest.url())
          await guest.close()

          assert.equal(
            await page.evaluate(async () => (await window.lanRoom.state()).state.scene),
            '旧钟楼入口的门半开着。',
          )
          await publication.locator('summary').click()

          await panel.getByRole('button', { name: 'd6', exact: true }).click()
          await panel.getByRole('button', { name: '掷骰', exact: true }).click()
          const roll = panel.getByRole('status')
          await roll.waitFor()
          assert.match(await roll.innerText(), /1d6 = [1-6]/)
          await panel.locator('.trpg-live-initiative summary').click()
          await panel.getByLabel('先攻顺序', { exact: true }).fill('验收玩家 = 12')
          await panel.getByRole('button', { name: '发布先攻顺序' }).click()
          await panel.locator('.trpg-initiative').getByText('验收玩家 · 12', { exact: true }).waitFor()
          await captureLayout('trpg-live-1440')
          page.once('dialog', (dialog) => dialog.accept())
          await panel.getByRole('button', { name: '移出房间', exact: true }).click()
          await panel.getByText('等待玩家加入', { exact: true }).waitFor()
          await panel.getByRole('button', { name: '进入跑团房间' }).click()
          await page.getByRole('log').getByText(/1d6/).waitFor()
          await page.getByRole('button', { name: '结束房间', exact: true }).click()
          await page.getByRole('button', { name: '创建房间', exact: true }).waitFor()
          await page.locator('.mode-bar').getByRole('button', { name: 'TRPG 主持人', exact: true }).click()
          await panel.getByText('未开启跑团房间', { exact: true }).waitFor()
        }
        if (file === 'tavern') {
          await page.getByLabel('角色卡名称', { exact: true }).fill('分区切换保留草稿')
          for (const [label, id] of [
            ['角色卡收藏', 'library'],
            ['角色场景卡', 'scenario'],
            ['世界书制作', 'book'],
            ['创作草稿', 'draft'],
          ]) {
            await page
              .locator('.workshop-section-nav')
              .getByRole('button', { name: new RegExp(label) })
              .click()
            assert(
              await page.locator('#workshop-' + id).evaluate((el) => {
                const r = el.getBoundingClientRect()
                return r.top >= 0 && r.top < window.innerHeight
              }),
            )
          }
        }
        if (file === 'tavern')
          assert.equal(await page.getByLabel('角色卡名称', { exact: true }).inputValue(), '分区切换保留草稿')
        assert(
          await surface.evaluate((el) => el.scrollWidth <= el.clientWidth + 2),
          `${file} overflow at ${width}`,
        )
        // 点击输入控件会滚动外层页面；截图统一返回顶部，便于比较首屏。
        if (file === 'lan')
          await surface.evaluate((el) => {
            el.scrollTop = 0
          })
        await captureLayout(`${file}-${width}`)
        if (width === 1440 && file === 'graph') {
          const node = page.locator('.graph-canvas svg [role="button"]').first()
          const title = await node.getAttribute('aria-label')
          await node.focus()
          await node.press('Enter')
          assert.equal(await page.locator('.world-reader h1').innerText(), title)
        }
        if (width === 1440 && file === 'timeline') {
          await page
            .locator('.timeline-event-detail')
            .getByRole('button', { name: /查看条目/ })
            .click()
          await page.locator('.world-reader h1').waitFor()
        }

        if (file === 'characters') {
          await page.locator('.character-gallery button').first().click()
          await page.locator('.dossier-layout').waitFor()
          await captureLayout(`dossier-${width}`)
        }
      }
    }
    assert.deepEqual(errors, [])
    console.log('Workspace layouts, room history, TRPG controls and 1440/1000/800px layouts PASS')
  } finally {
    await app.evaluate(({ app }) => app.exit()).catch(() => {})
  }
}
main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
