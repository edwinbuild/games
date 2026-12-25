// Plays today's jugs along the solver's moves (shown in test mode only): tap a jug then where it
// goes; a move that does nothing says why and costs nothing; undo takes a move back; a refresh
// keeps the water; the solver's way lands on the fewest moves. Then level 1, to its stars.
/** Pours by dragging one jug onto another. */
async function dragPour(page, [from, to]) {
  const a = await page.locator('.wj-jug').nth(from).boundingBox()
  const b = await page.locator('.wj-jug').nth(to).boundingBox()
  const before = await page.locator('.wj-scene').getAttribute('data-state')
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await page.mouse.down()
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 3, { steps: 6 }); await page.mouse.up()
  await page.waitForTimeout(150)
  if ((await page.locator('.wj-scene').getAttribute('data-state')) === before) throw new Error('dragging a jug onto another should pour')
}
async function play(page, { checks = false } = {}) {
  const scene = page.locator('.wj-scene')
  await scene.waitFor()
  const way = JSON.parse(await scene.getAttribute('data-solution'))
  if (!way.length) throw new Error('no solution shown')
  const at = (i, end) => (i === -1 ? page.locator(end === 0 ? '.wj-tap' : '.wj-drain') : page.locator('.wj-jug').nth(i))
  async function move([from, to]) {
    await at(from, 0).click()
    await at(to, 1).click()
    await page.waitForTimeout(80)
  }
  if (checks) {
    // Pour from an empty jug (or into a full one): nothing happens, and it says why.
    const state = (await scene.getAttribute('data-state')).split(',').map(Number)
    const empty = state.findIndex((v) => v === 0)
    const other = state.findIndex((v, i) => i !== empty)
    await move([empty, other])
    await page.locator('.wj-say').getByText(/is empty|already full/).waitFor()
    await page.getByText(/^0 moves · fewest/).waitFor()
  }
  for (let s = 0; s < way.length; s++) {
    if (checks && s === 2) {
      const before = await scene.getAttribute('data-state')
      await page.reload(); await scene.waitFor()
      if ((await scene.getAttribute('data-state')) !== before) throw new Error('a refresh should keep the water')
    }
    if (checks && s === 1 && way[s][0] >= 0 && way[s][1] >= 0) await dragPour(page, way[s])
    else await move(way[s])
    if (checks && s === 0) {
      await page.getByText(/^1 move · fewest/).waitFor()
      await page.getByRole('button', { name: /^Undo/ }).click()
      await page.getByText(/^0 moves · fewest/).waitFor()
      await move(way[0])
    }
  }
  return way.length
}

module.exports = async ({ page, B }) => {
  await page.context().addInitScript(() => localStorage.setItem('qg:test-solutions', 'true'))
  await page.goto(B + '/water-jugs/')
  const par = Number((await page.getByText(/Fewest possible: \d+/).textContent()).match(/Fewest possible: (\d+)/)[1])
  const n = await play(page, { checks: true })
  if (n !== par) throw new Error(`solver way ${n} should equal the fewest ${par}`)
  await page.getByRole('button', { name: /See my result/ }).click()
  await page.getByText(new RegExp(`Solved in ${par} moves`)).waitFor()
  await page.getByText(/perfect/).first().waitFor()

  await page.getByRole('button', { name: 'Play the levels' }).click()
  await page.getByRole('button', { name: /Start: level 1/ }).click()
  await play(page)
  await page.getByText('★★★').first().waitFor()
  await page.getByRole('button', { name: /Next level/ }).click()
  await page.getByText(/Level 2 of/).waitFor()
}
