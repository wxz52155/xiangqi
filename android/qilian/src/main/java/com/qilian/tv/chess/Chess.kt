package com.qilian.tv.chess

/**
 * 国际象棋规则核（自写，行为与网页版使用的 chess.js 一致）。
 *
 * 坐标：square = rank * 8 + file，a1 = 0，h8 = 63。
 * 棋子：白方为正、黑方为负；1 兵 2 马 3 象 4 车 5 后 6 王。
 */
object Ch {
    const val PAWN = 1
    const val KNIGHT = 2
    const val BISHOP = 3
    const val ROOK = 4
    const val QUEEN = 5
    const val KING = 6

    const val WHITE = 1
    const val BLACK = -1

    const val START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"

    const val WK = 1
    const val WQ = 2
    const val BK = 4
    const val BQ = 8

    private const val LETTERS = " pnbrqk"
    private const val FILES = "abcdefgh"

    fun fileOf(sq: Int) = sq and 7
    fun rankOf(sq: Int) = sq shr 3
    fun sq(file: Int, rank: Int) = rank * 8 + file
    fun colorOf(piece: Int) = if (piece > 0) WHITE else if (piece < 0) BLACK else 0
    fun typeOf(piece: Int) = if (piece < 0) -piece else piece
    fun name(sq: Int) = "${FILES[fileOf(sq)]}${rankOf(sq) + 1}"
    fun parseSquare(text: String): Int {
        if (text.length != 2) return -1
        val f = FILES.indexOf(text[0])
        val r = text[1] - '1'
        return if (f in 0..7 && r in 0..7) sq(f, r) else -1
    }

    fun parseFen(fen: String): ChessPosition {
        val parts = fen.trim().split(Regex("\\s+"))
        require(parts.size >= 2) { "FEN 不完整" }
        val rows = parts[0].split('/')
        require(rows.size == 8) { "FEN 需要 8 行" }
        val board = IntArray(64)
        for (row in 0 until 8) {
            val rank = 7 - row
            var file = 0
            for (ch in rows[row]) {
                if (ch in '1'..'8') file += ch - '0'
                else {
                    val type = LETTERS.indexOf(ch.lowercaseChar())
                    require(type > 0 && file < 8) { "FEN 棋子无效：$ch" }
                    board[sq(file, rank)] = if (ch.isUpperCase()) type else -type
                    file++
                }
            }
            require(file == 8) { "FEN 每行必须 8 列" }
        }
        val turn = if (parts[1] == "b") BLACK else WHITE
        var castling = 0
        parts.getOrNull(2)?.forEach {
            when (it) {
                'K' -> castling = castling or WK
                'Q' -> castling = castling or WQ
                'k' -> castling = castling or BK
                'q' -> castling = castling or BQ
            }
        }
        val ep = parts.getOrNull(3)?.let { if (it == "-") -1 else parseSquare(it) } ?: -1
        val half = parts.getOrNull(4)?.toIntOrNull() ?: 0
        val full = parts.getOrNull(5)?.toIntOrNull() ?: 1
        return ChessPosition(board, turn, castling, ep, half, full)
    }

    fun toFen(p: ChessPosition): String {
        val sb = StringBuilder()
        for (rank in 7 downTo 0) {
            var empty = 0
            for (file in 0 until 8) {
                val piece = p.board[sq(file, rank)]
                if (piece == 0) { empty++; continue }
                if (empty > 0) { sb.append(empty); empty = 0 }
                val l = LETTERS[typeOf(piece)]
                sb.append(if (piece > 0) l.uppercaseChar() else l)
            }
            if (empty > 0) sb.append(empty)
            if (rank > 0) sb.append('/')
        }
        sb.append(if (p.turn == WHITE) " w " else " b ")
        val c = buildString {
            if (p.castling and WK != 0) append('K')
            if (p.castling and WQ != 0) append('Q')
            if (p.castling and BK != 0) append('k')
            if (p.castling and BQ != 0) append('q')
        }
        sb.append(c.ifEmpty { "-" })
        sb.append(' ').append(if (p.ep >= 0) name(p.ep) else "-")
        sb.append(' ').append(p.halfmove).append(' ').append(p.fullmove)
        return sb.toString()
    }

    fun initial() = parseFen(START_FEN)

