package com.qilian.tv

import com.qilian.tv.online.Online
import com.qilian.tv.online.OnlineGame
import com.qilian.tv.online.OnlineResult
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** 联机快照必须和网页版 lib/onlineGame.ts 的 JSON 完全互通 */
class OnlineGameTest {
    @Test
    fun parsesWebXiangqiSnapshot() {
        // 网页版发来的快照：旧版本没有 variant 字段
        val web = """{"startFen":"rnbakabnr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RNBAKABNR w - - 0 1","hostColor":"r",
            "moves":["h2e2","h9g7"],"notations":["炮二平五","马8进7"],"seq":2,"round":1,"result":null}"""
        val game = OnlineGame.parse(JSONObject(web))
        assertNotNull(game)
        assertFalse(game!!.isChess)
        assertEquals("r", Online.turnOf(game))
        val played = Online.play(game, "e2e6")
        assertNotNull("炮五进四吃中卒", played)
        assertEquals(3, played!!.game.seq)
        assertEquals(3, played.game.moves.size)
        // 不带 variant 字段发回去，网页版按中国象棋处理
        val json = played.game.toJson()
        assertFalse(json.has("variant"))
        assertTrue(json.isNull("result"))
    }

    @Test
    fun xiangqiNotationMatchesWeb() {
        val g = OnlineGame.new("r")
        val a = Online.play(g, "h2e2")!!
        val b = Online.play(a.game, "h9g7")!!
        assertEquals(listOf("炮二平五", "马8进7"), b.game.notations)
    }

    @Test
    fun rejectsBadSnapshots() {
        assertNull(OnlineGame.parse(JSONObject("""{"startFen":"x","hostColor":"g","moves":[],"notations":[],"seq":0,"round":1}""")))
        val illegal = """{"variant":"chess","startFen":"startpos","hostColor":"r","moves":["e2e5"],"notations":["e5"],"seq":1,"round":1,"result":null}"""
        assertNull(OnlineGame.parse(JSONObject(illegal)))
    }

    @Test
    fun chessFoolsMateMatchesWebResult() {
        var g = OnlineGame.new("b", variant = OnlineGame.CHESS)
        for (uci in listOf("f2f3", "e7e5", "g2g4", "d8h4")) g = Online.play(g, uci)!!.game
        assertEquals(listOf("f3", "e5", "g4", "Qh4#"), g.notations)
        assertEquals(OnlineResult("b", "checkmate"), g.result)
        val json = g.toJson()
        assertEquals("chess", json.getString("variant"))
        assertEquals("startpos", json.getString("startFen"))
        assertEquals("b", json.getJSONObject("result").getString("winner"))
        // 往返
        assertEquals(g, OnlineGame.parse(JSONObject(json.toString())))
        assertNull("终局后不能再走", Online.play(g, "a2a3"))
    }

    @Test
    fun chessPromotionUsesLowercaseSuffix() {
        val web = """{"variant":"chess","startFen":"startpos","hostColor":"r","moves":[],"notations":[],"seq":0,"round":1,"result":null}"""
        var g = OnlineGame.parse(JSONObject(web))!!
        for (uci in listOf("a2a4", "b7b5", "a4b5", "a7a6", "b5a6", "c8b7", "a6b7", "g8f6")) g = Online.play(g, uci)!!.game
        val promo = Online.play(g, "b7a8q")!!
        assertEquals("b7a8q", promo.game.moves.last())
        assertTrue(promo.game.notations.last().startsWith("bxa8=Q"))
    }

    @Test
    fun undoMergeRematch() {
        var g = OnlineGame.new("r")
        g = Online.play(g, "h2e2")!!.game
        // 红方刚走完，红方请求悔棋：撤一步
        assertEquals(1, Online.undoCount(g, "r"))
        // 黑方请求（轮到黑方）：需要两步，但只有一步
        assertEquals(0, Online.undoCount(g, "b"))
        val back = Online.takeBack(g, 1)
        assertEquals(0, back.moves.size)
        assertEquals(g.seq + 1, back.seq)

        val older = g.copy(seq = 1)
        val newer = g.copy(seq = 5)
        assertEquals(newer, Online.merge(older, newer, iAmHost = true))
        val tieA = g.copy(seq = 3, round = 1)
        val tieB = g.copy(seq = 3, round = 2)
        assertEquals("同 seq 房主为准", tieA, Online.merge(tieA, tieB, iAmHost = true))
        assertEquals(tieB, Online.merge(tieA, tieB, iAmHost = false))

        val next = Online.rematch(g)
        assertEquals("b", next.hostColor)
        assertEquals(2, next.round)
        assertEquals(g.seq + 1, next.seq)
    }

    @Test
    fun resultTextMatchesWeb() {
        assertEquals("你赢了 · 绝杀", Online.resultText(OnlineResult("r", "checkmate"), "r", chess = false))
        assertEquals("你输了 · 将死", Online.resultText(OnlineResult("b", "checkmate"), "r", chess = true))
        assertEquals("对方认输，你赢了！", Online.resultText(OnlineResult("r", "resign"), "r", chess = false))
        assertEquals("和棋 · 双方同意和棋", Online.resultText(OnlineResult(null, "draw-agreed"), "b", chess = true))
    }
}
