package com.qilian.tv

import com.qilian.tv.chess.Ch
import com.qilian.tv.chess.ChessPosition
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class ChessRulesTest {
    private fun perft(p: ChessPosition, depth: Int): Long {
        if (depth == 0) return 1
        var n = 0L
        for (m in Ch.legalMoves(p)) n += perft(Ch.play(p, m), depth - 1)
        return n
    }

    @Test
    fun perftStandardPositions() {
        assertEquals(8902L, perft(Ch.initial(), 3))
        // Kiwipete：易位、过路兵、升变都在里面
        assertEquals(2039L, perft(Ch.parseFen("r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1"), 2))
        assertEquals(2812L, perft(Ch.parseFen("8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1"), 3))
        assertEquals(9467L, perft(Ch.parseFen("r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1"), 3))
        assertEquals(1486L, perft(Ch.parseFen("rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8"), 2))
    }

    @Test
    fun sanMatchesChessJs() {
        assertEquals(listOf("f3", "e5", "g4", "Qh4#"), Ch.replay(listOf("f2f3", "e7e5", "g2g4", "d8h4")).sans)
        assertEquals(listOf("Nf3", "Nf6", "Nc3", "Nc6", "Nb5", "Nb4", "Nbd4"), Ch.replay(listOf("g1f3", "g8f6", "b1c3", "b8c6", "c3b5", "c6b4", "b5d4")).sans)
        assertEquals(listOf("e4", "d5", "exd5", "c5", "dxc6"), Ch.replay(listOf("e2e4", "d7d5", "e4d5", "c7c5", "d5c6")).sans)
        val promo = Ch.parseFen("8/P7/8/8/8/8/8/k6K w - - 0 1")
        assertEquals("a8=Q+", Ch.san(promo, Ch.parseUci(promo, "a7a8q")!!))
        val castle = Ch.parseFen("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1")
        assertEquals("O-O", Ch.san(castle, Ch.parseUci(castle, "e1g1")!!))
        assertEquals("O-O-O", Ch.san(castle, Ch.parseUci(castle, "e1c1")!!))
    }

    @Test
    fun outcomes() {
        val mate = Ch.replay(listOf("f2f3", "e7e5", "g2g4", "d8h4"))
        assertEquals(-1, Ch.outcome(mate.position, mate.keys)!!.winner)
        assertEquals("stalemate", Ch.outcome(Ch.parseFen("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1"), emptyList())!!.reason)
        assertEquals("insufficient", Ch.outcome(Ch.parseFen("7k/8/6K1/8/8/8/8/8 b - - 0 1"), emptyList())!!.reason)
        assertNull(Ch.outcome(Ch.initial(), emptyList()))
        val loop = Ch.replay(listOf("g1f3", "g8f6", "f3g1", "f6g8", "g1f3", "g8f6", "f3g1", "f6g8"))
        assertEquals("repetition", Ch.outcome(loop.position, loop.keys)!!.reason)
    }
}
