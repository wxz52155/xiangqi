package com.qilian.tv.ui.board

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.focusable
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.FilterQuality
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.res.imageResource
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.drawText
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.sp
import com.qilian.tv.R
import com.qilian.tv.chess.Ch
import com.qilian.tv.game.ChessMarks
import com.qilian.tv.ui.Palette
import kotlin.math.min
import kotlin.math.roundToInt

private val LIGHT = Color(0xFFF1E1C1)
private val DARK = Color(0xFFC49A6C)

/** 12 张棋子图（lichess cburnett，CC BY-SA 3.0），按 [Ch] 的棋子编号取 */
@Composable
fun rememberChessPieces(): Map<Int, ImageBitmap> {
    val ids = mapOf(
        Ch.KING to (R.drawable.chess_wk to R.drawable.chess_bk),
        Ch.QUEEN to (R.drawable.chess_wq to R.drawable.chess_bq),
        Ch.ROOK to (R.drawable.chess_wr to R.drawable.chess_br),
        Ch.BISHOP to (R.drawable.chess_wb to R.drawable.chess_bb),
        Ch.KNIGHT to (R.drawable.chess_wn to R.drawable.chess_bn),
        Ch.PAWN to (R.drawable.chess_wp to R.drawable.chess_bp),
    )
    val map = HashMap<Int, ImageBitmap>()
    for ((type, pair) in ids) {
        map[type] = ImageBitmap.imageResource(pair.first)
        map[-type] = ImageBitmap.imageResource(pair.second)
    }
    return map
}

/**
 * 国际象棋棋盘。方向键移动金色光标、OK 选子 / 落子；触屏直接点格子。
 * [flipped] 为 true 时黑方在下；[faceToFace] 时黑子倒过来画（面对面坐时朝向对面的人）。
 */
