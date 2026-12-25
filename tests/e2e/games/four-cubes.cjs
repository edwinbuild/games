// Plays today's stack along the solver's way (shown in test mode only): a drag across a cube rolls
// it, undo takes the turn back, a tap picks a cube and the keys turn it, a refresh keeps the cubes,
// and the solver's way lands on the fewest turns. Then level 1 from the Levels tab, to its stars.
const LABEL = { left: 'Turn left', right: 'Turn right', fwd: 'Tip forward', back: 'Tip back', leanL: 'Lean left', leanR: 'Lean right' }
const DRAG = { left: [-60, 0], right: [60, 0], fwd: [0, 50], back: [0, -50] }
async function solveStack(page, { checks = false } = {}) {
  const stack = page.locator('.fc-stack')
  await stack.waitFor()
  const way = JSON.parse(await stack.getAttribute('data-solution'))
  if (!way.length) throw new Error('no solution shown')
  const state = () => stack.getAttribute('data-state')
  async function turn([cube, move], drag = false) {
    const hit = page.locator('.fc-hit').nth(cube)
    await hit.scrollIntoViewIfNeeded()
    if (drag && DRAG[move]) {
      const box = await hit.boundingBox()
      const x = box.x + box.width / 2, y = box.y + box.height / 2
      await page.mouse.move(x, y); await page.mouse.down()
      await page.mouse.move(x + DRAG[move][0] / 2, y + DRAG[move][1] / 2, { steps: 3 })
      await page.mouse.move(x + DRAG[move][0], y + DRAG[move][1], { steps: 3 }); await page.mouse.up()
    } else {
      await hit.click()
      await page.getByRole('button', { name: LABEL[move], exact: true }).click()
    }
    await page.waitForTimeout(120)
  }
  const refreshAt = Math.min(2, way.length - 1)
  for (let s = 0; s < way.length; s++) {
    if (checks && s === refreshAt) {
      const before = await state()
      await page.reload(); await stack.waitFor()
      if ((await state()) !== before) throw new Error('a refresh should keep the cubes')
    }
    const start = await state()
    await turn(way[s], checks && s === 0)
    if ((await state()) === start) throw new Error(`turn ${s + 1} did nothing`)
    if (checks && s === 0) {
      await page.getByText(/^1 turn · fewest/).waitFor()
      await page.getByRole('button', { name: /^Undo/ }).click()
      await page.getByText(/^0 turns · fewest/).waitFor()
      if ((await state()) !== start) throw new Error('undo should go back')
      await turn(way[0])
    }
  }
  return way.length
}

module.exports = async ({ page, B }) => {
  await page.context().addInitScript(() => localStorage.setItem('qg:test-solutions', 'true'))
  await page.goto(B + '/four-cubes/')
  const par = Number((await page.getByText(/Fewest possible: \d+/).textContent()).match(/Fewest possible: (\d+)/)[1])
  const n = await solveStack(page, { checks: true })
  if (n !== par) throw new Error(`solver way ${n} should equal the fewest ${par}`)
  await page.getByRole('button', { name: /See my result/ }).click()
  await page.getByText(new RegExp(`Solved in ${par} turns`)).waitFor()
  await page.getByText(/perfect/).first().waitFor()

  await page.getByRole('button', { name: 'Play the levels' }).click()
  await page.getByRole('button', { name: /Start: level 1/ }).click()
  await solveStack(page)
  await page.getByText('★★★').first().waitFor()
  await page.getByRole('button', { name: /Next level/ }).click()
  await page.getByText(/Level 2 of 28/).waitFor()
  await page.getByRole('button', { name: /← Levels/ }).click()
  await page.getByRole('button', { name: /Level 1, Two cubes, 3 of 3 stars/ }).waitFor()
}