    private val KNIGHT_D = arrayOf(intArrayOf(1, 2), intArrayOf(2, 1), intArrayOf(2, -1), intArrayOf(1, -2), intArrayOf(-1, -2), intArrayOf(-2, -1), intArrayOf(-2, 1), intArrayOf(-1, 2))
    private val KING_D = arrayOf(intArrayOf(1, 0), intArrayOf(1, 1), intArrayOf(0, 1), intArrayOf(-1, 1), intArrayOf(-1, 0), intArrayOf(-1, -1), intArrayOf(0, -1), intArrayOf(1, -1))
    private val DIAG = arrayOf(intArrayOf(1, 1), intArrayOf(1, -1), intArrayOf(-1, 1), intArrayOf(-1, -1))
    private val ORTHO = arrayOf(intArrayOf(1, 0), intArrayOf(-1, 0), intArrayOf(0, 1), intArrayOf(0, -1))

    fun kingSquare(board: IntArray, color: Int): Int {
        val k = KING * color
        for (i in 0 until 64) if (board[i] == k) return i
        return -1
    }

    /** [target] 是否被 [by] 方攻击 */
    fun attacked(board: IntArray, target: Int, by: Int): Boolean {
        val tf = fileOf(target)
        val tr = rankOf(target)
        // 兵：白兵从下往上攻击
        val pr = tr - by
        if (pr in 0..7) {
            for (df in intArrayOf(-1, 1)) {
                val f = tf + df
                if (f in 0..7 && board[sq(f, pr)] == PAWN * by) return true
            }
        }
        for (d in KNIGHT_D) {
            val f = tf + d[0]; val r = tr + d[1]
            if (f in 0..7 && r in 0..7 && board[sq(f, r)] == KNIGHT * by) return true
        }
        for (d in KING_D) {
            val f = tf + d[0]; val r = tr + d[1]
            if (f in 0..7 && r in 0..7 && board[sq(f, r)] == KING * by) return true
        }
        for (d in DIAG) {
            var f = tf + d[0]; var r = tr + d[1]
            while (f in 0..7 && r in 0..7) {
                val p = board[sq(f, r)]
                if (p != 0) {
                    if (p == BISHOP * by || p == QUEEN * by) return true
                    break
                }
                f += d[0]; r += d[1]
            }
        }
        for (d in ORTHO) {
            var f = tf + d[0]; var r = tr + d[1]
            while (f in 0..7 && r in 0..7) {
                val p = board[sq(f, r)]
                if (p != 0) {
                    if (p == ROOK * by || p == QUEEN * by) return true
                    break
                }
                f += d[0]; r += d[1]
            }
        }
        return false
    }

    fun inCheck(p: ChessPosition, color: Int = p.turn): Boolean {
        val k = kingSquare(p.board, color)
        return k < 0 || attacked(p.board, k, -color)
    }

    private fun pseudo(p: ChessPosition): List<ChessMove> {
        val out = ArrayList<ChessMove>(48)
        val b = p.board
        val us = p.turn
        for (from in 0 until 64) {
            val piece = b[from]
            if (piece == 0 || colorOf(piece) != us) continue
            val f0 = fileOf(from)
            val r0 = rankOf(from)
            when (typeOf(piece)) {
                PAWN -> {
                    val r1 = r0 + us
                    val lastRank = if (us == WHITE) 7 else 0
                    val startRank = if (us == WHITE) 1 else 6
                    fun addPawn(to: Int, captured: Int, flags: Int) {
                        if (rankOf(to) == lastRank) {
                            for (promo in intArrayOf(QUEEN, ROOK, BISHOP, KNIGHT)) out.add(ChessMove(from, to, piece, captured, promo, flags or ChessMove.PROMO))
                        } else out.add(ChessMove(from, to, piece, captured, 0, flags))
                    }
                    if (r1 in 0..7) {
                        val one = sq(f0, r1)
                        if (b[one] == 0) {
                            addPawn(one, 0, 0)
                            if (r0 == startRank) {
                                val two = sq(f0, r0 + 2 * us)
                                if (b[two] == 0) out.add(ChessMove(from, two, piece, 0, 0, ChessMove.DOUBLE))
                            }
                        }
                        for (df in intArrayOf(-1, 1)) {
                            val f = f0 + df
                            if (f !in 0..7) continue
                            val to = sq(f, r1)
                            val t = b[to]
                            if (t != 0 && colorOf(t) == -us) addPawn(to, t, 0)
                            else if (to == p.ep) out.add(ChessMove(from, to, piece, -us * PAWN, 0, ChessMove.EP))
                        }
                    }
                }
                KNIGHT, KING -> {
                    val dirs = if (typeOf(piece) == KNIGHT) KNIGHT_D else KING_D
                    for (d in dirs) {
                        val f = f0 + d[0]; val r = r0 + d[1]
                        if (f !in 0..7 || r !in 0..7) continue
                        val to = sq(f, r)
                        val t = b[to]
                        if (t == 0 || colorOf(t) == -us) out.add(ChessMove(from, to, piece, t, 0, 0))
                    }
                    if (typeOf(piece) == KING) castles(p, from, out)
                }
                else -> {
                    val dirs = when (typeOf(piece)) {
                        BISHOP -> DIAG
                        ROOK -> ORTHO
                        else -> DIAG + ORTHO
                    }
                    for (d in dirs) {
                        var f = f0 + d[0]; var r = r0 + d[1]
                        while (f in 0..7 && r in 0..7) {
                            val to = sq(f, r)
                            val t = b[to]
                            if (t == 0) out.add(ChessMove(from, to, piece, 0, 0, 0))
                            else {
                                if (colorOf(t) == -us) out.add(ChessMove(from, to, piece, t, 0, 0))
                                break
                            }
                            f += d[0]; r += d[1]
                        }
                    }
                }
            }
        }
        return out
    }

