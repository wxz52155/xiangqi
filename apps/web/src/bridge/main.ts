/**
 * Android App 的隐藏网页组件。
 *
 * App（Kotlin）通过 evaluateJavascript 调用 window.NanpoBridge 上的方法，
 * 这里通过 window.NanpoAndroid.post(json) 把事件发回 App。
 * 联机直连、语音和 Stockfish 都直接复用网页版的代码，所以 App 和网页版可以互相联机。
 */
import { OnlineLink, type LinkMessage, type Role } from '../lib/onlineLink';
import { chessEngine } from '../lib/chess/engine';

export type BridgeEvent =
  | { type: 'ready' }
  | { type: 'status'; status: string; relays: number }
  | { type: 'peer'; connected: boolean }
  | { type: 'message'; message: LinkMessage }
  | { type: 'problem'; problem: { kind: string; message: string } | null }
  | { type: 'mic'; state: MicState }
  | { type: 'remote'; active: boolean }
  | { type: 'levels'; me: boolean; peer: boolean }
  | { type: 'bestmove'; id: number; move: string }
  | { type: 'engine-error'; id: number; message: string };

type MicState = 'off' | 'asking' | 'on' | 'muted' | 'denied' | 'nodevice' | 'unsupported' | 'error';

declare global {
  interface Window {
    NanpoAndroid?: { post: (json: string) => void };
    NanpoBridge: typeof bridge;
    /** 测试用：没有 App 时事件记在这里 */
    __nanpoEvents?: BridgeEvent[];
  }
}

function emit(event: BridgeEvent): void {
  const json = JSON.stringify(event);
  if (window.NanpoAndroid) {
    window.NanpoAndroid.post(json);
  } else {
    (window.__nanpoEvents ??= []).push(event);
    window.dispatchEvent(new CustomEvent('nanpo-bridge', { detail: event }));
  }
}

let link: OnlineLink | null = null;
let micStream: MediaStream | null = null;
let micState: MicState = 'off';
let remoteStream: MediaStream | null = null;
let levelTimer = 0;
const audio = document.getElementById('remote-audio') as HTMLAudioElement;

function setMic(state: MicState) {
  micState = state;
  emit({ type: 'mic', state });
}

function level(analyser: AnalyserNode | null, data: Uint8Array): boolean {
  if (!analyser) return false;
  analyser.getByteTimeDomainData(data as Uint8Array<ArrayBuffer>);
  let sum = 0;
  for (const value of data) sum += (value - 128) ** 2;
  return Math.sqrt(sum / data.length) > 6;
}

let ctx: AudioContext | null = null;
let meAnalyser: AnalyserNode | null = null;
let peerAnalyser: AnalyserNode | null = null;

function analyserFor(stream: MediaStream | null): AnalyserNode | null {
  if (!stream || stream.getAudioTracks().length === 0) return null;
  try {
    ctx ??= new AudioContext();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    ctx.createMediaStreamSource(stream).connect(analyser);
    return analyser;
  } catch {
    return null;
  }
}

function startLevels() {
  window.clearInterval(levelTimer);
  const data = new Uint8Array(512);
  let last = '';
  levelTimer = window.setInterval(() => {
    const me = micState === 'on' && level(meAnalyser, data);
    const peer = level(peerAnalyser, data);
    const key = `${me}${peer}`;
    if (key !== last) {
      last = key;
      emit({ type: 'levels', me, peer });
    }
  }, 200);
}

const bridge = {
  /** 进房间（建房 role=host，加入 role=guest） */
  join(code: string, role: Role) {
    void link?.leave();
    link = new OnlineLink(code, role, {
      onStatus: (status, relays) => emit({ type: 'status', status, relays }),
      onMessage: (message) => emit({ type: 'message', message }),
      onPeer: (connected) => emit({ type: 'peer', connected }),
      onProblem: (problem) => emit({ type: 'problem', problem }),
      onRemoteStream: (stream) => {
        remoteStream = stream;
        audio.srcObject = stream;
        void audio.play().catch(() => undefined);
        peerAnalyser = analyserFor(stream);
        emit({ type: 'remote', active: true });
      },
    });
    link.start();
    if (micStream) link.setLocalStream(micStream);
    startLevels();
  },

  /** 发一条联机消息（JSON 字符串，格式与网页版 LinkMessage 相同） */
  send(json: string) {
    try {
      link?.send(JSON.parse(json) as LinkMessage);
    } catch (error) {
      console.warn('[bridge] bad message', error);
    }
  },

  leave() {
    const current = link;
    link = null;
    void current?.leave();
    window.clearInterval(levelTimer);
    micStream?.getTracks().forEach((track) => track.stop());
    micStream = null;
    meAnalyser = null;
    peerAnalyser = null;
    remoteStream = null;
    audio.srcObject = null;
    setMic('off');
  },

  /** 打开麦克风（App 已经拿到系统录音权限后再调用） */
  async micOn() {
    if (micStream) {
      micStream.getAudioTracks().forEach((track) => (track.enabled = true));
      setMic('on');
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setMic('unsupported');
      return;
    }
    setMic('asking');
    try {
      micStream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      link?.setLocalStream(micStream);
      meAnalyser = analyserFor(micStream);
      setMic('on');
    } catch (error) {
      const name = error instanceof DOMException ? error.name : '';
      if (name === 'NotFoundError' || name === 'OverconstrainedError') setMic('nodevice');
      else if (name === 'NotAllowedError' || name === 'SecurityError') setMic('denied');
      else setMic('error');
    }
  },

  micMute() {
    micStream?.getAudioTracks().forEach((track) => (track.enabled = false));
    setMic(micStream ? 'muted' : 'off');
  },

  speaker(on: boolean) {
    audio.muted = !on;
    if (on && remoteStream) void audio.play().catch(() => undefined);
  },

  /** 国际象棋 AI：算一步，结果通过 bestmove 事件返回 */
  bestMove(id: number, fen: string, skill: number, depth: number, movetime: number) {
    chessEngine
      .bestMove(fen, { id: 0, name: '', hint: '', skill, depth, movetime })
      .then((move) => emit({ type: 'bestmove', id, move }))
      .catch((error: Error) => emit({ type: 'engine-error', id, message: error.message }));
  },

  stopEngine() {
    chessEngine.stop();
  },

  warmUp() {
    chessEngine.warmUp();
  },
};

window.NanpoBridge = bridge;
emit({ type: 'ready' });
