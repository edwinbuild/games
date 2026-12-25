// Plays today's figure along its stored arrangement (shown in test mode only): pieces are turned by
// tapping and dragged from the tray onto the felt, undo puts one back, a refresh keeps them, and the
// figure counts as solved. Then level 1 from the Levels tab, to its stars.
const { solveFigure } = require('../dissect.cjs')

module.exports = async ({ page, B }) => {
  await page.context().addInitScript(() => localStorage.setItem('qg:test-solutions', 'true'))
  await page.goto(B + '/stomachion/')
  await page.getByText(/Your time counts/).waitFor()
  await solveFigure(page, { checks: true })
  await page.getByRole('button', { name: /See my result/ }).click()
  await page.getByText(/Solved in/).first().waitFor()

  await page.getByRole('button', { name: 'Play the levels' }).click()
  await page.getByRole('button', { name: /Start: level 1/ }).click()
  await solveFigure(page)
  await page.getByText('★★★').first().waitFor()
  await page.getByRole('button', { name: /Next level/ }).click()
  await page.getByText(/Level 2 of 27/).waitFor()
  await page.getByRole('button', { name: /← Levels/ }).click()
  await page.getByRole('button', { name: 'Level 1, Left half, 3 of 3 stars' }).waitFor()
}
