const assert = require('node:assert/strict')

function makeDenseBackup() {
  const types = ['character', 'location', 'faction', 'event']
  const entries = Array.from({ length: 84 }, (_, index) => ({
    id: 'dense-' + index,
    type: types[index % types.length],
    title: index === 0 ? '调查组联络人' : `图谱验收条目 ${String(index).padStart(2, '0')}`,
    slug: 'dense-entry-' + index,
    summary: '用来验收图谱内的定位、标签和关系说明。',
    map_position_x: null,
    map_position_y: null,
  }))
  const relations = []
  const connect = (source, target) =>
    relations.push({
      id: 'dense-link-' + relations.length,
      source_entry_id: entries[source].id,
      target_entry_id: entries[target].id,
      type: 'related',
      note: '密集图谱定位验收',
    })
  for (let index = 1; index <= 24; index++) connect(0, index)
  for (let index = 1; index < entries.length; index++) {
    for (const distance of [1, 4, 9]) connect(index, 1 + ((index - 1 + distance) % (entries.length - 1)))
  }
  return {
    _schemaVersion: 5,
    project: { name: '密集关系图谱验收', slug: 'dense-graph-verification', description: '图谱压力验收项目' },
    entries,
    relations,
  }
}

async function verifyDenseGraph(page, app, captureLayout) {
  const backup = makeDenseBackup()
  await page.getByRole('button', { name: /打开已有项目/ }).click()
  await page.locator('input[type="file"][accept=".json,application/json"]').setInputFiles({
    name: 'dense-graph.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(backup)),
  })
  await page.locator('.workspace-shell').waitFor()
  await page.locator('.mode-bar').getByRole('button', { name: '关系图谱', exact: true }).click()
  const graph = page.locator('.graph-workbench')
  const nodes = graph.locator('.graph-canvas svg g[role="button"]')
  const edges = graph.locator('.graph-edge')
  const focus = graph.getByLabel('聚焦条目')
  const svg = graph.locator('.graph-canvas > svg')
  const centerName = backup.entries[0].title

  await focus.selectOption('')
  await nodes.nth(backup.entries.length - 1).waitFor()
  assert.equal(await nodes.count(), backup.entries.length)
  assert.equal(await edges.count(), backup.relations.length)
  const central = graph.getByRole('button', { name: centerName, exact: true }).and(nodes)
  await central.focus()
  await central.press('Space')
  await graph.locator('.graph-selected-entry h3').getByText(centerName, { exact: true }).waitFor()
  await central.locator('text.graph-entry-nameplate').waitFor()
  await captureLayout('dense-graph-full')

  await graph.getByTitle('放大', { exact: true }).click()
  assert.match(await svg.evaluate((element) => element.style.transform), /scale\(1.2\)/)
  await graph.getByTitle('缩小', { exact: true }).click()
  await graph.getByTitle('重置视图', { exact: true }).click()
  assert.match(await svg.evaluate((element) => element.style.transform), /scale\(1\)/)

  const search = graph.getByLabel('搜索图谱条目', { exact: true })
  await search.fill(centerName)
  assert.equal(await focus.locator('option').count(), 2)
  await focus.selectOption({ label: centerName })
  assert.equal(await nodes.count(), 25)
  assert.equal(await edges.count(), 24)
  const view = await svg.getAttribute('viewBox')
  const [, , width, height] = view.split(' ').map(Number)
  const portrait = central.locator('circle').first()
  assert.equal(Number(await portrait.getAttribute('cx')), width / 2)
  assert.equal(Number(await portrait.getAttribute('cy')), height / 2)
  await graph.locator('.graph-relation-list button').first().click()
  const detail = graph.locator('.graph-relation-detail')
  await detail.getByText('密集图谱定位验收', { exact: true }).waitFor()
  await detail.scrollIntoViewIfNeeded()
  await captureLayout('dense-graph-focus')

  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setSize(1000, 850))
  assert(await graph.evaluate((element) => element.scrollWidth <= element.clientWidth + 2))
  await detail.waitFor()
  await captureLayout('dense-graph-1000')
  await central.focus()
  await central.press('Enter')
  await page.locator('.world-reader h1').getByText(centerName, { exact: true }).waitFor()
  console.log(
    `Dense graph: ${backup.entries.length} nodes / ${backup.relations.length} relations, zoom, focus, details and entry navigation PASS`,
  )
}

module.exports = { verifyDenseGraph }