    private fun castles(p: ChessPosition, from: Int, out: MutableList<ChessMove>) {
        val us = p.turn
        val home = if (us == WHITE) 4 else 60
        if (from != home) return
        val b = p.board
        val kingSide = if (us == WHITE) WK else BK
        val queenSide = if (us == WHITE) WQ else BQ
        if (p.castling and (kingSide or queenSide) == 0) return
        if (attacked(b, home, -us)) return
        if (p.castling and kingSide != 0 && b[home + 1] == 0 && b[home + 2] == 0 && b[home + 3] == ROOK * us &&
            !attacked(b, home + 1, -us) && !attacked(b, home + 2, -us)
        ) out.add(ChessMove(home, home + 2, KING * us, 0, 0, ChessMove.CASTLE_K))
        if (p.castling and queenSide != 0 && b[home - 1] == 0 && b[home - 2] == 0 && b[home - 3] == 0 && b[home - 4] == ROOK * us &&
            !attacked(b, home - 1, -us) && !attacked(b, home - 2, -us)
        ) out.add(ChessMove(home, home - 2, KING * us, 0, 0, ChessMove.CASTLE_Q))
    }

    fun legalMoves(p: ChessPosition): List<ChessMove> =
        pseudo(p).filter { m -> !inCheck(play(p, m), p.turn) }

    fun play(p: ChessPosition, m: ChessMove): ChessPosition {
        val b = p.board.copyOf()
        val us = p.turn
        b[m.to] = if (m.promotion != 0) m.promotion * us else m.piece
        b[m.from] = 0
        if (m.flags and ChessMove.EP != 0) b[m.to - 8 * us] = 0
        if (m.flags and ChessMove.CASTLE_K != 0) { b[m.from + 1] = b[m.from + 3]; b[m.from + 3] = 0 }
        if (m.flags and ChessMove.CASTLE_Q != 0) { b[m.from - 1] = b[m.from - 4]; b[m.from - 4] = 0 }
        var castling = p.castling
        if (typeOf(m.piece) == KING) castling = castling and if (us == WHITE) (WK or WQ).inv() else (BK or BQ).inv()
        fun touch(s: Int) {
            when (s) {
                0 -> castling = castling and WQ.inv()
                7 -> castling = castling and WK.inv()
                56 -> castling = castling and BQ.inv()
                63 -> castling = castling and BK.inv()
            }
        }
        touch(m.from); touch(m.to)
        val ep = if (m.flags and ChessMove.DOUBLE != 0) (m.from + m.to) / 2 else -1
        val half = if (typeOf(m.piece) == PAWN || m.captured != 0) 0 else p.halfmove + 1
        val full = p.fullmove + if (us == BLACK) 1 else 0
        return ChessPosition(b, -us, castling, ep, half, full)
    }

    fun findMove(p: ChessPosition, from: Int, to: Int, promotion: Int = 0): ChessMove? {
        val candidates = legalMoves(p).filter { it.from == from && it.to == to }
        if (candidates.isEmpty()) return null
        return candidates.firstOrNull { it.promotion == (if (promotion == 0 && candidates[0].promotion != 0) QUEEN else promotion) }
            ?: candidates.first()
    }

    fun parseUci(p: ChessPosition, uci: String): ChessMove? {
        if (uci.length !in 4..5) return null
        val from = parseSquare(uci.substring(0, 2))
        val to = parseSquare(uci.substring(2, 4))
        if (from < 0 || to < 0) return null
        val promo = if (uci.length == 5) LETTERS.indexOf(uci[4]) else 0
        val m = legalMoves(p).firstOrNull { it.from == from && it.to == to && it.promotion == promo }
        return m
    }

