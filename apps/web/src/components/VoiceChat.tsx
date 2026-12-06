import { useCallback, useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Volume2, VolumeX } from 'lucide-react';

/**
 * 联机房间语音：麦克风走 WebRTC 直接发给对方（和棋步一样不经过服务器）。
 * - 连上对方后自动请求一次麦克风授权；
 * - 授权弹窗被关掉、被拒绝时，可以随时点按钮重新授权；
 * - 浏览器已永久拒绝时，告诉用户去地址栏里打开权限。
 */

export type MicState =
  | 'idle'
  | 'asking'
  | 'on'
  | 'muted'
  /** 主动选择只听不说（或者没有麦克风） */
  | 'listen'
  | 'denied'
  | 'dismissed'
  | 'nodevice'
  | 'unsupported'
  | 'error';

interface VoiceChatOptions {
  connected: boolean;
  /** 把本地流交给联机连接（null 表示停止发送） */
  publish: (stream: MediaStream | null) => void;
  /** 通知对方我的麦克风开关 */
  announce: (on: boolean) => void;
}

const AUTO_ASKED_KEY = 'nanpo-online-mic-asked';
const LISTEN_ONLY_KEY = 'nanpo-online-listen-only';

async function permissionState(): Promise<PermissionState | 'unknown'> {
  try {
    const status = await navigator.permissions.query({ name: 'microphone' as PermissionName });
    return status.state;
  } catch {
    return 'unknown';
  }
}

export function useVoiceChat({ connected, publish, announce }: VoiceChatOptions) {
  const [mic, setMic] = useState<MicState>('idle');
  const [remote, setRemote] = useState<MediaStream | null>(null);
  const [peerMicOn, setPeerMicOn] = useState(false);
  const [speakerOn, setSpeakerOn] = useState(true);
  const [needsTap, setNeedsTap] = useState(false);
  const streamRef = useRef<MediaStream | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const micRef = useRef<MicState>('idle');
  micRef.current = mic;
  const publishRef = useRef(publish);
  publishRef.current = publish;
  const announceRef = useRef(announce);
  announceRef.current = announce;

  const enable = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setMic('unsupported');
      return;
    }
    // 已经有流：直接取消静音
    if (streamRef.current) {
      streamRef.current.getAudioTracks().forEach((track) => (track.enabled = true));
      setMic('on');
      announceRef.current(true);
      return;
    }
    setMic('asking');
    const before = await permissionState();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      streamRef.current = stream;
      publishRef.current(stream);
      try {
        localStorage.removeItem(LISTEN_ONLY_KEY);
      } catch {
        // ignore
      }
      setMic('on');
      announceRef.current(true);
    } catch (error) {
      const name = error instanceof DOMException ? error.name : '';
      if (name === 'NotFoundError' || name === 'OverconstrainedError') setMic('nodevice');
      else if (name === 'NotAllowedError' || name === 'SecurityError') {
        // 关掉弹窗（没选）时权限仍是 prompt；真的点了拒绝才会变成 denied
        const after = await permissionState();
        setMic(after === 'denied' || (before === 'denied') ? 'denied' : 'dismissed');
      } else setMic('error');
    }
  }, []);

  /** 只听不说：不再弹授权，照样能听到对方 */
  const listenOnly = useCallback(() => {
    streamRef.current?.getAudioTracks().forEach((track) => (track.enabled = false));
    setMic('listen');
    announceRef.current(false);
    try {
      localStorage.setItem(LISTEN_ONLY_KEY, '1');
    } catch {
      // ignore
    }
  }, []);

  const mute = useCallback(() => {
    streamRef.current?.getAudioTracks().forEach((track) => (track.enabled = false));
    setMic('muted');
    announceRef.current(false);
  }, []);

  // 连上对方后自动请求一次（每个浏览器标签页只自动问一次，之后靠按钮）
  useEffect(() => {
    if (!connected || micRef.current !== 'idle') return;
    let asked = false;
    try {
      if (localStorage.getItem(LISTEN_ONLY_KEY) === '1') {
        setMic('listen');
        return;
      }
      asked = sessionStorage.getItem(AUTO_ASKED_KEY) === '1';
      sessionStorage.setItem(AUTO_ASKED_KEY, '1');
    } catch {
      // ignore
    }
    void permissionState().then((state) => {
      if (state === 'denied') setMic('denied');
      else if (state === 'granted' || !asked) void enable();
    });
  }, [connected, enable]);

  // 对方重新连上时告诉他我的麦克风状态
  useEffect(() => {
    if (connected) announceRef.current(micRef.current === 'on');
    else setPeerMicOn(false);
  }, [connected]);

  // 播放对方声音；浏览器拦截自动播放时显示“点一下收听”
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.srcObject = remote;
    audio.muted = !speakerOn;
    if (!remote) return;
    void audio.play().then(
      () => setNeedsTap(false),
      () => setNeedsTap(true),
    );
  }, [remote, speakerOn]);

  // 离开房间时关掉麦克风
  useEffect(
    () => () => {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    },
    [],
  );

  const resumePlayback = useCallback(() => {
    void audioRef.current?.play().then(() => setNeedsTap(false), () => undefined);
  }, []);

  return {
    mic,
    enable,
    mute,
    listenOnly,
    remote,
    setRemote,
    peerMicOn,
    setPeerMicOn,
    speakerOn,
    setSpeakerOn,
    needsTap,
    resumePlayback,
    audioRef,
    localStream: streamRef.current,
  };
}

