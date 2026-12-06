package com.qilian.tv.game

import android.content.Context
import android.media.AudioAttributes
import android.media.SoundPool
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import com.qilian.tv.data.Store
import com.qilian.tv.xiangqi.Move
import com.qilian.tv.xiangqi.Outcome
import com.qilian.tv.xiangqi.Position
import com.qilian.tv.xiangqi.WinReason
import com.qilian.tv.xiangqi.Xq
import kotlin.random.Random

/**
 * 音效：「棋类搞笑音效合集」（喜剧拟音 + 中文喊话），和网页版同一套。
 * - 每个事件有主音效和 1~2 条备选，随机挑，同一事件不连续重复；
 * - 设置里关掉「语音」时改播同事件的纯拟音（foley）；
 * - 一次只播一条喊话，新的盖过旧的。
 * 事件表见 [SfxBank]（tools/sfx/build_bank.py 生成）。
 */
class Sounds(private val context: Context, private val store: Store) {
    enum class Game { XIANGQI, CHESS }

    private val pool: SoundPool = SoundPool.Builder()
        .setMaxStreams(4)
        .setAudioAttributes(
            AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_GAME)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .build(),
        )
        .build()
    private val handler = Handler(Looper.getMainLooper())

    /** res id → SoundPool sample id */
    private val samples = HashMap<Int, Int>()
    private val loaded = HashSet<Int>()
    /** 还没解码完就要播的：sample id → (请求时间, 音量) */
    private val pending = HashMap<Int, Pair<Long, Float>>()
    private val lastPicked = HashMap<String, Int>()
    private var currentStream = 0
    private var lastVoiceAt = 0L

    init {
        pool.setOnLoadCompleteListener { _, sampleId, status ->
            if (status != 0) return@setOnLoadCompleteListener
            loaded.add(sampleId)
            val waiting = pending.remove(sampleId) ?: return@setOnLoadCompleteListener
            // 解码太慢就算了，别在不相干的时候突然喊一声
            if (SystemClock.uptimeMillis() - waiting.first < 1500) start(sampleId, waiting.second)
        }
        preload(Game.XIANGQI)
    }

    private fun bank(game: Game) = if (game == Game.CHESS) SfxBank.chess else SfxBank.xiangqi

    private fun sample(res: Int): Int = samples.getOrPut(res) { pool.load(context, res, 1) }

    /** 进入对局前把这个棋种的音效都解码好，第一步就不会没声 */
    fun preload(game: Game) {
        val voice = store.settings.voice
        for (event in bank(game).values) {
            if (voice) event.clips.forEach { sample(it) }
            sample(event.foley)
        }
    }

    private fun start(sampleId: Int, volume: Float) {
        if (currentStream != 0) pool.stop(currentStream)
        currentStream = pool.play(sampleId, volume, volume, 1, 0, 1f)
    }

    private fun playRes(res: Int, volume: Float = 1f) {
        val id = sample(res)
        if (id in loaded) start(id, volume) else pending[id] = SystemClock.uptimeMillis() to volume
    }

    private fun pick(game: Game, name: String): Int? {
        val event = bank(game)[name] ?: return null
        if (!store.settings.voice) return event.foley
        val clips = event.clips
        if (clips.size == 1) return clips[0]
        val key = "${game.name}:$name"
        val pool = clips.filter { it != lastPicked[key] }
        // 主音效概率高一点，备选随机；同一事件不连续播同一条
        val choice = if (clips[0] in pool && Random.nextFloat() < 0.45f) clips[0] else pool.random()
        lastPicked[key] = choice
        return choice
    }

    /** 播一个音效事件（事件名见 [SfxBank]） */
    fun play(game: Game, name: String, delayMs: Long = 0) {
        if (!store.settings.sound) return
        val res = pick(game, name) ?: return
        lastVoiceAt = SystemClock.uptimeMillis() + delayMs
        if (delayMs <= 0) playRes(res) else handler.postDelayed({ playRes(res) }, delayMs)
    }

    /** 选子 / 取消：只播短拟音，刚喊过话就不打断 */
    private fun tick(game: Game, name: String) {
        if (!store.settings.sound) return
        if (SystemClock.uptimeMillis() - lastVoiceAt < 900) return
        val event = bank(game)[name] ?: return
        playRes(event.foley, 0.8f)
    }

    fun select(game: Game = Game.XIANGQI) = tick(game, "select")
    fun cancel(game: Game = Game.XIANGQI) = tick(game, "cancel_select")
    fun error(game: Game = Game.XIANGQI) = play(game, "illegal")

    /**
     * 兼容旧调用：把以前的语音 key 映射到音效事件。[color] 已不再区分男女声，保留参数。
     */
    @Suppress("UNUSED_PARAMETER")
    fun say(key: String, color: Int = Xq.RED, delayMs: Long = 0, game: Game = Game.XIANGQI) {
        val event = when (key) {
            "start" -> "game_start"
            "restart" -> "restart"
            "undo" -> "undo"
            "resign" -> "resign"
            "win", "red_win", "black_win", "solved", "lesson_done" -> "win"
            "lose" -> "lose"
            "draw" -> "draw"
            "draw_offer" -> "draw_offer"
            "illegal", "wrong" -> "illegal"
            "blocked" -> "blocked"
            "hint" -> "select"
            "timeout" -> "timeout"
            else -> return
        }
        play(game, event, delayMs)
    }

    /**
     * 一步象棋落下后的音效（一步只播一条）。
     * @param history 这步之前的着法
     * @param byOpponent AI / 联机对方走的：普通走子有时改喊“对方走了”
     */
    fun announceMove(move: Move, after: Position, history: List<Move>, outcome: Outcome, byOpponent: Boolean = false) {
        val color = Xq.colorOf(move.piece)
        val type = Xq.typeOf(move.piece)
        val g = Game.XIANGQI
        // 上一步把我将住了，这步就是“应将”
        val responding = history.isNotEmpty() && checkedColor == color
        val givesCheck = Xq.inCheck(after.board, -color)
        checkedColor = if (givesCheck) -color else 0
        if (outcome is Outcome.Win && outcome.reason == WinReason.CHECKMATE) return play(g, "checkmate")
        if (outcome is Outcome.Win && outcome.reason == WinReason.STALEMATE) return play(g, "stalemate")
        if (givesCheck) {
            if (checkers(after, color) >= 2) return play(g, "double_check")
            if (type == Xq.CANNON && Random.nextBoolean()) return play(g, "move_cannon_fire")
            return play(g, "check")
        }
        val previous = history.lastOrNull()
        if (move.captured != 0) {
            // 对方刚吃了我的子，我在同一格吃回同样的子：兑子
            if (previous != null && previous.to == move.to && Xq.typeOf(previous.captured) == Xq.typeOf(move.captured)) {
                return play(g, "exchange")
            }
            return play(
                g,
                when (type) {
                    Xq.ROOK -> "capture_rook"
                    Xq.CANNON -> "capture_cannon"
                    Xq.KNIGHT -> "capture_horse"
                    Xq.PAWN -> "capture_pawn"
                    else -> "capture"
                },
            )
        }
        if (responding) return play(g, "respond_check")
        if (type == Xq.PAWN && crossedRiver(color, move)) return play(g, "pawn_cross_river")
        if (byOpponent && Random.nextFloat() < 0.4f) return play(g, "opponent_move")
        play(
            g,
            when (type) {
                Xq.KING -> "move_king"
                Xq.ADVISOR -> "move_advisor"
                Xq.BISHOP -> "move_elephant"
                Xq.KNIGHT -> "move_horse"
                Xq.ROOK -> "move_rook"
                Xq.CANNON -> "move_cannon_setup"
                Xq.PAWN -> "move_pawn"
                else -> "place"
            },
        )
    }

    /** 被将军的一方（0 表示上一步没将军） */
    private var checkedColor = 0

    /** 走完这步后同时在将军的棋子数（>=2 为双将） */
    private fun checkers(after: Position, mover: Int): Int {
        val king = Xq.kingSquare(after.board, -mover)
        if (king < 0) return 0
        val buf = IntArray(128)
        val n = Xq.pseudoMoves(after.board, mover, buf)
        val from = HashSet<Int>()
        for (i in 0 until n) if (Xq.moveTo(buf[i]) == king) from.add(Xq.moveFrom(buf[i]))
        return from.size
    }

    private fun crossedRiver(color: Int, move: Move): Boolean {
        val fromRank = Xq.rankOf(move.from)
        val toRank = Xq.rankOf(move.to)
        return if (color == Xq.RED) fromRank == 4 && toRank == 5 else fromRank == 5 && toRank == 4
    }

    /** 一步国际象棋落下后的音效。[ended]：checkmate / stalemate / null */
    fun announceChess(move: com.qilian.tv.chess.ChessMove, givesCheck: Boolean, ended: String?, byOpponent: Boolean = false) {
        val g = Game.CHESS
        val flags = move.flags
        when {
            ended == "checkmate" -> play(g, "checkmate")
            ended == "stalemate" -> play(g, "stalemate")
            givesCheck -> play(g, "check")
            move.promotion != 0 -> play(g, if (move.promotion == com.qilian.tv.chess.Ch.QUEEN) "promote_queen" else "promote_other")
            flags and com.qilian.tv.chess.ChessMove.CASTLE_K != 0 -> play(g, "castle_kingside")
            flags and com.qilian.tv.chess.ChessMove.CASTLE_Q != 0 -> play(g, "castle_queenside")
            flags and com.qilian.tv.chess.ChessMove.EP != 0 -> play(g, "en_passant")
            move.captured != 0 -> play(g, "capture")
            byOpponent && Random.nextFloat() < 0.4f -> play(g, "opponent_move")
            else -> play(
                g,
                when (com.qilian.tv.chess.Ch.typeOf(move.piece)) {
                    com.qilian.tv.chess.Ch.KING -> "move_king"
                    com.qilian.tv.chess.Ch.QUEEN -> "move_queen"
                    com.qilian.tv.chess.Ch.ROOK -> "move_rook"
                    com.qilian.tv.chess.Ch.BISHOP -> "move_bishop"
                    com.qilian.tv.chess.Ch.KNIGHT -> "move_knight"
                    else -> "move_pawn"
                },
            )
        }
    }

    /** 终局：[me] 为空（双人同屏）时统一喊“赢啦” */
    fun announceEnd(game: Game, winner: Int?, me: Int?, delayMs: Long = 1400) {
        val event = when {
            winner == null || winner == 0 -> "draw"
            me != null && winner != me -> "lose"
            else -> "win"
        }
        play(game, event, delayMs)
    }

    fun release() {
        handler.removeCallbacksAndMessages(null)
        pool.release()
    }
}
