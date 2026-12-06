import { test, expect, type Page } from '@playwright/test';

/**
 * 两个独立的浏览器上下文通过联机码真实连接（公共 MQTT 信令 + WebRTC 直连），
 * 验证走子同步、悔棋、断线重连、认输和再来一局。
 * 需要外网，默认只在 CI 或设置了 ONLINE_E2E=1 时运行。
 */
test.skip(!process.env.CI && !process.env.ONLINE_E2E, '联机测试需要外网');

test.use({
  launchOptions: {
    // 同一台机器上的两个页面互连时，关闭 mDNS 地址隐藏，直接用本机地址
    args: [
      '--disable-features=WebRtcHideLocalIpsWithMdns',
      // 假麦克风 + 自动同意授权，用来测语音
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
    ],
  },
});

test.setTimeout(180_000);

const sq = (ucci: string) => {
  const file = ucci.charCodeAt(0) - 97;
  const rank = Number(ucci[1]);
  return rank * 9 + file;
};

async function move(page: Page, ucci: string) {
  await page.locator(`.board-hit[data-square="${sq(ucci.slice(0, 2))}"]`).click();
  await page.locator(`.board-hit[data-square="${sq(ucci.slice(2, 4))}"]`).click();
}

async function waitConnected(page: Page) {
  await expect(page.getByTestId('online-status')).toHaveAttribute('data-status', 'connected', { timeout: 90_000 });
}

test('two browsers play an online game with a room code', async ({ browser }) => {
  const hostContext = await browser.newContext();
  const guestContext = await browser.newContext();
  const host = await hostContext.newPage();
  const guest = await guestContext.newPage();
  for (const [name, page] of [['host', host], ['guest', guest]] as const) {
    page.on('console', (msg) => {
      if (msg.type() === 'error' || msg.type() === 'warning') console.log(`[${name}] ${msg.type()}: ${msg.text()}`);
    });
  }

  await host.goto('/online');
  await host.getByRole('button', { name: /红方/ }).click();
  await host.getByTestId('online-create').click();
  const code = (await host.getByTestId('online-code').textContent())?.trim() ?? '';
  expect(code).toMatch(/^\d{6}$/);

  // 访客用邀请链接直接进房
  await guest.goto(`/online?code=${code}`);
  await expect(guest.getByTestId('online-code')).toHaveText(code);

  await waitConnected(host);
  await waitConnected(guest);
  await expect(host.getByTestId('online-room')).toHaveAttribute('data-color', 'r');
  await expect(guest.getByTestId('online-room')).toHaveAttribute('data-color', 'b');
  await expect(host.getByTestId('online-turn')).toContainText('轮到你走');
  await expect(guest.getByTestId('online-turn')).toContainText('等待对方走棋');
  await host.screenshot({ path: 'test-results/online-host-connected.png' });

  // 红方走炮二平五，黑方马8进7
  await move(host, 'h2e2');
  await expect(guest.getByTestId('online-moves')).toContainText('炮二平五');
  await expect(guest.getByTestId('online-turn')).toContainText('轮到你走');
  await move(guest, 'h9g7');
  await expect(host.getByTestId('online-moves')).toContainText('马8进7');

  // 红方请求悔棋，黑方同意：撤回两步
  await host.getByTestId('online-undo').click();
  await guest.getByTestId('online-accept').click();
  await expect(host.getByTestId('online-moves')).toContainText('还没有落子');
  await expect(guest.getByTestId('online-moves')).toContainText('还没有落子');

  // 走一步后访客刷新页面，重连后棋局自动同步
  await move(host, 'b2e2');
  await expect(guest.getByTestId('online-moves')).toContainText('炮八平五');
  await guest.reload();
  await waitConnected(guest);
  await waitConnected(host);
  await expect(guest.getByTestId('online-moves')).toContainText('炮八平五');
  await move(guest, 'b9c7');
  await expect(host.getByTestId('online-moves')).toContainText('马2进3');
  await guest.screenshot({ path: 'test-results/online-guest-after-reconnect.png' });

  // 黑方认输
  await guest.getByTestId('online-resign').click();
  await guest.getByTestId('online-resign-confirm').click();
  await expect(host.getByTestId('online-turn')).toContainText('对方认输，你赢了');
  await expect(guest.getByTestId('online-turn')).toContainText('你认输了');

  // 再来一局，交换红黑
  await host.getByTestId('online-rematch').click();
  await guest.getByTestId('online-accept').click();
  await expect(host.getByTestId('online-room')).toHaveAttribute('data-color', 'b');
  await expect(guest.getByTestId('online-room')).toHaveAttribute('data-color', 'r');
  await expect(guest.getByTestId('online-turn')).toContainText('轮到你走');
  await move(guest, 'h2e2');
  await expect(host.getByTestId('online-moves')).toContainText('炮二平五');
  await host.screenshot({ path: 'test-results/online-host-round2.png' });

  await hostContext.close();
  await guestContext.close();
});