    /** 标准代数记谱（SAN），与 chess.js 输出一致 */
    fun san(p: ChessPosition, m: ChessMove): String {
        val sb = StringBuilder()
        when {
            m.flags and ChessMove.CASTLE_K != 0 -> sb.append("O-O")
            m.flags and ChessMove.CASTLE_Q != 0 -> sb.append("O-O-O")
            typeOf(m.piece) == PAWN -> {
                if (m.captured != 0) sb.append(FILES[fileOf(m.from)]).append('x')
                sb.append(name(m.to))
                if (m.promotion != 0) sb.append('=').append(LETTERS[m.promotion].uppercaseChar())
            }
            else -> {
                sb.append(LETTERS[typeOf(m.piece)].uppercaseChar())
                val others = legalMoves(p).filter { it.piece == m.piece && it.to == m.to && it.from != m.from }
                if (others.isNotEmpty()) {
                    val sameFile = others.any { fileOf(it.from) == fileOf(m.from) }
                    val sameRank = others.any { rankOf(it.from) == rankOf(m.from) }
                    when {
                        !sameFile -> sb.append(FILES[fileOf(m.from)])
                        !sameRank -> sb.append(rankOf(m.from) + 1)
                        else -> sb.append(name(m.from))
                    }
                }
                if (m.captured != 0) sb.append('x')
                sb.append(name(m.to))
            }
        }
        val next = play(p, m)
        if (inCheck(next)) sb.append(if (legalMoves(next).isEmpty()) '#' else '+')
        return sb.toString()
    }

    /** 重复局面判断用的局面键（不含步数） */
    fun key(p: ChessPosition): String = toFen(p).split(' ').take(4).joinToString(" ")

    fun insufficientMaterial(p: ChessPosition): Boolean {
        var knights = 0
        val bishopColors = HashSet<Int>()
        var bishops = 0
        for (i in 0 until 64) {
            val t = typeOf(p.board[i])
            when (t) {
                0, KING -> {}
                KNIGHT -> knights++
                BISHOP -> { bishops++; bishopColors.add((fileOf(i) + rankOf(i)) % 2) }
                else -> return false
            }
        }
        if (knights + bishops == 0) return true
        if (knights + bishops == 1) return true
        if (knights == 0 && bishopColors.size == 1) return true
        return false
    }

    /** 终局：null 表示继续 */
    fun outcome(p: ChessPosition, keys: List<String>): ChessOutcome? {
        if (legalMoves(p).isEmpty()) {
            return if (inCheck(p)) ChessOutcome(-p.turn, "checkmate") else ChessOutcome(0, "stalemate")
        }
        if (insufficientMaterial(p)) return ChessOutcome(0, "insufficient")
        val k = key(p)
        if (keys.count { it == k } >= 3) return ChessOutcome(0, "repetition")
        if (p.halfmove >= 100) return ChessOutcome(0, "fifty-move")
        return null
    }

    /** 从起始局面重放 UCI 着法 */
    fun replay(moves: List<String>, startFen: String = START_FEN): ChessReplay {
        var p = parseFen(startFen)
        val keys = arrayListOf(key(p))
        val played = ArrayList<ChessMove>()
        val sans = ArrayList<String>()
        for (uci in moves) {
            val m = parseUci(p, uci) ?: throw IllegalArgumentException("illegal move $uci")
            sans.add(san(p, m))
            p = play(p, m)
            keys.add(key(p))
            played.add(m)
        }
        return ChessReplay(p, played, sans, keys)
    }
}

class ChessPosition(
    val board: IntArray,
    val turn: Int,
    val castling: Int,
    val ep: Int,
    val halfmove: Int,
    val fullmove: Int,
) {
    operator fun get(sq: Int) = board[sq]
}

data class ChessMove(
    val from: Int,
    val to: Int,
    val piece: Int,
    val captured: Int,
    /** 升变成的棋子类型（2..5），0 表示不升变 */
    val promotion: Int,
    val flags: Int,
) {
    val uci: String
        get() = Ch.name(from) + Ch.name(to) + if (promotion != 0) " pnbrqk"[promotion].toString() else ""

    companion object {
        const val DOUBLE = 1
        const val EP = 2
        const val CASTLE_K = 4
        const val CASTLE_Q = 8
        const val PROMO = 16
    }
}

/** winner：1 白胜，-1 黑胜，0 和棋 */
data class ChessOutcome(val winner: Int, val reason: String)

class ChessReplay(
    val position: ChessPosition,
    val moves: List<ChessMove>,
    val sans: List<String>,
    val keys: List<String>,
)
