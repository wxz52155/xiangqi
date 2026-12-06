import { test, expect } from '@playwright/test';

const sq = (ucci: string) => (Number(ucci[1]) * 9) + (ucci.charCodeAt(0) - 97);

test('xiangqi two-player game plays move sounds and voices', async ({ page }) => {
  const requested: string[] = [];
  page.on('request', (req) => {
    const match = /sounds\/([\w_]+)\.mp3/.exec(req.url());
    if (match) requested.push(match[1]!);
  });
  await page.goto('/play?setup=1');
  await page.getByRole('button', { name: '双人对战' }).click();
  await page.getByRole('button', { name: '开始双人对局' }).click();
  // 炮二平五（当头炮）→ 马8进7 → 炮五进四吃中卒
  for (const ucci of ['h2e2', 'h9g7', 'e2e6']) {
    await page.locator(`.board-hit[data-square="${sq(ucci.slice(0, 2))}"]`).click();
    await page.locator(`.board-hit[data-square="${sq(ucci.slice(2, 4))}"]`).click();
  }
  await expect.poll(() => requested).toEqual(expect.arrayContaining(['piece_move', 'voice_center_cannon_m', 'voice_eat_pawn_m']));
});