for (const via of ['mqtt', 'nostr'] as const) {
  test(`connects through ${via} signaling alone`, async ({ browser }) => {
    const hostContext = await browser.newContext();
    const guestContext = await browser.newContext();
    const host = await hostContext.newPage();
    const guest = await guestContext.newPage();
    await host.goto(`/online?via=${via}`);
    await host.getByTestId('online-create').click();
    const code = (await host.getByTestId('online-code').textContent())?.trim() ?? '';
    await guest.goto(`/online?code=${code}&via=${via}`);
    await waitConnected(host);
    await waitConnected(guest);
    const red = (await host.getByTestId('online-room').getAttribute('data-color')) === 'r' ? host : guest;
    const black = red === host ? guest : host;
    await move(red, 'h2e2');
    await expect(black.getByTestId('online-moves')).toContainText('炮二平五');
    await hostContext.close();
    await guestContext.close();
  });
}

test('online chess with a room code', async ({ browser }) => {
  const hostContext = await browser.newContext();
  const guestContext = await browser.newContext();
  const host = await hostContext.newPage();
  const guest = await guestContext.newPage();
  await host.goto('/online?game=chess');
  await host.getByRole('button', { name: /白方/ }).click();
  await host.getByTestId('online-create').click();
  const code = (await host.getByTestId('online-code').textContent())?.trim() ?? '';
  await guest.goto(`/online?code=${code}`);
  await waitConnected(host);
  await waitConnected(guest);
  await expect(guest.getByTestId('online-room')).toHaveAttribute('data-variant', 'chess');
  const chessMove = async (page: Page, from: string, to: string) => {
    await page.locator(`[data-testid="chess-board"] [data-square="${from}"]`).click();
    await page.locator(`[data-testid="chess-board"] [data-square="${to}"]`).click();
  };
  await chessMove(host, 'f2', 'f3');
  await expect(guest.getByTestId('online-moves')).toContainText('f3');
  await chessMove(guest, 'e7', 'e5');
  await expect(host.getByTestId('online-moves')).toContainText('e5');
  await chessMove(host, 'g2', 'g4');
  await chessMove(guest, 'd8', 'h4');
  await expect(host.getByTestId('online-turn')).toContainText('你输了 · 将死');
  await expect(guest.getByTestId('online-turn')).toContainText('你赢了 · 将死');
  await guest.screenshot({ path: 'test-results/online-chess-mate.png' });
  // 联机国际象棋结束后存进棋谱
  await guest.goto('/chess/history');
  await expect(guest.getByTestId('chess-records')).toContainText('你赢了');
  await hostContext.close();
  await guestContext.close();
});

