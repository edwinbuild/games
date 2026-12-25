// Plays today's matchstick puzzle along the solver's steps (shown in test mode only): the first
// match is dragged (or taken away), a refresh keeps it there, undo puts it back, then each step is
// tapped (match, then place) and the solver's steps solve it. Then level 1 from the Levels tab, to its stars.
async function play(page, { checks = false, dragFirst = false } = {}) {
  const svg = page.locator('.ms-svg')
  await svg.waitFor()
  const way = JSON.parse(await svg.getAttribute('data-solution'))
  if (!way.length) throw new Error('no solution shown')
  const centre = async (loc) => { const b = await loc.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2] }
  async function drag([from, to]) {
    await svg.scrollIntoViewIfNeeded()
    const [sx, sy] = await centre(page.locator(`.ms-at[data-slot="${from}"]`))
    await page.mouse.move(sx, sy); await page.mouse.down()
    await page.mouse.move(sx + 12, sy + 12, { steps: 3 }) // lifts it: the empty places appear
    const [tx, ty] = await centre(page.locator(`.ms-slot[data-slot="${to}"]`))
    await page.mouse.move(tx, ty, { steps: 6 }); await page.mouse.up()
    await page.waitForTimeout(120)
  }
  async function tap([from, to]) {
    if (from >= 0) await page.locator(`.ms-at[data-slot="${from}"]`).click()
    if (to >= 0) await page.locator(`.ms-slot[data-slot="${to}"]`).click()
    await page.waitForTimeout(120)
  }
  for (let s = 0; s < way.length; s++) {
    if (s === 0 && checks) {
      const start = await svg.getAttribute('data-state')
      if (way[0][0] >= 0 && way[0][1] >= 0) await drag(way[0]); else await tap(way[0])
      await page.getByText(/^1 of \d+ match(es)? (moved|taken away)/).waitFor()
      // A refresh keeps the match where it went.
      const moved = await svg.getAttribute('data-state')
      await page.reload(); await svg.waitFor()
      if ((await svg.getAttribute('data-state')) !== moved) throw new Error('a refresh should keep the matches')
      await page.getByRole('button', { name: /^Undo/ }).click()
      await page.getByText(/^0 of \d+ match(es)? (moved|taken away)/).waitFor()
      if ((await svg.getAttribute('data-state')) !== start) throw new Error('undo should put the match back')
    }
    if (s === 0 && dragFirst && way[0][0] >= 0 && way[0][1] >= 0) await drag(way[0]); else await tap(way[s])
  }
  return way.length
}

module.exports = async ({ page, B }) => {
  await page.context().addInitScript(() => localStorage.setItem('qg:test-solutions', 'true'))
  await page.goto(B + '/matchsticks/')
  const goal = await page.locator('.ms-goal').textContent()
  const k = Number(goal.match(/(\d+) match/)[1])
  const n = await play(page, { checks: true })
  if (n !== k) throw new Error(`the solver used ${n} matches, the puzzle says ${k}`)
  await page.getByRole('button', { name: /See my result/ }).click()
  await page.getByText(/Solved in \d+/).first().waitFor()

  // Levels: start level 1 and solve it for three stars; level 2 opens.
  await page.getByRole('button', { name: 'Play the levels' }).click()
  await page.getByRole('button', { name: /Start: level 1/ }).click()
  await play(page, { dragFirst: true })
  await page.getByText('★★★').first().waitFor()
  await page.getByRole('button', { name: /Next level/ }).click()
  await page.getByText(/Level 2 of 32/).waitFor()
  await page.getByRole('button', { name: /← Levels/ }).click()
  await page.getByRole('button', { name: /Level 1, 3 of 3 stars/ }).waitFor()
}
