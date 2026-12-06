/**
 * 国际象棋 AI：Stockfish 19（stockfish.js lite 单线程版，GPL-3.0），
 * 在 Web Worker 里运行，不需要服务器，离线也能用。
 */

export interface ChessLevel {
  id: number;
  name: string;
  hint: string;
  skill: number;
  /** 搜索深度上限 */
  depth: number;
  movetime: number;
}

export const CHESS_LEVELS: ChessLevel[] = [
  { id: 1, name: '入门', hint: '刚学会走子，会犯明显错误', skill: 0, depth: 1, movetime: 120 },
  { id: 2, name: '业余', hint: '能看到简单的吃子和将杀', skill: 4, depth: 4, movetime: 250 },
  { id: 3, name: '进阶', hint: '俱乐部水平，要认真下', skill: 10, depth: 9, movetime: 600 },
  { id: 4, name: '大师', hint: 'Stockfish 全力，非常难赢', skill: 20, depth: 18, movetime: 1500 },
];

export function levelById(id: number): ChessLevel {
  return CHESS_LEVELS.find((level) => level.id === id) ?? CHESS_LEVELS[1]!;
}

type Pending = { resolve: (move: string) => void; reject: (error: Error) => void };

class StockfishEngine {
  private worker: Worker | null = null;
  private ready: Promise<void> | null = null;
  private pending: Pending | null = null;
  private onReady: (() => void) | null = null;
  private chain: Promise<unknown> = Promise.resolve();
  /** 被 stop 掉的搜索还会吐出一个 bestmove，要跳过 */
  private stale = 0;

  private start(): Promise<void> {
    if (this.ready) return this.ready;
    this.ready = new Promise<void>((resolve, reject) => {
      try {
        const url = `${import.meta.env.BASE_URL}engines/stockfish/stockfish-19-lite-single.js`;
        const worker = new Worker(url);
        this.worker = worker;
        this.onReady = resolve;
        worker.onmessage = (event: MessageEvent) => this.handle(String(event.data ?? ''));
        worker.onerror = (event) => {
          const error = new Error(event.message || 'Stockfish 加载失败');
          this.pending?.reject(error);
          this.pending = null;
          this.reset();
          reject(error);
        };
        worker.postMessage('uci');
        worker.postMessage('isready');
      } catch (error) {
        this.reset();
        reject(error instanceof Error ? error : new Error(String(error)));
      }
    });
    return this.ready;
  }

  private reset() {
    this.worker?.terminate();
    this.worker = null;
    this.ready = null;
  }

  private handle(line: string) {
    if (line === 'readyok') {
      this.onReady?.();
      this.onReady = null;
      return;
    }
    const match = /^bestmove\s+(\S+)/.exec(line);
    if (match && this.stale > 0) {
      this.stale -= 1;
      return;
    }
    if (match && this.pending) {
      const pending = this.pending;
      this.pending = null;
      if (match[1] === '(none)') pending.reject(new Error('没有可走的棋'));
      else pending.resolve(match[1]!);
    }
  }

  /** 预热：进入页面时就加载 wasm，第一步不用等 */
  warmUp(): void {
    void this.start().catch(() => undefined);
  }

  bestMove(fen: string, level: ChessLevel): Promise<string> {
    const run = async () => {
      await this.start();
      const worker = this.worker;
      if (!worker) throw new Error('Stockfish 未就绪');
      return new Promise<string>((resolve, reject) => {
        this.pending = { resolve, reject };
        worker.postMessage('ucinewgame');
        worker.postMessage(`setoption name Skill Level value ${level.skill}`);
        worker.postMessage(`position fen ${fen}`);
        worker.postMessage(`go depth ${level.depth} movetime ${level.movetime}`);
      });
    };
    const result = this.chain.then(run, run);
    this.chain = result.catch(() => undefined);
    return result;
  }

  /** 中断当前思考（悔棋、新局时用），未完成的请求直接丢弃 */
  stop(): void {
    if (!this.pending || !this.worker) return;
    this.pending.reject(new Error('aborted'));
    this.pending = null;
    this.stale += 1;
    this.worker.postMessage('stop');
  }
}

export const chessEngine = new StockfishEngine();
