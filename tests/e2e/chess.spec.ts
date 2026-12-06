import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test, expect, type Page } from '@playwright/test';

async function move(page: Page, from: string, to: string) {
  await page.locator(`[data-testid="chess-board"] [data-square="${from}"]`).click();
  await page.locator(`[data-testid="chess-board"] [data-square="${to}"]`).click();
}

test('plays Stockfish, undoes, and resigns', async ({ page }) => {
  await page.goto('/chess');
  await page.getByTestId('chess-level-1').click();
  await page.getByTestId('chess-start').click();
  await expect(page.getByTestId('chess-status')).toContainText('轮到你走');

  await move(page, 'e2', 'e4');
  // Stockfish 回一步后又轮到我
  await expect(page.getByTestId('chess-moves').locator('li span').nth(2)).not.toBeEmpty({ timeout: 30_000 });
  await expect(page.getByTestId('chess-status')).toContainText('轮到你走', { timeout: 30_000 });
  await page.screenshot({ path: 'test-results/chess-ai.png' });

  await page.getByTestId('chess-undo').click();
  await expect(page.getByTestId('chess-moves')).toContainText('还没有走棋');

  await move(page, 'd2', 'd4');
  await expect(page.getByTestId('chess-status')).toContainText('轮到你走', { timeout: 30_000 });
  await page.getByRole('button', { name: '认输' }).first().click();
  await page.getByTestId('chess-resign-confirm').click();
  await expect(page.getByTestId('chess-result')).toContainText('你认输了');
});

test("two players on one screen: fool's mate, history and review", async ({ page }) => {
  await page.goto('/chess');
  await page.getByRole('button', { name: /双人同屏/ }).click();
  await page.getByTestId('chess-start').click();

  await move(page, 'f2', 'f3');
  await move(page, 'e7', 'e5');
  await move(page, 'g2', 'g4');
  await move(page, 'd8', 'h4');
  await expect(page.getByTestId('chess-result')).toContainText('黑方胜 · 将死');
  await expect(page.getByTestId('chess-moves')).toContainText('Qh4#');
  await page.screenshot({ path: 'test-results/chess-mate.png' });

  await page.getByRole('link', { name: '复盘这盘棋' }).click();
  await expect(page.getByTestId('chess-review')).toBeVisible();
  await expect(page.locator('.chess-review-ply')).toHaveText('4 / 4');
  await page.getByTestId('review-prev').click();
  await expect(page.locator('.chess-review-ply')).toHaveText('3 / 4');

  await page.goto('/chess/history');
  await expect(page.getByTestId('chess-records')).toContainText('黑方胜');
});

test('drag a piece and face-to-face mode', async ({ page }) => {
  await page.goto('/chess');
  await page.getByRole('button', { name: '面对面' }).click();
  await page.getByTestId('chess-start').click();
  await expect(page.getByTestId('chess-game')).toHaveAttribute('data-mode', 'face');
  const from = await page.locator('[data-testid="chess-board"] [data-square="g1"]').boundingBox();
  const to = await page.locator('[data-testid="chess-board"] [data-square="f3"]').boundingBox();
  if (!from || !to) throw new Error('board not visible');
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2 + 5, from.y + from.height / 2 - 5, { steps: 5 });
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 15 });
  await page.mouse.up();
  await expect(page.locator('[data-testid="chess-board"] [data-square="f3"] [data-piece]')).toHaveCount(1);
  await page.screenshot({ path: 'test-results/chess-face.png' });
});

test('every clip in the sound bank is served and decodes', async ({ page }) => {
  await page.goto('/chess');
  const source = readFileSync(join(dirname(test.info().config.configFile!), 'apps/web/src/lib/sfxBank.ts'), 'utf8');
  const bank = JSON.parse(source.slice(source.indexOf('{'), source.lastIndexOf('}') + 1)) as Record<
    string,
    Record<string, { clips: string[]; foley: string }>
  >;
  const names = [...new Set(Object.values(bank).flatMap((events) => Object.values(events).flatMap((e) => [...e.clips, e.foley])))];
  expect(names.length).toBeGreaterThan(100);
  const bad = await page.evaluate(async (list) => {
    const ctx = new AudioContext();
    const failed: string[] = [];
    for (const name of list) {
      const res = await fetch(`/sounds/${name.slice(0, 2)}/${name}.mp3`);
      if (!res.ok) { failed.push(`${name}: ${res.status}`); continue; }
      try { await ctx.decodeAudioData(await res.arrayBuffer()); } catch { failed.push(`${name}: decode`); }
    }
    return failed;
  }, names);
  expect(bad).toEqual([]);
});
