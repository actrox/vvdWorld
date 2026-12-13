const { _electron } = require('playwright-core')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')
const http = require('node:http')
/* global window */
const root = path.resolve(__dirname, '..')
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'wdworld-characters-'))
const server = http.createServer(async (req, res) => {
  for await (const _chunk of req) {
    void _chunk // 接收完整请求后返回确定性的候选。
  }
  res.writeHead(200, { 'Content-Type': 'application/json' })
  res.end(
    JSON.stringify({
      choices: [
        {
          message: {
            content: JSON.stringify({
              name: '候选角色',
              concept: 'AI 概念',
              appearance: '银发',
              personality: '冷静',
              motivation: '调查',
              background: '港口',
              relationships: '同伴',
              arc: '成长',
            }),
          },
          finish_reason: 'stop',
        },
      ],
    }),
  )
})
async function main() {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const env = { ...process.env, WDWORLD_PREVIEW: '1', WDWORLD_TEST_USER_DATA: profile }
  delete env.ELECTRON_RUN_AS_NODE
  let app, page
  const errors = []
  const launch = async () => {
    app = await _electron.launch({
      executablePath: process.env.WDWORLD_TEST_ELECTRON || require('electron'),
      args: [root],
      env,
    })
    page = await app.firstWindow()
    page.setDefaultTimeout(20000)
    page.on('pageerror', (error) => errors.push(error.message))
    await page.locator('.language-picker').selectOption('zh-CN')
  }
  const editCharacter = async () => {
    await page.locator('.character-shell').waitFor()
    if (await page.locator('.character-gallery').isVisible())
      await page.locator('.character-gallery button').first().click()
    const edit = page.getByRole('button', { name: '编辑档案', exact: true })
    if (await edit.isVisible()) await edit.click()
  }
  const mode = async (name) => {
    await page.locator('.mode-bar').getByRole('button', { name, exact: true }).click()
    if (name === 'OC 创作者') await editCharacter()
  }
  const save = async () => {
    await page.getByRole('button', { name: '保存角色', exact: true }).click()
    await page.getByRole('status').filter({ hasText: '已保存' }).waitFor()
  }
  try {
    await launch()
    await page.locator('[data-mode="oc"]').click()
    await page.getByRole('button', { name: /新建世界/ }).click()
    await page.getByPlaceholder('例如：雾海纪元').fill('OC 架构验收')
    await page.getByRole('button', { name: '创建并进入', exact: true }).click()
    await editCharacter()
    await page.getByLabel('角色名称', { exact: true }).fill('测试角色')
    await page.getByLabel('角色概念', { exact: true }).fill('港口调查员')
    await page.getByLabel('外貌', { exact: true }).fill('蓝衣')
    await page.getByLabel('性格', { exact: true }).fill('冷静')
    await save()
    const characterId = await page.getByLabel('选择角色', { exact: true }).inputValue()
    assert(characterId)
    await page.getByRole('button', { name: '生成关联酒馆卡', exact: true }).click()
    await page.getByRole('status').filter({ hasText: '已生成关联角色卡' }).waitFor()
    await mode('酒馆制作')
    await page.getByLabel('选择收藏角色卡', { exact: true }).selectOption({ label: '测试角色' })
    await page.getByRole('button', { name: '预览并载入收藏', exact: true }).click()
    await page.getByRole('button', { name: '确认导入', exact: true }).click()
    assert.equal(await page.getByLabel('角色卡名称', { exact: true }).inputValue(), '测试角色')
    await page.getByLabel('角色性格', { exact: true }).fill('酒馆专属性格')
    await page.getByLabel('开场白', { exact: true }).fill('欢迎来到港口')
    await mode('OC 创作者')
    await page.getByLabel('选择角色', { exact: true }).selectOption(characterId)
    await page.getByLabel('角色名称', { exact: true }).fill('改名角色')
    await page.getByLabel('性格', { exact: true }).fill('热情')
    await save()
    await mode('酒馆制作')
    await page.getByText('personality（冲突，默认保留卡片）', { exact: false }).waitFor()
    await page.getByRole('button', { name: '确认同步选择的字段', exact: true }).click()
    assert.equal(await page.getByLabel('角色卡名称', { exact: true }).inputValue(), '改名角色')
    assert.equal(await page.getByLabel('角色性格', { exact: true }).inputValue(), '酒馆专属性格')
    assert.equal(await page.getByLabel('开场白', { exact: true }).inputValue(), '欢迎来到港口')
    await mode('OC 创作者')
    await page.getByLabel('选择角色', { exact: true }).selectOption(characterId)
    await page.evaluate(
      (endpoint) =>
        window.novelAI.saveSettings({
          provider: 'custom',
          protocol: 'chat',
          endpoint,
          model: 'test',
          key: '',
          clearKey: true,
        }),
      'http://127.0.0.1:' + server.address().port + '/v1',
    )
    await page.getByRole('button', { name: '生成辅助草稿', exact: true }).click()
    await page.getByRole('heading', { name: 'AI 候选预览', exact: true }).waitFor()
    assert.equal(await page.getByLabel('角色名称', { exact: true }).inputValue(), '改名角色')
    await page.getByRole('button', { name: '拒绝候选', exact: true }).click()
    await page.getByLabel('外貌', { exact: true }).fill('红衣')
    // 切换触发草稿 flush，验证未点击保存时也能持久化。
    await mode('酒馆制作')
    await app.evaluate(({ app }) => app.exit())
    app = null
    await launch()
    await page.locator('[data-mode="oc"]').click()
    await page.getByText('OC 架构验收', { exact: true }).click()
    await editCharacter()
    await page.getByLabel('选择角色', { exact: true }).selectOption(characterId)
    assert.equal(await page.getByLabel('角色名称', { exact: true }).inputValue(), '改名角色')
    assert.equal(await page.getByLabel('外貌', { exact: true }).inputValue(), '红衣')
    // 验证新导航真实跳转，以及阅读、编辑、新建三种角色状态。
    await mode('创作总览')
    await page.locator('.overview-characters').getByRole('button').first().click()
    await page.locator('.character-reading').waitFor()
    assert.equal(await page.locator('.portrait-card h1').innerText(), '改名角色')
    await page.getByRole('button', { name: '编辑档案', exact: true }).click()
    assert.equal(await page.getByLabel('外貌', { exact: true }).inputValue(), '红衣')
    await page.getByRole('button', { name: '新建角色', exact: true }).click()
    assert.equal(await page.getByLabel('角色名称', { exact: true }).inputValue(), '')
    await page.getByRole('button', { name: '返回画廊', exact: true }).click()
    await page.getByPlaceholder('搜索角色').fill('不存在的名字')
    assert.equal(await page.locator('.character-gallery button').count(), 0)
    await page.getByPlaceholder('搜索角色').fill('改名')
    await page.locator('.character-gallery button').first().click()
    await page.locator('.character-reading').waitFor()
    await mode('关系图谱')
    await page.locator('.workspace-main').waitFor()
    await mode('故事时间线')
    await page.locator('.workspace-main').waitFor()
    await mode('创作总览')
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setSize(1000, 760))
    assert(await page.locator('.creation-overview').evaluate((el) => el.scrollWidth <= el.clientWidth + 1))
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setSize(1440, 960))
    await page.locator('.overview-characters').getByRole('button').first().click()
    await page.locator('.character-reading').waitFor()
    fs.mkdirSync(path.join(root, 'test-results'), { recursive: true })
    const capture = await app.evaluate(async ({ BrowserWindow }) => {
      const view = BrowserWindow.getAllWindows()[0].webContents
      await view.capturePage(undefined, { stayHidden: true, stayAwake: true })
      await new Promise((resolve) => setTimeout(resolve, 300))
      return (await view.capturePage(undefined, { stayHidden: true, stayAwake: true }))
        .toPNG()
        .toString('base64')
    })
    fs.writeFileSync(
      path.join(root, 'test-results', 'characters-desktop.png'),
      Buffer.from(capture, 'base64'),
    )
    assert.deepEqual(errors, [])
    console.log(
      'OC identity, AI preview, card conflict sync, draft flush and encrypted restart PASS. Profile: ' +
        profile,
    )
  } catch (error) {
    if (page) console.error(await page.locator('body').innerText())
    throw error
  } finally {
    if (app) await app.evaluate(({ app }) => app.exit()).catch(() => {})
    server.closeAllConnections()
    await new Promise((resolve) => server.close(resolve))
  }
}
main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