test('voice chat: auto mic request, dismissed prompt and manual re-request', async ({ browser }) => {
  const hostContext = await browser.newContext();
  const guestContext = await browser.newContext();
  const host = await hostContext.newPage();
  const guest = await guestContext.newPage();
  // 访客第一次授权弹窗“被关掉”（NotAllowedError，权限仍是 prompt），之后正常
  await guest.addInitScript(() => {
    const original = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    let calls = 0;
    navigator.mediaDevices.getUserMedia = (constraints) => {
      calls += 1;
      if (calls === 1) return Promise.reject(new DOMException('dismissed', 'NotAllowedError'));
      return original(constraints);
    };
  });
  await host.goto('/online');
  await host.getByTestId('online-create').click();
  const code = (await host.getByTestId('online-code').textContent())?.trim() ?? '';
  await guest.goto(`/online?code=${code}`);
  await waitConnected(host);
  await waitConnected(guest);

  // 房主：连上后自动开麦
  await expect(host.getByTestId('voice-panel')).toHaveAttribute('data-mic', 'on');
  // 访客：第一次被关掉，显示重新授权按钮
  await expect(guest.getByTestId('voice-panel')).toHaveAttribute('data-mic', 'dismissed');
  await expect(guest.getByTestId('voice-enable')).toContainText('重新授权');
  await expect(guest.getByTestId('voice-peer')).toHaveAttribute('data-peer-mic', 'on');
  await guest.getByTestId('voice-enable').click();
  await expect(guest.getByTestId('voice-panel')).toHaveAttribute('data-mic', 'on');
  await expect(host.getByTestId('voice-peer')).toHaveAttribute('data-peer-mic', 'on');

  // 双方都收到了对方的音频流
  const hasAudio = (page: Page) =>
    page.getByTestId('voice-remote-audio').evaluate((el) => {
      const stream = (el as HTMLAudioElement).srcObject as MediaStream | null;
      return stream ? stream.getAudioTracks().length : 0;
    });
  await expect.poll(() => hasAudio(host), { timeout: 30_000 }).toBeGreaterThan(0);
  await expect.poll(() => hasAudio(guest), { timeout: 30_000 }).toBeGreaterThan(0);

  // 静音后对方看到状态变化
  await host.getByTestId('voice-mute').click();
  await expect(guest.getByTestId('voice-peer')).toHaveAttribute('data-peer-mic', 'off');
  await host.screenshot({ path: 'test-results/online-voice-host.png' });
  await guest.screenshot({ path: 'test-results/online-voice-guest.png' });
  await hostContext.close();
  await guestContext.close();
});

test('voice chat: a side without a microphone still hears the other side', async ({ browser }) => {
  const hostContext = await browser.newContext();
  const guestContext = await browser.newContext();
  const host = await hostContext.newPage();
  const guest = await guestContext.newPage();
  // 访客模拟 Mac mini：没有麦克风
  await guest.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('no mic', 'NotFoundError'));
  });
  await host.goto('/online');
  await host.getByTestId('online-create').click();
  const code = (await host.getByTestId('online-code').textContent())?.trim() ?? '';
  await guest.goto(`/online?code=${code}`);
  await waitConnected(host);
  await waitConnected(guest);
  await expect(host.getByTestId('voice-panel')).toHaveAttribute('data-mic', 'on');
  await expect(guest.getByTestId('voice-panel')).toHaveAttribute('data-mic', 'nodevice');
  await expect(guest.getByTestId('voice-panel')).toContainText('仍然能听到对方说话');
  await expect(guest.getByTestId('voice-enable')).toBeVisible();
  await expect
    .poll(
      () =>
        guest.getByTestId('voice-remote-audio').evaluate((el) => {
          const stream = (el as HTMLAudioElement).srcObject as MediaStream | null;
          return stream ? stream.getAudioTracks().length : 0;
        }),
      { timeout: 30_000 },
    )
    .toBeGreaterThan(0);
  await expect(host.getByTestId('voice-peer')).toContainText('对方能听到你说话');
  await guest.screenshot({ path: 'test-results/online-voice-nomic.png' });
  await hostContext.close();
  await guestContext.close();
});

test('voice chat: listen-only choice skips the mic prompt', async ({ browser }) => {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto('/online');
  await page.evaluate(() => localStorage.setItem('nanpo-online-listen-only', '1'));
  const guestContext = await browser.newContext();
  const guest = await guestContext.newPage();
  await page.getByTestId('online-create').click();
  const code = (await page.getByTestId('online-code').textContent())?.trim() ?? '';
  await guest.goto(`/online?code=${code}`);
  await waitConnected(page);
  await expect(page.getByTestId('voice-panel')).toHaveAttribute('data-mic', 'listen');
  await page.getByTestId('voice-enable').click();
  await expect(page.getByTestId('voice-panel')).toHaveAttribute('data-mic', 'on');
  await context.close();
  await guestContext.close();
});
