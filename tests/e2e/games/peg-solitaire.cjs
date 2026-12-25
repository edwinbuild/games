// Plays today's position along the solver's way (shown in test mode only): tap a peg then the hole
// it jumps into, drag a peg over its neighbour, undo takes a jump back, a refresh keeps the board,
// a run of jumps by one peg counts once, and the way lands on the fewest moves. Then level 1 from
// the Levels tab, to its stars.
async function play(page, { checks = false } = {}) {
  const svg = page.locator('.ps-svg')
  await svg.waitFor()
  const way = JSON.parse(await svg.getAttribute('data-solution'))
  if (!way.length) throw new Error('no solution shown')
  const pegs = async () => svg.getAttribute('data-pegs')
  const peg = (i) => page.locator(`.ps-peg[data-hole="${i}"]`)
  async function tapJump([a, c]) {
    if ((await peg(a).getAttribute('aria-pressed')) !== 'true') await peg(a).click()
    await page.locator(`.ps-target[data-hole="${c}"]`).click()
  }
  async function dragJump([a, c]) {
    await page.waitForTimeout(250) // pegs glide for 200 ms
    await svg.scrollIntoViewIfNeeded()
    const from = await peg(a).locator('.ps-ball').boundingBox()
    const to = await page.locator('.ps-hole').nth(c).boundingBox()
    const sx = from.x + from.width / 2, sy = from.y + from.height / 2, tx = to.x + to.width / 2, ty = to.y + to.height / 2
    await page.mouse.move(sx, sy); await page.mouse.down()
    await page.mouse.move((sx + tx) / 2, (sy + ty) / 2, { steps: 4 })
    await page.mouse.move(tx, ty, { steps: 4 }); await page.mouse.up()
  }
  for (let s = 0; s < way.length; s++) {
    const before = await pegs()
    if (checks && s === 3) {
      await page.reload(); await svg.waitFor()
      if ((await pegs()) !== before) throw new Error('a refresh should keep the pegs')
    }
    if (checks && s === 1) await dragJump(way[s])
    else await tapJump(way[s])
    await page.waitForFunction((b) => document.querySelector('.ps-svg')?.getAttribute('data-pegs') !== b, before)
    if (checks && s === 0) {
      await page.getByText(/^1 move · fewest/).waitFor()
      await page.getByRole('button', { name: /^Undo/ }).click()
      await page.getByText(/^0 moves · fewest/).waitFor()
      if ((await pegs()) !== before) throw new Error('undo should put the pegs back')
      await tapJump(way[0])
      await page.waitForFunction((b) => document.querySelector('.ps-svg')?.getAttribute('data-pegs') !== b, before)
    }
  }
  return way.length
}

module.exports = async ({ page, B }) => {
  await page.context().addInitScript(() => localStorage.setItem('qg:test-solutions', 'true'))
  await page.goto(B + '/peg-solitaire/')
  const par = Number((await page.getByText(/^Fewest possible: \d+/).textContent()).match(/\d+/)[0])
  await play(page, { checks: true })
  await page.getByText(new RegExp(`^${par} moves? · fewest ${par}`)).waitFor()
  await page.getByRole('button', { name: /See my result/ }).click()
  await page.getByText(new RegExp(`Solved in ${par} moves?`)).waitFor()
  await page.getByText(/perfect/).first().waitFor()

  await page.getByRole('button', { name: 'Play the levels' }).click()
  await page.getByRole('button', { name: /Start: level 1/ }).click()
  await play(page)
  await page.getByText('★★★').first().waitFor()
  await page.getByRole('button', { name: /Next level/ }).click()
  await page.getByText(/Level 2 of \d+/).waitFor()
  await page.getByRole('button', { name: /← Levels/ }).click()
  await page.getByRole('button', { name: /Level 1, First jump, 3 of 3 stars/ }).waitFor()
}
