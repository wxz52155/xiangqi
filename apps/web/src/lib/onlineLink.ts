import * as mqtt from '@trystero-p2p/mqtt';
import * as nostr from '@trystero-p2p/nostr';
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
 * 公共 MQTT 服务器和 Nostr 中继（两条路同时走，哪条通用哪条）只负责“介绍”双方交换连接信息（信令），
 * 用联机码派生的密码加密，连上之后棋步数据直接点对点传输，不经过任何服务器。
 */

export type Role = 'host' | 'guest';
export type AskKind = 'undo' | 'draw' | 'rematch';

/** 每条消息带 id：两条信令通道可能都连上，同一条消息会收到两次，按 id 去重 */
export type LinkMessage =
  | { t: 'hello'; role: Role; v: 1; game?: OnlineGame }
  | { t: 'full' }
  | { t: 'state'; game: OnlineGame; cause: 'move' | 'undo' | 'draw' | 'resign' | 'rematch' | 'sync' }
  | { t: 'ask'; kind: AskKind }
  | { t: 'answer'; kind: AskKind; ok: boolean }
  | { t: 'emote'; text: string }
  /** 我的麦克风状态：on=正在说话通道打开，off=静音或没授权 */
  | { t: 'mic'; on: boolean }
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
  /** 收到对方的语音流 */
  onRemoteStream?: (stream: MediaStream) => void;
  onProblem: (problem: LinkProblem | null) => void;
}

const APP_ID = 'wxz52155/xiangqi-nanpo-online';

/** 国内外都比较容易访问到的公共 MQTT（WSS） */
const MQTT_URLS = [
  'wss://broker.emqx.io:8084/mqtt',
  'wss://broker.hivemq.com:8884/mqtt',
  'wss://test.mosquitto.org:8081/mqtt',
];

/** Nostr 中继走 443 端口，适合屏蔽了非常规端口的网络（公司、酒店等） */
const NOSTR_URLS = [
  'wss://relay.damus.io',
  'wss://nos.lol',
  'wss://relay.primal.net',
  'wss://nostr.mom',
];

/** STUN 只用来探测公网地址，帮助“打洞”；混用国内外几家提高成功率 */
const ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.miwifi.com:3478' },
  { urls: 'stun:stun.chat.bilibili.com:3478' },
  { urls: 'stun:stun.cloudflare.com:3478' },
  { urls: 'stun:stun.l.google.com:19302' },
];

type Envelope = { id: string; m: LinkMessage };

interface Channel {
  name: string;
  room: ReturnType<typeof mqtt.joinRoom>;
  send: (data: Envelope, target: string) => Promise<void>;
  opponent: string | null;
  failed: boolean;
}

const strategies = [
  { name: 'mqtt', joinRoom: mqtt.joinRoom, sockets: mqtt.getRelaySockets, urls: MQTT_URLS },
  { name: 'nostr', joinRoom: nostr.joinRoom, sockets: nostr.getRelaySockets, urls: NOSTR_URLS },
] as const;

export class OnlineLink {
  private channels: Channel[] = [];
  /** 本地麦克风流，只通过一条已连通的通道发给对方，避免两条信令通道各发一份 */
  private localStream: MediaStream | null = null;
  private mediaChannel: Channel | null = null;
  private seen = new Set<string>();
  private timers: number[] = [];
  private closed = false;
  status: LinkStatus = 'signaling';

  constructor(
    readonly code: string,
    readonly role: Role,
    private readonly handlers: LinkHandlers,
  ) {}