/** 简单的音量检测：用于显示“正在说话” */
function useSpeaking(stream: MediaStream | null, enabled: boolean): boolean {
  const [speaking, setSpeaking] = useState(false);
  useEffect(() => {
    if (!stream || !enabled || stream.getAudioTracks().length === 0) {
      setSpeaking(false);
      return;
    }
    let ctx: AudioContext | null = null;
    let timer = 0;
    try {
      ctx = new AudioContext();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      source.connect(analyser);
      const data = new Uint8Array(analyser.fftSize);
      timer = window.setInterval(() => {
        analyser.getByteTimeDomainData(data);
        let sum = 0;
        for (const value of data) sum += (value - 128) ** 2;
        setSpeaking(Math.sqrt(sum / data.length) > 6);
      }, 160);
    } catch {
      // ignore
    }
    return () => {
      window.clearInterval(timer);
      void ctx?.close().catch(() => undefined);
    };
  }, [stream, enabled]);
  return speaking;
}

export function VoicePanel({ voice, connected }: { voice: ReturnType<typeof useVoiceChat>; connected: boolean }) {
  const { mic } = voice;
  const meSpeaking = useSpeaking(voice.localStream, mic === 'on');
  const peerSpeaking = useSpeaking(voice.remote, voice.peerMicOn);

  const micButton = (() => {
    if (mic === 'on')
      return (
        <button type="button" className={`voice-mic is-on${meSpeaking ? ' is-speaking' : ''}`} onClick={voice.mute} data-testid="voice-mute">
          <Mic size={18} aria-hidden="true" />
          麦克风开着
          <small>点一下静音</small>
        </button>
      );
    if (mic === 'muted')
      return (
        <button type="button" className="voice-mic" onClick={() => void voice.enable()} data-testid="voice-unmute">
          <MicOff size={18} aria-hidden="true" />
          已静音
          <small>点一下开麦</small>
        </button>
      );
    if (mic === 'asking')
      return (
        <button type="button" className="voice-mic" disabled>
          <Mic size={18} aria-hidden="true" />
          等待授权…
          <small>请在浏览器弹窗里点「允许」</small>
        </button>
      );
    return (
      <button
        type="button"
        className="voice-mic is-primary"
        onClick={() => void voice.enable()}
        disabled={mic === 'unsupported' || !connected}
        data-testid="voice-enable"
      >
        <Mic size={18} aria-hidden="true" />
        {mic === 'idle' || mic === 'listen' || mic === 'nodevice' ? '开启麦克风' : '重新授权麦克风'}
        <small>{!connected ? '连上对方后可用' : mic === 'listen' ? '现在只听对方说话' : '和对方语音聊天'}</small>
      </button>
    );
  })();

  const hint: Record<MicState, string | null> = {
    idle: null,
    asking: null,
    on: null,
    muted: null,
    listen: null,
    dismissed: '刚才的授权弹窗被关掉了。点上面的按钮再请求一次。',
    denied: '浏览器已拒绝麦克风。点地址栏左边的锁形/设置图标，把「麦克风」改成允许，再点上面的按钮。',
    nodevice: '这台设备没有检测到麦克风（比如 Mac mini、台式机）。你仍然能听到对方说话；插上耳机或麦克风后点上面的按钮就能开麦。',
    unsupported: '这个浏览器不支持网页语音（需要 https 和较新的浏览器）。',
    error: '麦克风打开失败，可能被别的应用占用了。关掉其它通话软件后再试。',
  };

  return (
    <section className="voice-panel" aria-label="语音聊天" data-testid="voice-panel" data-mic={mic}>
      <div className="voice-row">
        {micButton}
        <button
          type="button"
          className={`voice-speaker${voice.speakerOn ? '' : ' is-off'}`}
          onClick={() => voice.setSpeakerOn(!voice.speakerOn)}
          aria-label={voice.speakerOn ? '关闭对方声音' : '打开对方声音'}
          title={voice.speakerOn ? '关闭对方声音' : '打开对方声音'}
        >
          {voice.speakerOn ? <Volume2 size={18} /> : <VolumeX size={18} />}
        </button>
      </div>
      {mic !== 'on' && mic !== 'muted' && mic !== 'listen' && mic !== 'asking' && mic !== 'nodevice' && (
        <button type="button" className="voice-listen" onClick={voice.listenOnly} data-testid="voice-listen">
          不开麦，只听对方说话
        </button>
      )}
      <p className={`voice-peer${peerSpeaking ? ' is-speaking' : ''}`} data-testid="voice-peer" data-peer-mic={voice.peerMicOn ? 'on' : 'off'}>
        <span className="voice-dot" aria-hidden="true" />
        {!connected
          ? '对方未连接'
          : voice.peerMicOn
            ? peerSpeaking
              ? '对方正在说话'
              : '对方麦克风开着'
            : '对方没开麦克风（对方能听到你说话）'}
      </p>
      {hint[mic] && <p className="voice-hint">{hint[mic]}</p>}
      {voice.needsTap && voice.remote && (
        <button type="button" className="btn btn-ghost btn-small" onClick={voice.resumePlayback}>
          点一下收听对方声音
        </button>
      )}
      <audio ref={voice.audioRef} autoPlay playsInline data-testid="voice-remote-audio" />
    </section>
  );
}
