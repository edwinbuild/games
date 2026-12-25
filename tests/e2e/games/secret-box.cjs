// Plays today's box along the solver's way (shown in test mode only): the first panel is dragged
// along its groove, a refresh keeps the box as it was, undo slides it back, then each panel is
// picked and slid with the arrow keys under the box; the solver's way opens it in the fewest moves.
// Then level 1 from the Levels tab, to its stars.
async function play(page, { checks = false } = {}) {
  const stage = page.locator('.sb-stage')
  await stage.waitFor()
  const way = JSON.parse(await stage.getAttribute('data-solution'))
  if (!way.length) throw new Error('no solution shown')
  const panel = (p) => page.locator(`.sb-panel[data-panel="${p}"]`)
  async function drag([p, dir]) {
    await panel(p).focus() // turns the box to show the panel's face
    await page.waitForTimeout(650)
    const b = await panel(p).boundingBox()
    const dx = Number(await panel(p).getAttribute('data-dx')), dy = Number(await panel(p).getAttribute('data-dy'))
    const len = Math.hypot(dx, dy)
    const sx = b.x + b.width / 2, sy = b.y + b.height / 2
    await page.mouse.move(sx, sy); await page.mouse.down()
    await page.mouse.move(sx + (dir * dx / len) * 40, sy + (dir * dy / len) * 40, { steps: 8 }); await page.mouse.up()
    await page.waitForTimeout(150)
  }
  async function slide([p, dir]) {
    await panel(p).focus()
    if ((await panel(p).getAttribute('aria-pressed')) !== 'true') await page.keyboard.press('Enter')
    await page.locator(`.sb-panel[data-panel="${p}"][aria-pressed="true"]`).waitFor()
    const before = await stage.getAttribute('data-pos')
    await page.locator(`.sb-arrow[data-dir="${dir}"]`).click()
    // Wait for the slide to land before the next one (a quick next pick could reach the old arrows).
    await page.waitForFunction(([b]) => document.querySelector('.sb-stage')?.getAttribute('data-pos') !== b, [before])
  }
  for (let s = 0; s < way.length; s++) {
    if (s === 0 && checks) {
      const start = await stage.getAttribute('data-pos')
      await drag(way[0])
      await page.getByText(/^1 move · fewest/).waitFor()
      const moved = await stage.getAttribute('data-pos')
      await page.reload(); await stage.waitFor()
      if ((await stage.getAttribute('data-pos')) !== moved) throw new Error('a refresh should keep the box as it was')
      await page.getByRole('button', { name: /^Undo/ }).click()
      await page.getByText(/^0 moves · fewest/).waitFor()
      if ((await stage.getAttribute('data-pos')) !== start) throw new Error('undo should slide the panel back')
    }
    await slide(way[s])
  }
  await page.locator('.sb-stage.is-open').waitFor()
  return way.length
}

module.exports = async ({ page, B }) => {
  await page.context().addInitScript(() => localStorage.setItem('qg:test-solutions', 'true'))
  await page.goto(B + '/secret-box/')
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
  await page.getByText(/Level 2 of 27/).waitFor()
  await page.getByRole('button', { name: /← Levels/ }).click()
  await page.getByRole('button', { name: /Level 1, 3 of 3 stars/ }).waitFor()
}
