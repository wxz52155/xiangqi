import { test, expect, type Page } from '@playwright/test';

/**
 * Android App 用的隐藏网页组件（bridge.html）：
 * 不依赖 App，直接在浏览器里扮演 App，和网页版联机、发语音、调 Stockfish。
 */
const BRIDGE = 'http://127.0.0.1:4174/bridge.html';

test.use({
  launchOptions: {
    args: [
      '--disable-features=WebRtcHideLocalIpsWithMdns',
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
    ],
  },
});

type BridgeEvent = { type: string; [key: string]: unknown };

async function events(page: Page): Promise<BridgeEvent[]> {
  return page.evaluate(() => (window as unknown as { __nanpoEvents?: BridgeEvent[] }).__nanpoEvents ?? []);
}

async function waitEvent(page: Page, match: (event: BridgeEvent) => boolean, timeout = 60_000) {
  await expect.poll(async () => (await events(page)).some(match), { timeout }).toBe(true);
  return (await events(page)).filter(match).at(-1)!;
}

test('bridge runs Stockfish', async ({ page }) => {
  await page.goto(BRIDGE);
  await waitEvent(page, (e) => e.type === 'ready');
  await page.evaluate(() =>
    window.NanpoBridge.bestMove(7, 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1', 5, 6, 300),
  );
  const result = await waitEvent(page, (e) => e.type === 'bestmove' && e.id === 7, 30_000);
  expect(String(result.move)).toMatch(/^[a-h][1-8][a-h][1-8][qrbn]?$/);
});

test.describe('online interop', () => {
  test.skip(!process.env.CI && !process.env.ONLINE_E2E, '联机测试需要外网');
  test.setTimeout(180_000);

  test('app bridge joins a web room, plays chess and sends voice', async ({ browser }) => {
    const webContext = await browser.newContext();
    const appContext = await browser.newContext();
    const web = await webContext.newPage();
    const app = await appContext.newPage();

    await web.goto('/online?game=chess');
    await web.getByRole('button', { name: /白方/ }).click();
    await web.getByTestId('online-create').click();
    const code = (await web.getByTestId('online-code').textContent())?.trim() ?? '';

    await app.goto(BRIDGE);
    await waitEvent(app, (e) => e.type === 'ready');
    await app.evaluate((roomCode) => window.NanpoBridge.join(roomCode, 'guest'), code);
    await waitEvent(app, (e) => e.type === 'peer' && e.connected === true, 90_000);
    // App 收到连接后先打招呼（和网页版一样）
    await app.evaluate(() => window.NanpoBridge.send(JSON.stringify({ t: 'hello', role: 'guest', v: 1 })));
    const hello = await waitEvent(app, (e) => e.type === 'message' && (e.message as { t: string }).t === 'state' || (e.type === 'message' && (e.message as { t: string; game?: unknown }).t === 'hello' && Boolean((e.message as { game?: unknown }).game)));
    const game = (hello.message as { game: Record<string, unknown> }).game;
    expect(game.variant).toBe('chess');

    await web.locator('[data-testid="chess-board"] [data-square="e2"]').click();
    await web.locator('[data-testid="chess-board"] [data-square="e4"]').click();
    const moved = await waitEvent(app, (e) => e.type === 'message' && JSON.stringify(e.message).includes('"e2e4"'));
    const after = (moved.message as { game: { moves: string[]; notations: string[]; seq: number } }).game;

    // App 回一步 e7e5，网页应当显示
    const reply = { ...game, ...after, moves: [...after.moves, 'e7e5'], notations: [...after.notations, 'e5'], seq: after.seq + 1 };
    await app.evaluate((json) => window.NanpoBridge.send(json), JSON.stringify({ t: 'state', game: reply, cause: 'move' }));
    await expect(web.getByTestId('online-moves')).toContainText('e5');

    // 语音：App 开麦，网页收到声音；网页开着麦，App 也收到
    await app.evaluate(() => window.NanpoBridge.micOn());
    await waitEvent(app, (e) => e.type === 'mic' && e.state === 'on');
    await app.evaluate(() => window.NanpoBridge.send(JSON.stringify({ t: 'mic', on: true })));
    await expect(web.getByTestId('voice-peer')).toHaveAttribute('data-peer-mic', 'on');
    await expect
      .poll(() =>
        web.getByTestId('voice-remote-audio').evaluate((el) => {
          const stream = (el as HTMLAudioElement).srcObject as MediaStream | null;
          return stream ? stream.getAudioTracks().length : 0;
        }),
      { timeout: 30_000 })
      .toBeGreaterThan(0);
    await waitEvent(app, (e) => e.type === 'remote' && e.active === true, 30_000);

    await webContext.close();
    await appContext.close();
  });
});
