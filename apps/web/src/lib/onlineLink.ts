import { getRelaySockets, joinRoom } from '@trystero-p2p/mqtt';
import type { OnlineGame } from './onlineGame';

// 老一点的 Safari/安卓浏览器没有 Promise.withResolvers，信令库要用到
if (typeof (Promise as unknown as { withResolvers?: unknown }).withResolvers !== 'function') {
  Object.defineProperty(Promise, 'withResolvers', {
    configurable: true,
    writable: true,
    value: function withResolvers<T>() {
      let resolve!: (value: T | PromiseLike<T>) => void;
      let reject!: (reason?: unknown) => void;
      const promise = new Promise<T>((res, rej) => {
        resolve = res;
        reject = rej;
      });
      return { promise, resolve, reject };
    },
  });
}

/**
 * 浏览器之间直连（WebRTC DataChannel）。
 * 公共 MQTT 服务器只负责“介绍”双方交换连接信息（信令），
 * 用联机码派生的密码加密，连上之后棋步数据直接点对点传输，不经过任何服务器。
 */

export type Role = 'host' | 'guest';
export type AskKind = 'undo' | 'draw' | 'rematch';

export type LinkMessage =
  | { t: 'hello'; role: Role; v: 1; game?: OnlineGame }
  | { t: 'full' }
  | { t: 'state'; game: OnlineGame; cause: 'move' | 'undo' | 'draw' | 'resign' | 'rematch' | 'sync' }
  | { t: 'ask'; kind: AskKind }
  | { t: 'answer'; kind: AskKind; ok: boolean }
  | { t: 'emote'; text: string }
  | { t: 'bye' };

export type LinkStatus =
  /** 正在连接信令服务器 */
  | 'signaling'
  /** 信令已就绪，等待对方 */
  | 'waiting'
  /** 已与对方直连 */
  | 'connected'
  /** 对方掉线，等待重连 */
  | 'peer-left';

export type LinkProblem =
  | { kind: 'relay'; message: string }
  | { kind: 'nat'; message: string }
  | { kind: 'full'; message: string }
  | { kind: 'slow'; message: string };

export interface LinkHandlers {
  onStatus: (status: LinkStatus, relays: number) => void;
  onMessage: (message: LinkMessage) => void;
  onPeer: (connected: boolean) => void;
  onProblem: (problem: LinkProblem | null) => void;
}

const APP_ID = 'wxz52155/xiangqi-nanpo-online';

/** 国内外都比较容易访问到的公共 MQTT（走 WSS） */
const RELAY_URLS = [
  'wss://broker.emqx.io:8084/mqtt',
  'wss://broker.hivemq.com:8884/mqtt',
  'wss://test.mosquitto.org:8081/mqtt',
];

/** STUN 只用来探测公网地址，帮助“打洞”；混用国内外几家提高成功率 */
const ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.miwifi.com:3478' },
  { urls: 'stun:stun.chat.bilibili.com:3478' },
  { urls: 'stun:stun.cloudflare.com:3478' },
  { urls: 'stun:stun.l.google.com:19302' },
];

export class OnlineLink {
  private room: ReturnType<typeof joinRoom> | null = null;
  private sendRaw: ((data: LinkMessage, target?: string) => Promise<void>) | null = null;
  private opponent: string | null = null;
  private timers: number[] = [];
  private closed = false;
  status: LinkStatus = 'signaling';

  constructor(
    readonly code: string,
    readonly role: Role,
    private readonly handlers: LinkHandlers,
  ) {}

  start(): void {
    const room = joinRoom(
      {
        appId: APP_ID,
        password: `nanpo-xq-${this.code}`,
        identity: 'none',
        relayConfig: { urls: RELAY_URLS, redundancy: RELAY_URLS.length, warnOnRelayFailure: false },
        rtcConfig: { iceServers: ICE_SERVERS },
      },
      `room-${this.code}`,
    );
    this.room = room;
    const action = room.makeAction<LinkMessage>('m');
    this.sendRaw = (data, target) => action.send(data, target ? { target } : undefined);

    action.onMessage((data, { peerId }) => {
      if (this.closed || !data || typeof data !== 'object') return;
      if (this.opponent && peerId !== this.opponent) return;
      this.handlers.onMessage(data);
    });

    room.onPeerJoin(({ peerId }) => {
      if (this.closed) return;
      if (this.opponent && this.opponent !== peerId && this.status === 'connected') {
        void this.sendRaw?.({ t: 'full' }, peerId);
        return;
      }
      this.opponent = peerId;
      this.setStatus('connected');
      this.handlers.onProblem(null);
      this.handlers.onPeer(true);
    });

    room.onPeerLeave(({ peerId }) => {
      if (this.closed || peerId !== this.opponent) return;
      this.opponent = null;
      this.setStatus('peer-left');
      this.handlers.onPeer(false);
    });

    room.onError((error) => {
      if (this.closed) return;
      if (error.code === 'peer-connect-failed') {
        this.handlers.onProblem({
          kind: 'nat',
          message:
            '找到了对方，但直连没打通。常见原因是手机流量（4G/5G）或公司/校园网的 NAT 太严格。可以换成家里 Wi-Fi、或一方开热点给另一方再试。',
        });
      } else if (error.code === 'relay-failed') {
        this.handlers.onProblem({
          kind: 'relay',
          message: '连不上配对服务器（公共 MQTT），请检查网络后重试。',
        });
      }
    });

    void room.ready.then(() => {
      if (!this.closed && this.status === 'signaling') this.setStatus('waiting');
    });

    // 定时刷新信令连接数，界面上可以看到“配对通道 2/3”
    this.timers.push(
      window.setInterval(() => {
        if (this.closed) return;
        const relays = countOpenRelays();
        if (this.status === 'signaling' && relays > 0) this.setStatus('waiting');
        else this.handlers.onStatus(this.status, relays);
      }, 1500),
    );

    this.timers.push(
      window.setTimeout(() => {
        if (this.closed || this.status === 'connected') return;
        if (countOpenRelays() === 0) {
          this.handlers.onProblem({ kind: 'relay', message: '连不上配对服务器（公共 MQTT），请检查网络，或稍后再试。' });
        } else if (this.role === 'guest') {
          this.handlers.onProblem({
            kind: 'slow',
            message: '还没找到对方。请确认联机码正确、房主的页面开着；如果对方已经在房间里，可能是网络打洞失败。',
          });
        }
      }, 25_000),
    );
  }

  send(message: LinkMessage): void {
    if (!this.sendRaw || !this.opponent) return;
    void this.sendRaw(message, this.opponent).catch(() => {
      /* 对方掉线时发送会失败，重连后会重新同步 */
    });
  }

  get connected(): boolean {
    return this.status === 'connected';
  }

  async leave(): Promise<void> {
    if (this.closed) return;
    if (this.opponent) {
      try {
        await this.sendRaw?.({ t: 'bye' }, this.opponent);
      } catch {
        // ignore
      }
    }
    this.closed = true;
    this.timers.forEach((id) => {
      window.clearInterval(id);
      window.clearTimeout(id);
    });
    this.timers = [];
    await this.room?.leave().catch(() => undefined);
    this.room = null;
  }

  private setStatus(status: LinkStatus): void {
    this.status = status;
    this.handlers.onStatus(status, countOpenRelays());
  }
}

function countOpenRelays(): number {
  try {
    return Object.values(getRelaySockets()).filter((socket) => socket?.readyState === 1).length;
  } catch {
    return 0;
  }
}
