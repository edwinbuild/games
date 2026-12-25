// Packs today's box along a packing the solver found (shown in test mode only): pick a piece in the
// tray, turn and flip it, tap the box where it goes; undo takes a piece back out, dragging a piece
// out of the box puts it back in the tray, and a refresh keeps the box. Then level 1 from the
// Levels tab, to its stars.
async function pack(page, { checks = false } = {}) {
  const board = page.locator('.pb-board')
  await board.waitFor()
  const way = JSON.parse(await board.getAttribute('data-solution'))
  if (!way.length) throw new Error('no solution shown')
  const placed = async () => board.getAttribute('data-placed')
  const total = way.length
  async function put([l, f, t, x, y]) {
    await page.locator(`.pb-slot[data-piece="${l}"]`).click()
    if (f) await page.getByRole('button', { name: /Flip/ }).click()
    for (let k = 0; k < t; k++) await page.getByRole('button', { name: /Turn/ }).click()
    await page.locator(`.pb-hole[data-x="${x}"][data-y="${y}"]`).click()
  }
  for (let s = 0; s < way.length; s++) {
    if (checks && s === 2) {
      const before = await placed()
      await page.reload(); await board.waitFor()
      if ((await placed()) !== before) throw new Error('a refresh should keep the box')
    }
    await put(way[s])
    await page.getByText(new RegExp(`^${s + 1} of ${total} pieces in`)).waitFor()
    if (checks && s === 0) {
      await page.getByRole('button', { name: /^Undo/ }).click()
      await page.getByText(new RegExp(`^0 of ${total} pieces in`)).waitFor()
      await put(way[0])
      await page.getByText(new RegExp(`^1 of ${total} pieces in`)).waitFor()
      // Drag it out of the box onto the tray: it goes back to the tray.
      const piece = page.locator('.pb-placed .pb-sq').first()
      const from = await piece.boundingBox()
      const to = await page.locator('.pb-tray').boundingBox()
      await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2); await page.mouse.down()
      await page.mouse.move(to.x + 20, to.y + to.height - 10, { steps: 6 }); await page.mouse.up()
      await page.getByText(new RegExp(`^0 of ${total} pieces in`)).waitFor()
      await page.keyboard.press('Escape')
      await put(way[0])
      await page.getByText(new RegExp(`^1 of ${total} pieces in`)).waitFor()
    }
  }
}

module.exports = async ({ page, B }) => {
  await page.context().addInitScript(() => localStorage.setItem('qg:test-solutions', 'true'))
  await page.goto(B + '/pentomino-box/')
  await page.getByText(/Your time counts/).first().waitFor()
  await pack(page, { checks: true })
  await page.getByRole('button', { name: /See my result/ }).click()
  await page.getByText(/Solved in \d+/).first().waitFor()

  await page.getByRole('button', { name: 'Play the levels' }).click()
  await page.getByRole('button', { name: /Start: level 1/ }).click()
  await pack(page)
  await page.getByText('★★★').first().waitFor()
  await page.getByRole('button', { name: /Next level/ }).click()
  await page.getByText(/Level 2 of 32/).waitFor()
  await page.getByRole('button', { name: /← Levels/ }).click()
  await page.getByRole('button', { name: /Level 1, First fit, 3 of 3 stars/ }).waitFor()
}