  start(): void {
    // 调试用：?via=mqtt 或 ?via=nostr 只走一条信令通道
    const only = new URLSearchParams(window.location.search).get('via');
    for (const strategy of strategies) {
      if (only && only !== strategy.name) continue;
      try {
        this.openChannel(strategy);
      } catch (error) {
        console.warn(`[online] ${strategy.name} 启动失败`, error);
      }
    }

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
          this.handlers.onProblem({ kind: 'relay', message: '连不上配对服务器，请检查网络，或稍后再试。' });
        } else if (this.role === 'guest') {
          this.handlers.onProblem({
            kind: 'slow',
            message: '还没找到对方。请确认联机码正确、房主的页面开着；如果对方已经在房间里，可能是网络打洞失败。',
          });
        }
      }, 25_000),
    );
  }

  private openChannel(strategy: (typeof strategies)[number]): void {
    const room = strategy.joinRoom(
      {
        appId: APP_ID,
        password: `nanpo-xq-${this.code}`,
        identity: 'none',
        relayConfig: { urls: [...strategy.urls], redundancy: strategy.urls.length, warnOnRelayFailure: false },
        rtcConfig: { iceServers: ICE_SERVERS },
      },
      `room-${this.code}`,
    );
    const action = room.makeAction<Envelope>('m');
    const channel: Channel = {
      name: strategy.name,
      room,
      send: (data, target) => action.send(data, { target }),
      opponent: null,
      failed: false,
    };
    this.channels.push(channel);

    action.onMessage((data, { peerId }) => {
      if (this.closed || !data || typeof data !== 'object' || peerId !== channel.opponent) return;
      if (typeof data.id !== 'string' || !data.m || typeof data.m !== 'object') return;
      if (this.seen.has(data.id)) return;
      this.seen.add(data.id);
      if (this.seen.size > 500) this.seen = new Set([...this.seen].slice(-200));
      this.handlers.onMessage(data.m);
    });

    room.onPeerJoin(({ peerId }) => {
      if (this.closed) return;
      if (channel.opponent && channel.opponent !== peerId) {
        void channel.send({ id: makeId(), m: { t: 'full' } }, peerId).catch(() => undefined);
        return;
      }
      const wasConnected = this.connected;
      channel.opponent = peerId;
      if (channel === this.mediaChannel || !this.mediaChannel) this.attachMedia();
      if (!wasConnected) {
        this.setStatus('connected');
        this.handlers.onProblem(null);
        this.handlers.onPeer(true);
      }
    });

    room.onPeerLeave(({ peerId }) => {
      if (this.closed || peerId !== channel.opponent) return;
      channel.opponent = null;
      if (channel === this.mediaChannel) {
        this.mediaChannel = null;
        this.attachMedia();
      }
      if (!this.channels.some((item) => item.opponent)) {
        this.setStatus('peer-left');
        this.handlers.onPeer(false);
      }
    });

    room.onPeerStream((stream, { peerId }) => {
      if (this.closed || peerId !== channel.opponent) return;
      this.handlers.onRemoteStream?.(stream);
    });

    room.onError((error) => {
      if (this.closed || this.connected) return;
      if (error.code === 'peer-connect-failed') {
        this.handlers.onProblem({
          kind: 'nat',
          message:
            '找到了对方，但直连没打通。常见原因是手机流量（4G/5G）或公司/校园网的 NAT 太严格。可以换成家里 Wi-Fi、或一方开热点给另一方再试。',
        });
      } else if (error.code === 'relay-failed') {
        channel.failed = true;
        if (this.channels.every((item) => item.failed)) {
          this.handlers.onProblem({ kind: 'relay', message: '连不上配对服务器，请检查网络后重试。' });
        }
      }
    });

    void room.ready.then(() => {
      if (!this.closed && this.status === 'signaling') this.setStatus('waiting');
    });
  }

  send(message: LinkMessage): void {
    const envelope: Envelope = { id: makeId(), m: message };
    for (const channel of this.channels) {
      if (!channel.opponent) continue;
      void channel.send(envelope, channel.opponent).catch(() => {
        /* 对方掉线时发送会失败，重连后会重新同步 */
      });
    }
  }

  /** 设置（或取消）要发给对方的麦克风流 */
  setLocalStream(stream: MediaStream | null): void {
    if (this.mediaChannel && this.localStream) {
      try {
        this.mediaChannel.room.removeStream(this.localStream, { target: this.mediaChannel.opponent });
      } catch {
        // ignore
      }
    }
    this.mediaChannel = null;
    this.localStream = stream;
    this.attachMedia();
  }

  private attachMedia(): void {
    if (this.closed || !this.localStream || this.mediaChannel) return;
    const channel = this.channels.find((item) => item.opponent);
    if (!channel?.opponent) return;
    this.mediaChannel = channel;
    void channel.room.addStream(this.localStream, { target: channel.opponent }).catch((error) => {
      console.warn('[online] 发送语音失败', error);
      if (this.mediaChannel === channel) this.mediaChannel = null;
    });
  }

  get connected(): boolean {
    return this.status === 'connected';
  }

  async leave(): Promise<void> {
    if (this.closed) return;
    const bye: Envelope = { id: makeId(), m: { t: 'bye' } };
    await Promise.all(
      this.channels.map((channel) =>
        channel.opponent ? channel.send(bye, channel.opponent).catch(() => undefined) : undefined,
      ),
    );
    this.closed = true;
    this.localStream = null;
    this.mediaChannel = null;
    this.timers.forEach((id) => {
      window.clearInterval(id);
      window.clearTimeout(id);
    });
    this.timers = [];
    await Promise.all(this.channels.map((channel) => channel.room.leave().catch(() => undefined)));
    this.channels = [];
  }

  private setStatus(status: LinkStatus): void {
    this.status = status;
    this.handlers.onStatus(status, countOpenRelays());
  }
}

function makeId(): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function countOpenRelays(): number {
  let total = 0;
  for (const strategy of strategies) {
    try {
      total += Object.values(strategy.sockets()).filter((socket) => socket?.readyState === 1).length;
    } catch {
      // ignore
    }
  }
  return total;
}
