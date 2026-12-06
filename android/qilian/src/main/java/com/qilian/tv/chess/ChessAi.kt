package com.qilian.tv.chess

import kotlin.random.Random

/** 国际象棋 AI 档位（与网页版 CHESS_LEVELS 一致） */
data class ChessLevel(val id: Int, val name: String, val hint: String, val skill: Int, val depth: Int, val movetime: Int)

val CHESS_LEVELS = listOf(
    ChessLevel(0, "入门", "会送子，适合刚学走法", 0, 1, 120),
    ChessLevel(1, "业余", "懂基本战术", 4, 4, 250),
    ChessLevel(2, "进阶", "俱乐部水平", 10, 9, 600),
    ChessLevel(3, "大师", "全力计算", 20, 18, 1500),
)

fun chessLevel(id: Int) = CHESS_LEVELS.getOrElse(id) { CHESS_LEVELS[1] }

/**
 * 纯 Kotlin 的备用 AI：系统网页组件跑不动 Stockfish 时用。
 * Alpha-Beta + 静态搜索 + 子力位置表，按时间限制迭代加深。棋力约等于业余水平。
 */
object ChessAi {
    private val VALUE = intArrayOf(0, 100, 320, 330, 500, 900, 0)

    // 位置表（白方视角，a8..h8 在前，与常见 PST 写法一致）
    private val PST = arrayOf(
        intArrayOf(),
        intArrayOf( // 兵
            0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10, 5, 5, 10, 25, 25, 10, 5, 5,
            0, 0, 0, 20, 20, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5, 5, 10, 10, -20, -20, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0,
        ),
        intArrayOf( // 马
            -50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 10, 15, 15, 10, 0, -30, -30, 5, 15, 20, 20, 15, 5, -30,
            -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5, -30, -40, -20, 0, 5, 5, 0, -20, -40, -50, -40, -30, -30, -30, -30, -40, -50,
        ),
        intArrayOf( // 象
            -20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 10, 10, 5, 0, -10, -10, 5, 5, 10, 10, 5, 5, -10,
            -10, 0, 10, 10, 10, 10, 0, -10, -10, 10, 10, 10, 10, 10, 10, -10, -10, 5, 0, 0, 0, 0, 5, -10, -20, -10, -10, -10, -10, -10, -10, -20,
        ),
        intArrayOf( // 车
            0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5,
            -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 5, 5, 0, 0, 0,
        ),
        intArrayOf( // 后
            -20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 5, 5, 5, 0, -10, -5, 0, 5, 5, 5, 5, 0, -5,
            0, 0, 5, 5, 5, 5, 0, -5, -10, 5, 5, 5, 5, 5, 0, -10, -10, 0, 5, 0, 0, 0, 0, -10, -20, -10, -10, -5, -5, -10, -10, -20,
        ),
        intArrayOf( // 王（中局）
            -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30,
            -30, -40, -40, -50, -50, -40, -40, -30, -20, -30, -30, -40, -40, -30, -30, -20, -10, -20, -20, -20, -20, -20, -20, -10,
            20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0, 10, 30, 20,
        ),
    )

    /** sq: a1=0 … h8=63；表按 a8 在前 */
    private fun pst(type: Int, sq: Int, color: Int): Int {
        val file = Ch.fileOf(sq)
        val rank = Ch.rankOf(sq)
        val row = if (color == Ch.WHITE) 7 - rank else rank
        return PST[type][row * 8 + file]
    }

    /** 走子方视角的评估 */
    fun evaluate(p: ChessPosition): Int {
        var score = 0
        for (sq in 0 until 64) {
            val piece = p.board[sq]
            if (piece == 0) continue
            val type = Ch.typeOf(piece)
            val color = Ch.colorOf(piece)
            score += color * (VALUE[type] + pst(type, sq, color))
        }
        return score * p.turn
    }

    private class Stop : RuntimeException()

    private var deadline = 0L
    private var nodes = 0

    private fun ordered(p: ChessPosition, moves: List<ChessMove>, first: ChessMove?): List<ChessMove> =
        moves.sortedByDescending { m ->
            when {
                m == first -> 100_000
                m.captured != 0 -> 10 * VALUE[Ch.typeOf(m.captured)] - VALUE[Ch.typeOf(m.piece)] + 1000
                m.promotion != 0 -> 900
                else -> 0
            }
        }

    private fun quiesce(p: ChessPosition, alphaIn: Int, beta: Int, ply: Int): Int {
        if (++nodes and 1023 == 0 && System.currentTimeMillis() > deadline) throw Stop()
        val stand = evaluate(p)
        if (stand >= beta) return beta
        var alpha = maxOf(alphaIn, stand)
        if (ply > 6) return alpha
        for (m in ordered(p, Ch.legalMoves(p).filter { it.captured != 0 || it.promotion != 0 }, null)) {
            val score = -quiesce(Ch.play(p, m), -beta, -alpha, ply + 1)
            if (score >= beta) return beta
            if (score > alpha) alpha = score
        }
        return alpha
    }

    private fun search(p: ChessPosition, depth: Int, alphaIn: Int, beta: Int, ply: Int): Int {
        if (++nodes and 1023 == 0 && System.currentTimeMillis() > deadline) throw Stop()
        val moves = Ch.legalMoves(p)
        if (moves.isEmpty()) return if (Ch.inCheck(p)) -100_000 + ply else 0
        if (p.halfmove >= 100) return 0
        if (depth <= 0) return quiesce(p, alphaIn, beta, 0)
        var alpha = alphaIn
        for (m in ordered(p, moves, null)) {
            val score = -search(Ch.play(p, m), depth - 1, -beta, -alpha, ply + 1)
            if (score >= beta) return beta
            if (score > alpha) alpha = score
        }
        return alpha
    }

    /** 算一步，返回 UCI 着法 */
    fun bestMove(p: ChessPosition, level: Int, random: Random = Random.Default): String? {
        val moves = Ch.legalMoves(p)
        if (moves.isEmpty()) return null
        // 入门：常常随手走
        if (level <= 0 && random.nextFloat() < 0.35f) return moves.random(random).uci
        val (maxDepth, budget) = when (level) {
            0 -> 1 to 150L
            1 -> 2 to 400L
            2 -> 4 to 1200L
            else -> 6 to 2500L
        }
        deadline = System.currentTimeMillis() + budget
        nodes = 0
        var best = ordered(p, moves, null).first()
        try {
            for (depth in 1..maxDepth) {
                var alpha = -1_000_000
                var depthBest = best
                for (m in ordered(p, moves, best)) {
                    val score = -search(Ch.play(p, m), depth - 1, -1_000_000, -alpha, 1)
                    if (score > alpha) {
                        alpha = score
                        depthBest = m
                    }
                }
                best = depthBest
            }
        } catch (_: Stop) {
            // 时间到，用上一层的结果
        }
        return best.uci
    }
}
