package com.qilian.tv.game

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import com.qilian.tv.bridge.Bridge
import com.qilian.tv.chess.Ch
import com.qilian.tv.chess.ChessAi
import com.qilian.tv.chess.ChessMove
import com.qilian.tv.chess.ChessOutcome
import com.qilian.tv.chess.ChessPosition
import com.qilian.tv.chess.chessLevel
import com.qilian.tv.data.GameRecord
import com.qilian.tv.data.Store
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

/** 一步国际象棋：走之前的局面、着法、SAN */
data class ChessPly(val before: ChessPosition, val move: ChessMove, val san: String)

/** 国际象棋棋盘上的视觉标记 */
data class ChessMarks(
    val selected: Int? = null,
    val targets: Set<Int> = emptySet(),
    val lastFrom: Int? = null,
    val lastTo: Int? = null,
    val checkSquare: Int? = null,
    val mate: Boolean = false,
)

/**
 * 一局国际象棋（人机 / 双人同屏 / 面对面）。AI 优先用网页组件里的 Stockfish，跑不动时用 [ChessAi]。
 * 颜色：1 白 / -1 黑。
 */
class ChessGame(
    private val scope: CoroutineScope,
    private val store: Store,
    private val sounds: Sounds?,
    private val bridge: Bridge?,
) {
    /** ai / human / face */
    var mode by mutableStateOf("ai"); private set
    var userColor by mutableStateOf(Ch.WHITE); private set
    var level by mutableStateOf(1); private set
    var position by mutableStateOf(Ch.initial()); private set
    var plies by mutableStateOf(listOf<ChessPly>()); private set
    var selected by mutableStateOf<Int?>(null); private set
    var targets by mutableStateOf(setOf<Int>()); private set
    var outcome by mutableStateOf<ChessOutcome?>(null); private set
    var thinking by mutableStateOf(false); private set
    var aiSource by mutableStateOf(""); private set
    var message by mutableStateOf<String?>(null)
    var flipped by mutableStateOf(false); private set
    /** 等待选择升变棋子：起点、终点 */
    var promotion by mutableStateOf<Pair<Int, Int>?>(null); private set

    private var id = XiangqiGame.newId()
    private var startedAt = System.currentTimeMillis()
    private var aiJob: Job? = null
    private var messageJob: Job? = null
    private val keys = ArrayList<String>()

    val finished get() = outcome != null
    val isAi get() = mode == "ai"
    val isUserTurn get() = !isAi || position.turn == userColor

    fun marks(showTargets: Boolean): ChessMarks {
        val last = plies.lastOrNull()?.move
        val check = Ch.inCheck(position)
        return ChessMarks(
            selected = selected,
            targets = if (showTargets) targets else emptySet(),
            lastFrom = last?.from,
            lastTo = last?.to,
            checkSquare = if (check) Ch.kingSquare(position.board, position.turn) else null,
            mate = outcome?.reason == "checkmate",
        )
    }

    fun start(mode: String, userColor: Int, level: Int) {
        aiJob?.cancel()
        bridge?.stopEngine()
        val restarting = plies.isNotEmpty()
        this.mode = mode
        this.userColor = if (mode == "ai") userColor else Ch.WHITE
        this.level = level
        position = Ch.initial()
        plies = emptyList()
        keys.clear()
        keys.add(Ch.key(position))
        outcome = null
        promotion = null
        clearSelection()
        thinking = false
        flipped = mode == "ai" && userColor == Ch.BLACK
        id = XiangqiGame.newId()
        startedAt = System.currentTimeMillis()
        save()
        sounds?.preload(Sounds.Game.CHESS)
        sounds?.play(Sounds.Game.CHESS, if (restarting) "restart" else "game_start", 150)
        if (mode == "ai") bridge?.warmUp()
        maybeAi()
    }

    fun restart() = start(mode, userColor, level)

    fun resume(record: GameRecord): Boolean = runCatching {
        val replay = Ch.replay(record.moves)
        var pos = Ch.initial()
        val list = ArrayList<ChessPly>()
        keys.clear()
        keys.add(Ch.key(pos))
        replay.moves.forEachIndexed { i, m ->
            list.add(ChessPly(pos, m, replay.sans[i]))
            pos = Ch.play(pos, m)
            keys.add(Ch.key(pos))
        }
        mode = record.mode
        userColor = record.userColor
        level = record.level
        position = pos
        plies = list
        id = record.id
        startedAt = record.startedAt
        flipped = mode == "ai" && userColor == Ch.BLACK
        outcome = Ch.outcome(position, keys)
        clearSelection()
        sounds?.preload(Sounds.Game.CHESS)
        if (mode == "ai") bridge?.warmUp()
        maybeAi()
        true
    }.getOrDefault(false)

    fun clearSelection() {
        selected = null
        targets = emptySet()
    }

    fun onSquare(square: Int) {
        if (finished || promotion != null) return
        if (!isUserTurn || thinking) {
            flash("AI 正在思考，请稍候")
            return
        }
        val piece = position.board[square]
        val sel = selected
        if (piece != 0 && Ch.colorOf(piece) == position.turn) {
            if (sel == square) {
                clearSelection()
                sounds?.cancel(Sounds.Game.CHESS)
            } else {
                selected = square
                targets = Ch.legalMoves(position).filter { it.from == square }.map { it.to }.toSet()
                if (targets.isEmpty()) flash("这枚棋子现在没有可走的位置")
                sounds?.select(Sounds.Game.CHESS)
            }
            return
        }
        if (sel == null) return
        val candidates = Ch.legalMoves(position).filter { it.from == sel && it.to == square }
        if (candidates.isEmpty()) {
            clearSelection()
            flash("这步不能走")
            sounds?.error(Sounds.Game.CHESS)
            return
        }
        if (candidates.any { it.promotion != 0 }) {
            promotion = sel to square
            return
        }
        applyMove(candidates.first(), byAi = false)
    }

    /** 升变选子：[type] 为 Ch.QUEEN / ROOK / BISHOP / KNIGHT，null 取消 */
    fun choosePromotion(type: Int?) {
        val pending = promotion ?: return
        promotion = null
        if (type == null) {
            clearSelection()
            return
        }
        val move = Ch.findMove(position, pending.first, pending.second, type) ?: return
        applyMove(move, byAi = false)
    }

    private fun applyMove(move: ChessMove, byAi: Boolean) {
        val san = Ch.san(position, move)
        plies = plies + ChessPly(position, move, san)
        position = Ch.play(position, move)
        keys.add(Ch.key(position))
        clearSelection()
        outcome = Ch.outcome(position, keys)
        val opponentMove = byAi || (isAi && Ch.colorOf(move.piece) != userColor)
        sounds?.announceChess(move, Ch.inCheck(position), outcome?.reason?.takeIf { it == "checkmate" || it == "stalemate" }, opponentMove)
        if (!finished && Ch.inCheck(position)) flash("将军！")
        if (finished) finishGame(1400) else {
            save()
            maybeAi()
        }
    }

    private fun maybeAi() {
        if (!isAi || finished || position.turn == userColor) return
        aiJob?.cancel()
        aiJob = scope.launch {
            thinking = true
            delay(200)
            val snapshot = position
            val uci = findAiMove(snapshot)
            thinking = false
            if (snapshot !== position) return@launch
            val move = uci?.let { Ch.parseUci(snapshot, it) }
            if (move != null) applyMove(move, byAi = true) else flash("AI 暂时无法走棋，请重试")
        }
    }

    private suspend fun findAiMove(pos: ChessPosition): String? {
        val lv = chessLevel(level)
        val fen = Ch.toFen(pos)
        val fromStockfish = bridge?.takeIf { it.failure == null }?.bestMove(fen, lv.skill, lv.depth, lv.movetime)
        if (fromStockfish != null && Ch.parseUci(pos, fromStockfish) != null) {
            aiSource = "Stockfish"
            return fromStockfish
        }
        aiSource = "本地 AI"
        return withContext(Dispatchers.Default) { ChessAi.bestMove(pos, level) }
    }

    /** 悔棋：人机撤回到自己上一步之前，双人撤一步 */
    val canUndo get() = plies.isNotEmpty() && !thinking && (!isAi || plies.any { Ch.colorOf(it.move.piece) == userColor })

    fun undo() {
        if (!canUndo) return
        aiJob?.cancel()
        bridge?.stopEngine()
        thinking = false
        var count = 1
        if (isAi) {
            // 撤到轮到自己走
            count = if (position.turn == userColor || finished && Ch.colorOf(plies.last().move.piece) != userColor) 2 else 1
            count = count.coerceAtMost(plies.size)
        }
        val target = plies[plies.size - count]
        position = target.before
        plies = plies.dropLast(count)
        repeat(count) { if (keys.size > 1) keys.removeAt(keys.lastIndex) }
        outcome = null
        promotion = null
        clearSelection()
        sounds?.play(Sounds.Game.CHESS, "undo")
        save()
        maybeAi()
    }

    /** 认输：人机为自己，双人为当前走子方（面对面传入具体颜色） */
    fun resign(color: Int = if (isAi) userColor else position.turn) {
        if (finished) return
        aiJob?.cancel()
        thinking = false
        outcome = ChessOutcome(-color, "resign")
        sounds?.play(Sounds.Game.CHESS, "resign")
        finishGame(1800)
    }

    /** 双人同屏：双方同意和棋 */
    fun agreeDraw() {
        if (finished) return
        outcome = ChessOutcome(0, "draw-agreed")
        finishGame(0)
    }

    fun switchSide() {
        if (finished || thinking) return
        if (isAi) {
            userColor = -userColor
            flipped = userColor == Ch.BLACK
            save()
            maybeAi()
        } else {
            flipped = !flipped
        }
    }

    private fun finishGame(delayMs: Long) {
        val o = outcome ?: return
        sounds?.announceEnd(Sounds.Game.CHESS, o.winner.takeIf { it != 0 }, if (isAi) userColor else null, delayMs)
        val result = when {
            o.winner == 0 -> "draw"
            isAi -> if (o.winner == userColor) "win" else "loss"
            o.winner == Ch.WHITE -> "white"
            else -> "black"
        }
        if (plies.isNotEmpty()) store.addChessHistory(record(result, "${resultTitle()} · ${resultDetail()}"))
        store.saveChessCurrent(null)
    }

    fun resultTitle(): String {
        val o = outcome ?: return ""
        return when {
            o.winner == 0 -> "和棋"
            isAi -> if (o.winner == userColor) "你赢了" else "你输了"
            o.winner == Ch.WHITE -> "白方胜"
            else -> "黑方胜"
        }
    }

    fun resultDetail(): String = reasonText(outcome?.reason, isAi && outcome?.winner == userColor)

    private fun record(result: String, text: String) = GameRecord(
        id = id,
        startFen = Ch.START_FEN,
        moves = plies.map { it.move.uci },
        notations = plies.map { it.san },
        mode = mode,
        userColor = userColor,
        level = level,
        result = result,
        resultText = text,
        startedAt = startedAt,
        endedAt = System.currentTimeMillis(),
    )

    private fun save() {
        if (finished) return
        store.saveChessCurrent(record("", ""))
    }

    fun flash(text: String) {
        message = text
        messageJob?.cancel()
        messageJob = scope.launch {
            delay(2200)
            message = null
        }
    }

    fun dispose() {
        aiJob?.cancel()
        bridge?.stopEngine()
    }

    companion object {
        fun reasonText(reason: String?, iWon: Boolean = false) = when (reason) {
            "checkmate" -> "将死"
            "stalemate" -> "逼和"
            "resign" -> if (iWon) "对方认输" else "认输"
            "draw-agreed" -> "双方同意和棋"
            "repetition" -> "三次重复局面"
            "fifty-move" -> "五十回合规则"
            "insufficient" -> "子力不足"
            else -> ""
        }
    }
}
