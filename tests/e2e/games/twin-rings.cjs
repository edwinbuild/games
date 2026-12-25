// Plays today's rings along the solver's way (shown in test mode only): a drag round a ring turns
// it one step, undo takes it back, the arrow keys beside each ring turn it, a refresh keeps the
// marbles, and the solver's way lands on the fewest steps. Then level 1 from the Levels tab.
const NAME = ['Turn the left ring clockwise', 'Turn the left ring anticlockwise', 'Turn the right ring clockwise', 'Turn the right ring anticlockwise']
async function dragRing(page, mv) {
  // Screen points round the ring, from the top-left of the ring through a little more than half a step.
  const pts = await page.locator('.tr-svg').evaluate((svg, mv) => {
    const [m, j] = svg.dataset.frame.split(',').map(Number)
    const step = (2 * Math.PI) / m, d = 2 * Math.cos((j * step) / 2)
    const cx = (mv < 2 ? -1 : 1) * (d / 2) * 100
    const ctm = svg.getScreenCTM()
    const a0 = mv < 2 ? Math.PI : 0 // the outer side of each ring
    const dir = mv % 2 === 0 ? 1 : -1
    return Array.from({ length: 7 }, (_, i) => {
      const a = a0 + dir * step * 0.75 * (i / 6)
      const p = new DOMPoint(cx + 100 * Math.cos(a), 100 * Math.sin(a)).matrixTransform(ctm)
      return [p.x, p.y]
    })
  }, mv)
  await page.mouse.move(pts[0][0], pts[0][1]); await page.mouse.down()
  for (const [x, y] of pts.slice(1)) await page.mouse.move(x, y)
  await page.mouse.up()
}
async function solveRings(page, { checks = false } = {}) {
  const svg = page.locator('.tr-svg')
  await svg.waitFor()
  const way = JSON.parse(await svg.getAttribute('data-solution'))
  if (!way.length) throw new Error('no solution shown')
  const state = () => svg.getAttribute('data-state')
  const refreshAt = Math.min(3, way.length - 1)
  for (let s = 0; s < way.length; s++) {
    if (checks && s === refreshAt) {
      const before = await state()
      await page.reload(); await svg.waitFor()
      if ((await state()) !== before) throw new Error('a refresh should keep the marbles')
    }
    const start = await state()
    if (checks && s === 0) {
      await svg.scrollIntoViewIfNeeded()
      await dragRing(page, way[0])
      await page.getByText(/^1 step · fewest/).waitFor()
      await page.getByRole('button', { name: /^Undo/ }).click()
      await page.getByText(/^0 steps · fewest/).waitFor()
      if ((await state()) !== start) throw new Error('undo should go back')
    }
    await page.getByRole('button', { name: NAME[way[s]], exact: true }).click()
    await page.waitForTimeout(60)
    if ((await state()) === start) throw new Error(`step ${s + 1} did nothing`)
  }
  return way.length
}

module.exports = async ({ page, B }) => {
  await page.context().addInitScript(() => localStorage.setItem('qg:test-solutions', 'true'))
  await page.goto(B + '/twin-rings/')
  const par = Number((await page.getByText(/Fewest possible: \d+/).textContent()).match(/Fewest possible: (\d+)/)[1])
  const n = await solveRings(page, { checks: true })
  if (n !== par) throw new Error(`solver way ${n} should equal the fewest ${par}`)
  await page.getByRole('button', { name: /See my result/ }).click()
  await page.getByText(new RegExp(`Solved in ${par} steps`)).waitFor()
  await page.getByText(/perfect/).first().waitFor()

  await page.getByRole('button', { name: 'Play the levels' }).click()
  await page.getByRole('button', { name: /Start: level 1/ }).click()
  await solveRings(page)
  await page.getByText('★★★').first().waitFor()
  await page.getByRole('button', { name: /Next level/ }).click()
  await page.getByText(/Level 2 of 27/).waitFor()
  await page.getByRole('button', { name: /← Levels/ }).click()
  await page.getByRole('button', { name: /Level 1, First turns, 3 of 3 stars/ }).waitFor()
}
