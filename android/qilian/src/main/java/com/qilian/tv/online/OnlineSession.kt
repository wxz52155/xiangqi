package com.qilian.tv.online

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import com.qilian.tv.bridge.Bridge
import com.qilian.tv.chess.Ch
import com.qilian.tv.chess.ChessMove
import com.qilian.tv.data.GameRecord
import com.qilian.tv.data.Store
import com.qilian.tv.game.Sounds
import com.qilian.tv.xiangqi.Outcome
import com.qilian.tv.xiangqi.Xq
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import org.json.JSONObject

/**
 * 一个联机房间（App 端）。连接、语音都在 [Bridge] 的网页组件里，
 * 这里负责和网页版完全一样的握手 / 同步 / 悔棋求和协议。
 */
class OnlineSession(
    private val scope: CoroutineScope,
    private val bridge: Bridge,
    private val store: Store,
    private val sounds: Sounds?,
    val code: String,
    val isHost: Boolean,
    initial: OnlineGame?,
) {
    /** 麦克风：off / asking / on / muted / listen / denied / nodevice / unsupported / error */
    enum class Mic { OFF, ASKING, ON, MUTED, LISTEN, DENIED, NODEVICE, UNSUPPORTED, ERROR }

    var game by mutableStateOf(initial ?: OnlineGame.new("r")); private set
    var synced by mutableStateOf(isHost || initial != null); private set
    /** signaling / waiting / connected / peer-left */
    var status by mutableStateOf("signaling"); private set
    var relays by mutableStateOf(0); private set
    var everConnected by mutableStateOf(false); private set
    var problem by mutableStateOf<String?>(null); private set
    var incoming by mutableStateOf<String?>(null); private set
    var outgoing by mutableStateOf<String?>(null); private set
    var toast by mutableStateOf<String?>(null); private set
    var mic by mutableStateOf(if (store.listenOnly) Mic.LISTEN else Mic.OFF); private set
    var peerMicOn by mutableStateOf(false); private set
    var peerAudio by mutableStateOf(false); private set
    var meSpeaking by mutableStateOf(false); private set
    var peerSpeaking by mutableStateOf(false); private set
    var speakerOn by mutableStateOf(true); private set

    private var toastJob: Job? = null
    private var eventsJob: Job? = null
    private var savedRound = -1

    val connected get() = status == "connected"
    val myColor get() = Online.colorOf(game, isHost)
    val myTurn get() = synced && game.result == null && Online.turnOf(game) == myColor
    val canPlay get() = connected && synced && game.result == null

    fun start() {
        eventsJob = scope.launch { bridge.events.collect { onEvent(it) } }
        scope.launch {
            if (!bridge.awaitReady()) {
                problem = bridge.failure ?: "联机组件没有启动，请重启应用后再试"
                return@launch
            }
            bridge.join(code, isHost)
            bridge.speaker(true)
            if (mic == Mic.ON || mic == Mic.MUTED) bridge.micOn()
        }
        sounds?.preload(if (game.isChess) Sounds.Game.CHESS else Sounds.Game.XIANGQI)
    }

    fun leave() {
        send(JSONObject().put("t", "bye"))
        bridge.leave()
        eventsJob?.cancel()
    }

    private fun send(message: JSONObject) = bridge.send(message)

    private fun sendState(cause: String) = send(JSONObject().put("t", "state").put("game", game.toJson()).put("cause", cause))

    private fun flash(text: String) {
        toast = text
        toastJob?.cancel()
        toastJob = scope.launch {
            delay(2600)
            toast = null
        }
    }

    private fun sfxGame() = if (game.isChess) Sounds.Game.CHESS else Sounds.Game.XIANGQI

    // ------------------------------------------------------------------ 网页组件事件

    private fun onEvent(e: JSONObject) {
        when (e.optString("type")) {
            "status" -> {
                status = e.optString("status")
                relays = e.optInt("relays")
            }
            "peer" -> if (e.optBoolean("connected")) {
                everConnected = true
                val hello = JSONObject().put("t", "hello").put("role", if (isHost) "host" else "guest").put("v", 1)
                if (synced) hello.put("game", game.toJson())
                send(hello)
                // 告诉对方我的麦克风状态
                send(JSONObject().put("t", "mic").put("on", mic == Mic.ON))
            } else {
                incoming = null
                outgoing = null
                peerAudio = false
            }
            "problem" -> problem = e.optJSONObject("problem")?.optString("message")?.takeIf { it.isNotBlank() }
            "message" -> e.optJSONObject("message")?.let { handle(it) }
            "mic" -> {
                mic = when (e.optString("state")) {
                    "asking" -> Mic.ASKING
                    "on" -> Mic.ON
                    "muted" -> Mic.MUTED
                    "denied" -> Mic.DENIED
                    "nodevice" -> Mic.NODEVICE
                    "unsupported" -> Mic.UNSUPPORTED
                    "error" -> Mic.ERROR
                    else -> if (mic == Mic.LISTEN) Mic.LISTEN else Mic.OFF
                }
                send(JSONObject().put("t", "mic").put("on", mic == Mic.ON))
            }
            "remote" -> peerAudio = e.optBoolean("active")
            "levels" -> {
                meSpeaking = e.optBoolean("me")
                peerSpeaking = e.optBoolean("peer")
            }
        }
    }

    private fun handle(m: JSONObject) {
        when (m.optString("t")) {
            "hello" -> {
                val role = m.optString("role")
                if (role == (if (isHost) "host" else "guest")) {
                    problem = if (isHost) "这个联机码被别人占用了，请离开后重新建房。" else "对方也是“加入”的一方，需要有一人先创建房间。"
                    return
                }
                val theirs = OnlineGame.parse(m.optJSONObject("game"))
                if (theirs != null) {
                    val hadGame = synced
                    adopt(theirs)
                    synced = true
                    if (hadGame && game != theirs) sendState("sync")
                } else if (synced) {
                    sendState("sync")
                }
            }
            "state" -> {
                val theirs = OnlineGame.parse(m.optJSONObject("game")) ?: return
                val changed = adopt(theirs)
                synced = true
                if (!changed) return
                when (m.optString("cause")) {
                    "undo" -> flash("对方同意悔棋")
                    "rematch" -> flash("新的一局开始，你执${Online.colorName(game, myColor)}")
                    "resign" -> flash("对方认输了")
                    "draw" -> flash("双方同意和棋")
                }
            }
            "ask" -> {
                val kind = m.optString("kind")
                if (kind !in listOf("undo", "draw", "rematch")) return
                incoming = kind
                sounds?.play(sfxGame(), if (kind == "draw") "draw_offer" else "select")
            }
            "answer" -> {
                val kind = outgoing
                outgoing = null
                if (!m.optBoolean("ok")) flash("对方拒绝了${askText(m.optString("kind", kind ?: ""))}")
            }
            "mic" -> peerMicOn = m.optBoolean("on")
            "emote" -> flash("对方：${m.optString("text").take(20)}")
            "full" -> problem = "这个房间已经有两个人在下棋了。"
            "bye" -> flash("对方离开了房间")
        }
    }

    /** 采用对方快照（若更新），返回是否变化 */
    private fun adopt(theirs: OnlineGame): Boolean {
        val mine = game
        val merged = if (synced) Online.merge(mine, theirs, isHost) else theirs
        if (merged == mine) return false
        setGame(merged, announce = synced)
        clearSelection()
        return true
    }

    private fun setGame(next: OnlineGame, announce: Boolean) {
        val prev = game
        game = next
        if (announce) announce(prev, next)
        if (next.result != null && next.moves.isNotEmpty() && savedRound != next.round) {
            savedRound = next.round
            saveRecord(next)
        }
    }

    // ------------------------------------------------------------------ 声音

    private fun announce(prev: OnlineGame, next: OnlineGame) {
        val g = sfxGame()
        if (next.round != prev.round) {
            sounds?.play(g, "restart", 200)
            return
        }
        if (next.moves.size > prev.moves.size) {
            val end = next.result?.reason?.takeIf { it == "checkmate" || it == "stalemate" }
            if (next.isChess) {
                runCatching {
                    val replay = Ch.replay(next.moves)
                    val last = replay.moves.last()
                    val byOpponent = (if (Ch.colorOf(last.piece) == Ch.WHITE) "r" else "b") != myColor
                    sounds?.announceChess(last, Ch.inCheck(replay.position), end, byOpponent)
                }
            } else {
                runCatching {
                    val replay = XiangqiReplay.of(next)
                    val last = replay.moves.last()
                    val byOpponent = (if (Xq.colorOf(last.piece) == Xq.RED) "r" else "b") != myColor
                    val outcome = when {
                        next.result?.reason == "checkmate" -> Outcome.Win(Xq.colorOf(last.piece), com.qilian.tv.xiangqi.WinReason.CHECKMATE)
                        next.result?.reason == "stalemate" -> Outcome.Win(Xq.colorOf(last.piece), com.qilian.tv.xiangqi.WinReason.STALEMATE)
                        else -> Outcome.Playing
                    }
                    sounds?.announceMove(last, replay.position, replay.moves.dropLast(1), outcome, byOpponent)
                }
            }
        } else if (next.moves.size < prev.moves.size) {
            sounds?.play(g, "undo")
        }
        val result = next.result
        if (result != null && prev.result == null) {
            if (result.reason == "resign") sounds?.play(g, "resign")
            val delayMs = if (next.moves.size > prev.moves.size || result.reason == "resign") 1500L else 0L
            val winner = when (result.winner) { "r" -> 1; "b" -> -1; else -> null }
            sounds?.announceEnd(g, winner, if (myColor == "r") 1 else -1, delayMs)
        }
    }

    private fun saveRecord(g: OnlineGame) {
        val result = g.result ?: return
        val res = when (result.winner) { null -> "draw"; myColor -> "win"; else -> "loss" }
        val now = System.currentTimeMillis()
        val record = GameRecord(
            id = "online-$code-${g.round}",
            startFen = if (g.isChess) Ch.START_FEN else g.startFen,
            moves = g.moves,
            notations = g.notations,
            mode = "online",
            userColor = if (myColor == "r") 1 else -1,
            level = 0,
            result = res,
            resultText = Online.resultText(result, myColor, g.isChess),
            startedAt = now,
            endedAt = now,
        )
        if (g.isChess) store.addChessHistory(record) else store.addHistory(record)
    }

    // ------------------------------------------------------------------ 走棋

    /** 中国象棋选中的子 / 国际象棋选中的格 */
    var selected by mutableStateOf<Int?>(null); private set
    var targets by mutableStateOf(setOf<Int>()); private set
    /** 国际象棋升变待选 */
    var promotion by mutableStateOf<Pair<Int, Int>?>(null); private set

    fun dismissProblem() {
        problem = null
    }

    fun clearSelection() {
        selected = null
        targets = emptySet()
        promotion = null
    }

    private fun commit(play: OnlinePlay) {
        clearSelection()
        setGame(play.game, announce = true)
        sendState("move")
    }

    fun onXiangqiPoint(square: Int) {
        if (!canPlay || !myTurn) {
            if (canPlay) flash("等待对方走棋")
            return
        }
        val replay = XiangqiReplay.of(game)
        val pos = replay.position
        val piece = pos.board[square]
        val mine = if (myColor == "r") Xq.RED else Xq.BLACK
        if (piece != 0 && Xq.colorOf(piece) == mine) {
            if (selected == square) {
                clearSelection()
                sounds?.cancel()
            } else {
                selected = square
                targets = Xq.legalMoves(pos).filter { it.from == square }.map { it.to }.toSet()
                sounds?.select()
            }
            return
        }
        val from = selected ?: return
        val move = Xq.findLegal(pos, from, square)
        if (move == null) {
            clearSelection()
            sounds?.error()
            return
        }
        Online.play(game, move.ucci)?.let { commit(it) }
    }

    fun onChessSquare(square: Int) {
        if (!canPlay || !myTurn || promotion != null) {
            if (canPlay && !myTurn) flash("等待对方走棋")
            return
        }
        val pos = Ch.replay(game.moves).position
        val piece = pos.board[square]
        if (piece != 0 && Ch.colorOf(piece) == pos.turn) {
            if (selected == square) {
                clearSelection()
                sounds?.cancel(Sounds.Game.CHESS)
            } else {
                selected = square
                targets = Ch.legalMoves(pos).filter { it.from == square }.map { it.to }.toSet()
                sounds?.select(Sounds.Game.CHESS)
            }
            return
        }
        val from = selected ?: return
        val candidates = Ch.legalMoves(pos).filter { it.from == from && it.to == square }
        when {
            candidates.isEmpty() -> {
                clearSelection()
                sounds?.error(Sounds.Game.CHESS)
            }
            candidates.any { it.promotion != 0 } -> promotion = from to square
            else -> Online.play(game, candidates.first().uci)?.let { commit(it) }
        }
    }

    fun choosePromotion(type: Int?) {
        val pending = promotion ?: return
        promotion = null
        if (type == null) {
            clearSelection()
            return
        }
        val pos = Ch.replay(game.moves).position
        val move: ChessMove = Ch.findMove(pos, pending.first, pending.second, type) ?: return
        Online.play(game, move.uci)?.let { commit(it) }
    }

    // ------------------------------------------------------------------ 悔棋 / 求和 / 再来一局 / 认输

    fun ask(kind: String) {
        if (!connected) return
        outgoing = kind
        send(JSONObject().put("t", "ask").put("kind", kind))
    }

    fun answer(ok: Boolean) {
        val kind = incoming ?: return
        incoming = null
        send(JSONObject().put("t", "answer").put("kind", kind).put("ok", ok))
        if (!ok) return
        val current = game
        val next = when (kind) {
            "undo" -> Online.undoCount(current, Online.opposite(myColor)).takeIf { it > 0 }?.let { Online.takeBack(current, it) }
            "draw" -> if (current.result == null) Online.finish(current, OnlineResult(null, "draw-agreed")) else null
            "rematch" -> Online.rematch(current)
            else -> null
        } ?: return
        clearSelection()
        setGame(next, announce = true)
        sendState(if (kind == "undo") "undo" else if (kind == "draw") "draw" else "rematch")
        if (kind == "rematch") flash("新的一局开始，你执${Online.colorName(next, Online.colorOf(next, isHost))}")
    }

    fun resign() {
        if (game.result != null) return
        val next = Online.finish(game, OnlineResult(Online.opposite(myColor), "resign"))
        setGame(next, announce = true)
        sendState("resign")
    }

    fun emote(text: String) {
        if (!connected) return
        send(JSONObject().put("t", "emote").put("text", text))
        flash("已发送：$text")
    }

    // ------------------------------------------------------------------ 语音

    /** 已拿到系统录音权限后调用 */
    fun micOn() {
        store.listenOnly = false
        mic = Mic.ASKING
        bridge.micOn()
    }

    fun micMute() = bridge.micMute()

    fun listenOnly() {
        store.listenOnly = true
        bridge.micMute()
        mic = Mic.LISTEN
        send(JSONObject().put("t", "mic").put("on", false))
    }

    fun micDenied() {
        mic = Mic.DENIED
    }

    fun toggleSpeaker() {
        speakerOn = !speakerOn
        bridge.speaker(speakerOn)
    }

    companion object {
        fun askText(kind: String) = when (kind) {
            "undo" -> "悔棋"
            "draw" -> "和棋"
            "rematch" -> "再来一局"
            else -> "请求"
        }

        val EMOTES = listOf("👍 好棋！", "😅 手滑了", "⏳ 让我想想", "😎 看招", "🤝 下得不错")
    }
}
