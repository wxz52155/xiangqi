package com.qilian.tv.online

import com.qilian.tv.chess.Ch
import com.qilian.tv.chess.ChessMove
import com.qilian.tv.xiangqi.Move
import com.qilian.tv.xiangqi.Outcome
import com.qilian.tv.xiangqi.Position
import com.qilian.tv.xiangqi.WinReason
import com.qilian.tv.xiangqi.Xq
import org.json.JSONArray
import org.json.JSONObject

/**
 * 联机对局快照，与网页版 lib/onlineGame.ts 的 OnlineGame 完全一致（JSON 互通）。
 * 颜色统一用 "r"（先走）/ "b"（后走）；国际象棋里 r 就是白方。
 * seq 每次变化都加一；断线重连时 seq 大的为准，相同以房主为准。
 */
data class OnlineGame(
    val variant: String,
    val startFen: String,
    val hostColor: String,
    val moves: List<String>,
    val notations: List<String>,
    val seq: Int,
    val round: Int,
    val result: OnlineResult?,
) {
    val isChess get() = variant == CHESS

    fun toJson(): JSONObject = JSONObject().apply {
        if (isChess) put("variant", CHESS)
        put("startFen", startFen)
        put("hostColor", hostColor)
        put("moves", JSONArray(moves))
        put("notations", JSONArray(notations))
        put("seq", seq)
        put("round", round)
        put("result", result?.toJson() ?: JSONObject.NULL)
    }

    companion object {
        const val XIANGQI = "xiangqi"
        const val CHESS = "chess"

        fun new(hostColor: String, round: Int = 1, seq: Int = 0, variant: String = XIANGQI) = OnlineGame(
            variant = variant,
            startFen = if (variant == CHESS) "startpos" else Xq.START_FEN,
            hostColor = hostColor,
            moves = emptyList(),
            notations = emptyList(),
            seq = seq,
            round = round,
            result = null,
        )

        /** 解析并校验（每一步都必须合法），坏数据返回 null */
        fun parse(o: JSONObject?): OnlineGame? = runCatching {
            o ?: return null
            fun list(key: String): List<String> {
                val a = o.getJSONArray(key)
                return List(a.length()) { a.getString(it) }
            }
            val hostColor = o.getString("hostColor")
            if (hostColor != "r" && hostColor != "b") return null
            if (!o.has("seq") || !o.has("round")) return null
            val game = OnlineGame(
                variant = if (o.optString("variant") == CHESS) CHESS else XIANGQI,
                startFen = o.getString("startFen"),
                hostColor = hostColor,
                moves = list("moves"),
                notations = list("notations"),
                seq = o.getInt("seq"),
                round = o.getInt("round"),
                result = OnlineResult.parse(o.optJSONObject("result")),
            )
            // 重放校验
            if (game.isChess) Ch.replay(game.moves) else XiangqiReplay.of(game)
            game
        }.getOrNull()
    }
}

data class OnlineResult(val winner: String?, val reason: String) {
    fun toJson(): JSONObject = JSONObject().apply {
        put("winner", winner ?: JSONObject.NULL)
        put("reason", reason)
    }

    companion object {
        fun parse(o: JSONObject?): OnlineResult? {
            o ?: return null
            val winner = if (o.isNull("winner")) null else o.optString("winner").takeIf { it == "r" || it == "b" }
            return OnlineResult(winner, o.optString("reason"))
        }
    }
}

/** 中国象棋快照重放后的状态 */
class XiangqiReplay(val position: Position, val hashes: List<String>, val moves: List<Move>, val befores: List<Position>) {
    val lastMove get() = moves.lastOrNull()
    val givesCheck get() = moves.isNotEmpty() && Xq.inCheck(position.board, position.turn)

    companion object {
        fun of(game: OnlineGame): XiangqiReplay {
            var pos = Xq.parseFen(game.startFen)
            val hashes = arrayListOf(Xq.hash(pos))
            val moves = ArrayList<Move>()
            val befores = ArrayList<Position>()
            for (ucci in game.moves) {
                val (from, to) = Xq.parseUcci(ucci) ?: throw IllegalArgumentException("bad move $ucci")
                val move = Xq.findLegal(pos, from, to) ?: throw IllegalArgumentException("illegal move $ucci")
                befores.add(pos)
                pos = Xq.play(pos, move)
                hashes.add(Xq.hash(pos))
                moves.add(move)
            }
            return XiangqiReplay(pos, hashes, moves, befores)
        }
    }
}

/** 一步棋之后的结果（给音效、提示用） */
class OnlinePlay(val game: OnlineGame, val xqMove: Move? = null, val chessMove: ChessMove? = null, val givesCheck: Boolean = false)

object Online {
    fun opposite(color: String) = if (color == "r") "b" else "r"
    fun colorOf(game: OnlineGame, isHost: Boolean) = if (isHost) game.hostColor else opposite(game.hostColor)

