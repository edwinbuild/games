// Plays today's tray along the solver's way (shown in test mode only): a drag moves a block, undo
// takes it back, a tap on a block with one place to go moves it, a refresh keeps the tray, and the
// solver's way lands on the fewest moves. Then level 1 from the Levels tab, to its stars.
const SIZE = { B: [2, 2], V: [1, 2], H: [2, 1], S: [1, 1] }
async function solveTray(page, { tapSecond = false, refreshAt = -1 } = {}) {
  const board = page.locator('.hr-board')
  await board.waitFor()
  const way = JSON.parse(await board.getAttribute('data-solution'))
  if (!way.length) throw new Error('no solution shown')
  async function drag([i, x, y]) {
    await page.waitForTimeout(160) // blocks glide for 110 ms
    await board.scrollIntoViewIfNeeded()
    const kinds = (await board.getAttribute('data-key')).split(' ')
    const [w, h] = SIZE[kinds[i][0]]
    const box = await board.boundingBox()
    const cell = box.width / 4
    const piece = await page.locator('.hr-piece').nth(i).boundingBox()
    const sx = piece.x + piece.width / 2, sy = piece.y + piece.height / 2
    const tx = box.x + (x + w / 2) * cell, ty = box.y + (y + h / 2) * cell
    await page.mouse.move(sx, sy); await page.mouse.down()
    await page.mouse.move((sx + tx) / 2, (sy + ty) / 2, { steps: 4 })
    await page.mouse.move(tx, ty, { steps: 4 }); await page.mouse.up()
    await page.waitForTimeout(150)
  }
  for (let s = 0; s < way.length; s++) {
    if (s === refreshAt) {
      const before = await board.getAttribute('data-key')
      await page.reload(); await board.waitFor(); await board.scrollIntoViewIfNeeded()
      if ((await board.getAttribute('data-key')) !== before) throw new Error('a refresh should keep the tray')
    }
    if (s === 1 && tapSecond) {
      // Tap the block: with one place to go it goes; with several, tap the spot.
      const before = await board.getAttribute('data-key')
      await page.locator('.hr-piece').nth(way[s][0]).click()
      await page.waitForTimeout(150)
      if ((await board.getAttribute('data-key')) === before) {
        const kinds = before.split(' ')
        const [w, h] = SIZE[kinds[way[s][0]][0]]
        const box = await board.boundingBox(), cell = box.width / 4
        await page.mouse.click(box.x + (way[s][1] + w / 2) * cell, box.y + (way[s][2] + h / 2) * cell)
        await page.waitForTimeout(150)
      }
      continue
    }
    await drag(way[s])
    if (s === 0) {
      await page.getByText(/^1 move · fewest/).waitFor()
      await page.getByRole('button', { name: /^Undo/ }).click()
      await page.getByText(/^0 moves · fewest/).waitFor()
      await drag(way[0])
    }
  }
  return way.length
}

module.exports = async ({ page, B }) => {
  await page.context().addInitScript(() => localStorage.setItem('qg:test-solutions', 'true'))
  await page.goto(B + '/huarong-pass/')
  const par = Number((await page.getByText(/^Fewest possible: \d+/).textContent()).match(/\d+/)[0])
  const n = await solveTray(page, { tapSecond: true, refreshAt: 3 })
  if (n !== par) throw new Error(`solver way ${n} should equal the fewest ${par}`)
  await page.getByRole('button', { name: /See my result/ }).click()
  await page.getByText(new RegExp(`Solved in ${par} moves`)).waitFor()
  await page.getByText(/perfect/).first().waitFor()

  // Levels: start level 1 and solve it for three stars; level 2 opens.
  await page.getByRole('button', { name: 'Play the levels' }).click()
  await page.getByRole('button', { name: /Start: level 1/ }).click()
  await solveTray(page)
  await page.getByText('★★★').first().waitFor()
  await page.getByRole('button', { name: /Next level/ }).click()
  await page.getByText(/Level 2 of 40/).waitFor()
  await page.getByRole('button', { name: /← Levels/ }).click()
  await page.getByRole('button', { name: /Level 1, 3 of 3 stars/ }).waitFor()
}