@Composable
fun ChessBoard(
    board: IntArray,
    modifier: Modifier = Modifier,
    flipped: Boolean = false,
    marks: ChessMarks = ChessMarks(),
    interactive: Boolean = true,
    focusRequester: FocusRequester = remember { FocusRequester() },
    faceToFace: Boolean = false,
    onSquare: (Int) -> Unit = {},
) {
    val pieces = rememberChessPieces()
    val measurer = rememberTextMeasurer(cacheSize = 24)
    var focused by remember { mutableStateOf(false) }
    var cursor by remember { mutableIntStateOf(if (flipped) Ch.sq(4, 6) else Ch.sq(4, 1)) }

    val moveAnim = remember { Animatable(1f) }
    val animKey = "${marks.lastFrom}-${marks.lastTo}"
    var lastKey by remember { mutableStateOf(animKey) }
    LaunchedEffect(animKey) {
        if (animKey != lastKey && marks.lastFrom != null && marks.lastTo != null) {
            moveAnim.snapTo(0f)
            moveAnim.animateTo(1f, tween(220, easing = FastOutSlowInEasing))
        }
        lastKey = animKey
    }
    val pulse by rememberInfiniteTransition(label = "pulse").animateFloat(
        0f, 1f, infiniteRepeatable(tween(1000), RepeatMode.Reverse), label = "pulse",
    )

    /** 格子 → 显示的列、行（行 0 在上） */
    fun displayOf(sq: Int): Pair<Int, Int> {
        val f = Ch.fileOf(sq)
        val r = Ch.rankOf(sq)
        return if (flipped) (7 - f) to r else f to (7 - r)
    }

    fun squareOf(col: Int, row: Int) = if (flipped) Ch.sq(7 - col, row) else Ch.sq(col, 7 - row)

    val currentOnSquare by rememberUpdatedState(onSquare)
    val currentFlipped by rememberUpdatedState(flipped)
    val touch = if (interactive) {
        Modifier.pointerInput(Unit) {
            detectTapGestures { tap ->
                val cell = min(size.width, size.height) / 8f
                val ox = (size.width - cell * 8f) / 2f
                val oy = (size.height - cell * 8f) / 2f
                val col = ((tap.x - ox) / cell).toInt()
                val row = ((tap.y - oy) / cell).toInt()
                if (col in 0..7 && row in 0..7) {
                    val sq = if (currentFlipped) Ch.sq(7 - col, row) else Ch.sq(col, 7 - row)
                    cursor = sq
                    currentOnSquare(sq)
                }
            }
        }
    } else Modifier

    val keys = if (interactive) {
        Modifier
            .onKeyEvent { e ->
                if (e.type != KeyEventType.KeyDown) return@onKeyEvent false
                val (c, r) = displayOf(cursor)
                when (e.key) {
                    Key.DirectionLeft -> if (c > 0) { cursor = squareOf(c - 1, r); true } else false
                    Key.DirectionRight -> if (c < 7) { cursor = squareOf(c + 1, r); true } else false
                    Key.DirectionUp -> if (r > 0) { cursor = squareOf(c, r - 1); true } else false
                    Key.DirectionDown -> if (r < 7) { cursor = squareOf(c, r + 1); true } else false
                    Key.DirectionCenter, Key.Enter, Key.NumPadEnter -> { onSquare(cursor); true }
                    else -> false
                }
            }
            .onFocusChanged { focused = it.isFocused }
            .focusRequester(focusRequester)
            .focusable()
    } else Modifier

    Canvas(modifier.aspectRatio(1f).then(touch).then(keys)) {
        val cell = min(size.width, size.height) / 8f
        val origin = Offset((size.width - cell * 8f) / 2f, (size.height - cell * 8f) / 2f)
        fun topLeft(col: Int, row: Int) = Offset(origin.x + col * cell, origin.y + row * cell)
        fun center(sq: Int): Offset {
            val (c, r) = displayOf(sq)
            return topLeft(c, r) + Offset(cell / 2f, cell / 2f)
        }

        // 外框
        drawRoundRect(
            Palette.GoldDeep,
            origin - Offset(cell * 0.08f, cell * 0.08f),
            Size(cell * 8.16f, cell * 8.16f),
            CornerRadius(cell * 0.12f),
        )
        for (row in 0..7) for (col in 0..7) {
            drawRect(if ((row + col) % 2 == 0) LIGHT else DARK, topLeft(col, row), Size(cell, cell))
        }

        // 坐标
        val labelStyle = TextStyle(fontSize = (cell * 0.16f / density).sp, fontWeight = FontWeight.Bold)
        for (i in 0..7) {
            val fileLabel = "abcdefgh"[if (flipped) 7 - i else i].toString()
            val rankLabel = (if (flipped) i + 1 else 8 - i).toString()
            val fileColor = if ((7 + i) % 2 == 0) DARK else LIGHT
            val rankColor = if (i % 2 == 0) DARK else LIGHT
            drawText(measurer, fileLabel, topLeft(i, 7) + Offset(cell * 0.80f, cell * 0.72f), labelStyle.copy(color = fileColor))
            drawText(measurer, rankLabel, topLeft(0, i) + Offset(cell * 0.06f, cell * 0.02f), labelStyle.copy(color = rankColor))
        }

        // 上一步
        listOfNotNull(marks.lastFrom, marks.lastTo).forEach { sq ->
            val (c, r) = displayOf(sq)
            drawRect(Color(0x66F2C94C), topLeft(c, r), Size(cell, cell))
        }
        // 选中
        marks.selected?.let { sq ->
            val (c, r) = displayOf(sq)
            drawRect(Color(0x8836A269), topLeft(c, r), Size(cell, cell))
        }
        // 将军 / 将死
        marks.checkSquare?.let { sq ->
            val ctr = center(sq)
            val rad = cell * (0.62f + 0.06f * pulse)
            drawCircle(
                Brush.radialGradient(listOf(Palette.Cinnabar.copy(alpha = if (marks.mate) 0.95f else 0.8f), Color.Transparent), ctr, rad),
                rad,
                ctr,
            )
        }

        // 棋子
        val animating = moveAnim.value < 1f && marks.lastFrom != null && marks.lastTo != null
        for (sq in 0 until 64) {
            val piece = board[sq]
            if (piece == 0) continue
            if (animating && sq == marks.lastTo) continue
            drawPiece(pieces[piece], center(sq), cell, upsideDown = faceToFace && piece < 0)
        }
        if (animating) {
            val to = marks.lastTo!!
            val piece = board[to]
            if (piece != 0) {
                val a = center(marks.lastFrom!!)
                val b = center(to)
                val t = moveAnim.value
                drawPiece(pieces[piece], Offset(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t), cell, upsideDown = faceToFace && piece < 0)
            }
        }

        // 可走位置
        marks.targets.forEach { sq ->
            val ctr = center(sq)
            if (board[sq] != 0) {
                drawCircle(Color(0xAA2E7D4F), cell * 0.46f, ctr, style = Stroke(cell * 0.07f))
            } else {
                drawCircle(Color(0x992E7D4F), cell * 0.15f, ctr)
            }
        }

        // 遥控器光标
        if (interactive && focused) {
            val (c, r) = displayOf(cursor)
            drawRoundRect(
                Palette.Gold,
                topLeft(c, r) + Offset(cell * 0.04f, cell * 0.04f),
                Size(cell * 0.92f, cell * 0.92f),
                CornerRadius(cell * 0.1f),
                style = Stroke(cell * 0.07f),
            )
        }
    }
}

private fun DrawScope.drawPiece(image: ImageBitmap?, center: Offset, cell: Float, upsideDown: Boolean) {
    image ?: return
    val s = (cell * 0.92f).roundToInt()
    val topLeft = IntOffset((center.x - s / 2f).roundToInt(), (center.y - s / 2f).roundToInt())
    if (upsideDown) {
        rotate(180f, center) {
            drawImage(image, srcSize = IntSize(image.width, image.height), dstOffset = topLeft, dstSize = IntSize(s, s), filterQuality = FilterQuality.High)
        }
    } else {
        drawImage(image, srcSize = IntSize(image.width, image.height), dstOffset = topLeft, dstSize = IntSize(s, s), filterQuality = FilterQuality.High)
    }
}

/** 小号棋盘（棋谱卡片、首页装饰） */
@Composable
fun MiniChessBoard(board: IntArray, modifier: Modifier = Modifier, flipped: Boolean = false) {
    ChessBoard(board, modifier, flipped = flipped, interactive = false)
}