    /** 当前轮到 r 还是 b */
    fun turnOf(game: OnlineGame): String =
        if (game.isChess) (if (Ch.replay(game.moves).position.turn == Ch.WHITE) "r" else "b")
        else (if (XiangqiReplay.of(game).position.turn == Xq.RED) "r" else "b")

    private fun xiangqiResult(o: Outcome): OnlineResult? = when (o) {
        is Outcome.Playing -> null
        is Outcome.Win -> OnlineResult(
            if (o.winner == Xq.RED) "r" else "b",
            when (o.reason) {
                WinReason.CHECKMATE -> "checkmate"
                WinReason.STALEMATE -> "stalemate"
                WinReason.RESIGN -> "resign"
                WinReason.TIMEOUT -> "resign"
            },
        )
        is Outcome.Draw -> OnlineResult(
            null,
            when {
                o.reason.contains("将帅") -> "bare-kings"
                o.reason.contains("六十回合") -> "no-capture"
                else -> "repetition"
            },
        )
    }

    /** 走一步（UCCI / UCI），不合法返回 null */
    fun play(game: OnlineGame, uci: String): OnlinePlay? {
        if (game.result != null) return null
        if (game.isChess) {
            val replay = runCatching { Ch.replay(game.moves) }.getOrNull() ?: return null
            val move = Ch.parseUci(replay.position, uci) ?: return null
            val san = Ch.san(replay.position, move)
            val after = Ch.play(replay.position, move)
            val end = Ch.outcome(after, replay.keys + Ch.key(after))
            return OnlinePlay(
                game.copy(
                    moves = game.moves + move.uci,
                    notations = game.notations + san,
                    seq = game.seq + 1,
                    result = end?.let { OnlineResult(if (it.winner == 0) null else if (it.winner == Ch.WHITE) "r" else "b", it.reason) },
                ),
                chessMove = move,
                givesCheck = Ch.inCheck(after),
            )
        }
        val replay = runCatching { XiangqiReplay.of(game) }.getOrNull() ?: return null
        val (from, to) = Xq.parseUcci(uci) ?: return null
        val move = Xq.findLegal(replay.position, from, to) ?: return null
        val notation = Xq.notation(replay.position, move)
        val after = Xq.play(replay.position, move)
        val hashes = replay.hashes + Xq.hash(after)
        return OnlinePlay(
            game.copy(
                moves = game.moves + move.ucci,
                notations = game.notations + notation,
                seq = game.seq + 1,
                result = xiangqiResult(Xq.outcome(after, hashes)),
            ),
            xqMove = move,
            givesCheck = Xq.inCheck(after.board, after.turn),
        )
    }

    /** 悔棋要撤几步：轮到请求方时撤两步，否则一步；0 表示不能悔 */
    fun undoCount(game: OnlineGame, requester: String): Int {
        if (game.result != null) return 0
        val count = if (turnOf(game) == requester) 2 else 1
        return if (game.moves.size >= count) count else 0
    }

    fun takeBack(game: OnlineGame, count: Int) = game.copy(
        moves = game.moves.dropLast(count),
        notations = game.notations.dropLast(count),
        seq = game.seq + 1,
        result = null,
    )

    fun finish(game: OnlineGame, result: OnlineResult) = game.copy(result = result, seq = game.seq + 1)

    /** 再来一局：房主换颜色 */
    fun rematch(game: OnlineGame) = OnlineGame.new(opposite(game.hostColor), game.round + 1, game.seq + 1, game.variant)

    fun merge(mine: OnlineGame, theirs: OnlineGame, iAmHost: Boolean): OnlineGame = when {
        theirs.seq > mine.seq -> theirs
        theirs.seq < mine.seq -> mine
        iAmHost -> mine
        else -> theirs
    }

    fun colorName(game: OnlineGame, color: String) =
        if (game.isChess) (if (color == "r") "白方" else "黑方") else (if (color == "r") "红方" else "黑方")

    fun resultText(result: OnlineResult, myColor: String, chess: Boolean): String {
        val reason = when (result.reason) {
            "checkmate" -> if (chess) "将死" else "绝杀"
            "stalemate" -> if (chess) "逼和" else "困毙"
            "resign" -> "认输"
            "draw-agreed" -> "双方同意和棋"
            "repetition" -> "重复局面判和"
            "no-capture" -> "六十回合无吃子判和"
            "bare-kings" -> "只剩将帅判和"
            "fifty-move" -> "五十回合规则判和"
            "insufficient" -> "子力不足判和"
            else -> ""
        }
        if (result.winner == null) return "和棋 · $reason"
        val won = result.winner == myColor
        if (result.reason == "resign") return if (won) "对方认输，你赢了！" else "你认输了"
        return "${if (won) "你赢了" else "你输了"} · $reason"
    }

    fun makeCode(): String = (100000 + java.security.SecureRandom().nextInt(900000)).toString()

    /** 邀请链接（网页版打开即自动加入） */
    fun inviteUrl(code: String) = "https://qi.nanpo.cc/online?code=$code"
}
