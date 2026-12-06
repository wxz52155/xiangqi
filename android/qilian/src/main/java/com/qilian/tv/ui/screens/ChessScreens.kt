package com.qilian.tv.ui.screens

import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.focusable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.navigation.NavHostController
import androidx.tv.material3.Text
import com.qilian.tv.chess.CHESS_LEVELS
import com.qilian.tv.chess.Ch
import com.qilian.tv.chess.chessLevel
import com.qilian.tv.data.GameRecord
import com.qilian.tv.game.ChessGame
import com.qilian.tv.game.ChessMarks
import com.qilian.tv.ui.ConfirmDialog
import com.qilian.tv.ui.FocusCard
import com.qilian.tv.ui.LocalDeps
import com.qilian.tv.ui.Palette
import com.qilian.tv.ui.Panel
import com.qilian.tv.ui.Pill
import com.qilian.tv.ui.ProgressBar
import com.qilian.tv.ui.Routes
import com.qilian.tv.ui.ScreenTitle
import com.qilian.tv.ui.Seal
import com.qilian.tv.ui.SectionHeader
import com.qilian.tv.ui.Toast
import com.qilian.tv.ui.TvButton
import com.qilian.tv.ui.Type
import com.qilian.tv.ui.board.ChessBoard
import com.qilian.tv.ui.board.rememberChessPieces
import com.qilian.tv.ui.touchClick
import kotlinx.coroutines.delay

// ======================================================================== 国际象棋首页（开局设置 + 最近棋谱）

@Composable
fun ChessHomeScreen(nav: NavHostController) {
    val store = LocalDeps.current.store
    var mode by remember { mutableStateOf("ai") }
    var color by remember { mutableIntStateOf(store.chessColor) }
    var level by remember { mutableIntStateOf(store.chessLevel) }
    val current = remember(store.revision) { store.chessCurrent() }
    val records = remember(store.revision) { store.chessHistory().take(12) }
    val first = remember { FocusRequester() }
    LaunchedEffect(Unit) { runCatching { first.requestFocus() } }

    LazyColumn(
        Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 48.dp, end = 48.dp, top = 30.dp, bottom = 40.dp),
        verticalArrangement = Arrangement.spacedBy(20.dp),
    ) {
        item {
            Row {
                Column(Modifier.weight(1f)) {
                    ScreenTitle("国际象棋", "来一盘国际象棋", subtitle = "人机对弈用 Stockfish 引擎（四档），也能双人同屏或面对面。和网页版共用联机码，可以跨设备联机。")
                    Spacer(Modifier.height(20.dp))
                    Text("对手", style = Type.Label)
                    Spacer(Modifier.height(10.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(14.dp)) {
                        ChoiceCard("人机对弈", "四档引擎", "机", mode == "ai", Modifier.focusRequester(first), width = 162.dp) { mode = "ai" }
                        ChoiceCard("双人同屏", "轮流走子", "双", mode == "human", width = 162.dp) { mode = "human" }
                        ChoiceCard("面对面", "平板对坐", "对", mode == "face", width = 162.dp, sealColor = Palette.Jade) { mode = "face" }
                    }
                    Spacer(Modifier.height(18.dp))
                    Text("执子", style = Type.Label)
                    Spacer(Modifier.height(10.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(14.dp)) {
                        ChoiceCard("执白先行", "你先走", "白", color == Ch.WHITE, width = 200.dp, enabled = mode == "ai", sealColor = Palette.GoldSoft) { color = Ch.WHITE }
                        ChoiceCard("执黑后行", "AI 先走", "黑", color == Ch.BLACK, width = 200.dp, enabled = mode == "ai", sealColor = Palette.PieceBlack) { color = Ch.BLACK }
                    }
                    Spacer(Modifier.height(18.dp))
                    Text("难度", style = Type.Label)
                    Spacer(Modifier.height(10.dp))
                    CHESS_LEVELS.chunked(2).forEach { row ->
                        Row(horizontalArrangement = Arrangement.spacedBy(14.dp)) {
                            row.forEach { lv ->
                                ChoiceCard(
                                    lv.name,
                                    lv.hint,
                                    listOf("初", "业", "进", "大")[lv.id],
                                    level == lv.id,
                                    width = 200.dp,
                                    enabled = mode == "ai",
                                    sealColor = listOf(Palette.Jade, Palette.GoldDeep, Palette.Cinnabar, Palette.PieceBlack)[lv.id],
                                ) { level = lv.id }
                            }
                        }
                        Spacer(Modifier.height(10.dp))
                    }
                    Spacer(Modifier.height(12.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(14.dp)) {
                        TvButton(
                            "开始对局",
                            onClick = {
                                store.chessColor = color
                                store.chessLevel = level
                                nav.navigate(Routes.chessPlay(mode, if (mode == "ai") color else Ch.WHITE, level))
                            },
                            seal = "弈",
                            primary = true,
                        )
                        if (current != null) {
                            TvButton(
                                "继续上一盘 · 第 ${(current.moves.size + 2) / 2} 回合",
                                { nav.navigate(Routes.chessPlay(current.mode, current.userColor, current.level, resume = true)) },
                                seal = "续",
                            )
                        }
                    }
                }
                Spacer(Modifier.width(28.dp))
                Panel(Modifier.width(250.dp)) {
                    Text("这一局", style = Type.Label.copy(color = Palette.Gold))
                    Spacer(Modifier.height(12.dp))
                    ChessBoard(Ch.initial().board, Modifier.fillMaxWidth(), flipped = mode == "ai" && color == Ch.BLACK, interactive = false)
                    Spacer(Modifier.height(12.dp))
                    Text(
                        when (mode) {
                            "ai" -> "你执${if (color == Ch.WHITE) "白" else "黑"} · AI ${chessLevel(level).name}"
                            "face" -> "白方坐左侧、黑方坐右侧"
                            else -> "白方先走，两人轮流操作"
                        },
                        style = Type.BodyStrong,
                    )
                    Spacer(Modifier.height(6.dp))
                    Text("升变时会弹出选子；支持王车易位、吃过路兵、三次重复与五十回合判和。", style = Type.Small)
                }
            }
        }
        if (records.isNotEmpty()) {
            item {
                SectionHeader("国际象棋棋谱", trailing = "共 ${store.chessHistory().size} 局")
                Spacer(Modifier.height(12.dp))
                LazyRow(horizontalArrangement = Arrangement.spacedBy(16.dp)) {
                    items(records, key = { it.id }) { record ->
                        ChessRecordCard(record) { nav.navigate(Routes.chessReview(record.id)) }
                    }
                }
            }
        }
    }
}

@Composable
internal fun ChessRecordCard(record: GameRecord, onClick: () -> Unit) {
    val board = remember(record.id) { runCatching { Ch.replay(record.moves).position.board }.getOrDefault(Ch.initial().board) }
    FocusCard(onClick = onClick, modifier = Modifier.width(300.dp).height(150.dp), contentPadding = PaddingValues(14.dp)) {
        Row {
            ChessBoard(board, Modifier.height(122.dp), flipped = record.userColor == Ch.BLACK && record.mode != "human", interactive = false)
            Spacer(Modifier.width(14.dp))
            Column {
                Pill(
                    when (record.result) {
                        "win" -> "胜"; "loss" -> "负"; "draw" -> "和"; "white" -> "白胜"; "black" -> "黑胜"; else -> "未完"
                    },
                    color = when (record.result) { "win", "white" -> Palette.Cinnabar; "loss" -> Palette.Muted; else -> Palette.Gold },
                )
                Spacer(Modifier.height(8.dp))
                Text(chessModeLabel(record), style = Type.CardTitle)
                Spacer(Modifier.height(4.dp))
                Text("${record.moves.size} 步 · ${if (record.userColor == Ch.WHITE) "执白" else "执黑"}", style = Type.Small)
                Spacer(Modifier.weight(1f))
                Text(formatDate(record.endedAt), style = Type.Small)
            }
        }
    }
}

internal fun chessModeLabel(record: GameRecord) = when (record.mode) {
    "human" -> "双人同屏"
    "face" -> "面对面"
    "online" -> "联机对局"
    else -> "人机 · ${chessLevel(record.level).name}"
}

// ======================================================================== 对局

@Composable
fun ChessPlayScreen(nav: NavHostController, mode: String, color: Int, level: Int, resume: Boolean) {
    val deps = LocalDeps.current
    val scope = rememberCoroutineScope()
    val game = remember { ChessGame(scope, deps.store, deps.sounds, deps.bridge) }
    DisposableEffect(Unit) { onDispose { game.dispose() } }
    LaunchedEffect(Unit) {
        val saved = if (resume) deps.store.chessCurrent() else null
        if (saved == null || !game.resume(saved)) game.start(mode, color, level)
    }
    if (game.mode == "face") {
        ChessFaceLayout(game, onExit = { nav.popBackStack() })
    } else {
        ChessLayout(game, onExit = { nav.popBackStack() }, onReview = { nav.navigate(Routes.chessReview(it)) })
    }
    game.promotion?.let { PromotionDialog(game.position.turn) { game.choosePromotion(it) } }
}

@Composable
internal fun ChessLayout(game: ChessGame, onExit: () -> Unit, onReview: (String) -> Unit) {
    val store = LocalDeps.current.store
    val boardFocus = remember { FocusRequester() }
    var confirm by remember { mutableStateOf<String?>(null) }
    LaunchedEffect(Unit) { runCatching { boardFocus.requestFocus() } }
    BackHandler(enabled = game.selected != null) { game.clearSelection() }

    Row(Modifier.fillMaxSize().padding(horizontal = 36.dp, vertical = 22.dp)) {
        Box(Modifier.fillMaxHeight().weight(1f), contentAlignment = Alignment.Center) {
            ChessBoard(
                board = game.position.board,
                flipped = game.flipped,
                marks = game.marks(store.settings.showLegalMoves),
                focusRequester = boardFocus,
                modifier = Modifier.fillMaxHeight(),
                onSquare = { game.onSquare(it) },
            )
            Column(Modifier.align(Alignment.TopCenter).padding(top = 14.dp)) {
                AnimatedVisibility(game.message != null, enter = fadeIn(), exit = fadeOut()) { Toast(game.message ?: "") }
            }
            if (game.finished) {
                ResultCard(
                    title = game.resultTitle(),
                    detail = game.resultDetail(),
                    win = game.resultTitle() == "你赢了" || (!game.isAi && game.resultTitle() != "和棋"),
                    onAgain = { game.restart(); runCatching { boardFocus.requestFocus() } },
                    onReview = { store.chessHistory().firstOrNull()?.let { onReview(it.id) } },
                    onExit = onExit,
                )
            }
        }
        Spacer(Modifier.width(28.dp))
        Column(Modifier.width(360.dp).fillMaxHeight(), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Seal(if (game.isAi) "弈" else "双", size = 30.dp)
                Spacer(Modifier.width(10.dp))
                Text(if (game.isAi) "国际象棋 · ${chessLevel(game.level).name}" else "国际象棋 · 双人同屏", style = Type.Title)
            }
            Panel(padding = 16.dp) {
                val top = if (game.flipped) Ch.WHITE else Ch.BLACK
                ChessPlayerRow(game, top)
                Box(Modifier.padding(vertical = 10.dp).fillMaxWidth().height(1.dp).background(Palette.InkLine))
                ChessPlayerRow(game, -top)
                Spacer(Modifier.height(12.dp))
                val inCheck = !game.finished && Ch.inCheck(game.position)
                val text = when {
                    game.finished -> "${game.resultTitle()} · ${game.resultDetail()}"
                    game.thinking -> "AI 思考中…"
                    !game.isAi -> if (game.position.turn == Ch.WHITE) "轮到白方走" else "轮到黑方走"
                    game.isUserTurn -> if (game.selected != null) "选择落点（绿点为可走位置）" else "轮到你走 · 先选子，再选格子"
                    else -> "等待 AI"
                }
                Box(
                    Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp))
                        .background(if (inCheck) Palette.Cinnabar.copy(alpha = 0.22f) else Palette.Night.copy(alpha = 0.5f))
                        .padding(horizontal = 14.dp, vertical = 10.dp),
                ) {
                    Text(if (inCheck) "将军！$text" else text, style = Type.BodyStrong.copy(color = if (inCheck) Palette.Ivory else Palette.GoldSoft), maxLines = 1)
                }
            }
            NotationPanel(game.plies.map { it.san }, Modifier.weight(1f))
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                TvButton("悔棋", { game.undo() }, Modifier.weight(1f), seal = "悔", enabled = game.canUndo && !game.finished, compact = true)
                TvButton(if (game.isAi) "换边" else "翻转", { game.switchSide() }, Modifier.weight(1f), seal = "换", enabled = !game.finished && !game.thinking, compact = true)
                if (game.isAi) {
                    TvButton("新局", { confirm = "new" }, Modifier.weight(1f), seal = "新", compact = true)
                } else {
                    TvButton("和棋", { confirm = "draw" }, Modifier.weight(1f), seal = "和", enabled = !game.finished, compact = true)
                }
            }
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                TvButton("认输", { confirm = "resign" }, Modifier.weight(1f), seal = "降", danger = true, enabled = !game.finished, compact = true)
                TvButton("退出", onExit, Modifier.weight(1f), seal = "退", compact = true)
            }
        }
    }

    when (confirm) {
        "new" -> ConfirmDialog(
            title = "开始新的一局？",
            message = if (game.finished || game.plies.isEmpty()) "按当前设置重新摆棋。" else "当前这盘棋会被放弃（不计入棋谱）。",
            confirmText = "开新局",
            danger = false,
            onConfirm = { confirm = null; game.restart() },
            onDismiss = { confirm = null },
        )
        "draw" -> ConfirmDialog(
            title = "双方同意和棋？",
            message = "本局记为和棋并保存到棋谱。",
            confirmText = "和棋",
            danger = false,
            onConfirm = { confirm = null; game.agreeDraw() },
            onDismiss = { confirm = null },
        )
        "resign" -> ConfirmDialog(
            title = "确认认输？",
            message = if (game.isAi) "认输后本局判 AI 获胜，并保存到棋谱。" else "当前走子方（${if (game.position.turn == Ch.WHITE) "白方" else "黑方"}）认输。",
            confirmText = "认输",
            onConfirm = { confirm = null; game.resign() },
            onDismiss = { confirm = null },
        )
    }
}

@Composable
private fun ChessPlayerRow(game: ChessGame, color: Int) {
    val isAi = game.isAi && color != game.userColor
    val active = !game.finished && game.position.turn == color
    Row(verticalAlignment = Alignment.CenterVertically) {
        ChessDisc(color, 36.dp)
        Spacer(Modifier.width(12.dp))
        Column(Modifier.weight(1f)) {
            Text(
                when {
                    isAi -> "AI · ${chessLevel(game.level).name}"
                    game.isAi -> "你"
                    color == Ch.WHITE -> "白方"
                    else -> "黑方"
                },
                style = Type.CardTitle,
            )
            Text(
                (if (color == Ch.WHITE) "执白" else "执黑") + if (isAi && game.aiSource.isNotEmpty()) " · ${game.aiSource}" else "",
                style = Type.Small,
            )
        }
        if (active) Box(Modifier.size(12.dp).clip(CircleShape).background(if (isAi) Palette.Gold else Palette.Jade))
    }
}

/** 白 / 黑圆片 */
@Composable
fun ChessDisc(color: Int, size: androidx.compose.ui.unit.Dp) {
    Box(
        Modifier.size(size).clip(CircleShape)
            .background(if (color == Ch.WHITE) Color(0xFFF4EBDD) else Color(0xFF26221F))
            .border(2.dp, Palette.GoldDeep, CircleShape),
    )
}

/** SAN 棋谱列表：每行一个回合 */
@Composable
fun NotationPanel(sans: List<String>, modifier: Modifier = Modifier, highlight: Int = sans.size - 1) {
    Panel(modifier.fillMaxWidth(), padding = 14.dp) {
        Row {
            Text("棋谱", style = Type.Label.copy(color = Palette.Gold))
            Spacer(Modifier.weight(1f))
            Text("${sans.size} 步", style = Type.Small)
        }
        Spacer(Modifier.height(8.dp))
        val rounds = (sans.size + 1) / 2
        val state = rememberLazyListState()
        LaunchedEffect(sans.size, highlight) {
            if (rounds > 0) state.animateScrollToItem((highlight.coerceAtLeast(0) / 2).coerceAtMost(rounds - 1))
        }
        if (sans.isEmpty()) {
            Text("还没有走子。", style = Type.Small)
        } else {
            LazyColumn(state = state, verticalArrangement = Arrangement.spacedBy(2.dp)) {
                items(rounds) { round ->
                    Row(Modifier.fillMaxWidth().padding(vertical = 2.dp), verticalAlignment = Alignment.CenterVertically) {
                        Text("${round + 1}.", style = Type.Small.copy(fontSize = 13.sp), modifier = Modifier.width(34.dp))
                        for (side in 0..1) {
                            val i = round * 2 + side
                            val isHi = i == highlight
                            Text(
                                sans.getOrNull(i) ?: "",
                                style = Type.BodyStrong.copy(fontSize = 15.sp, color = if (isHi) Palette.Night else if (side == 0) Palette.Ivory else Palette.IvoryMuted),
                                modifier = Modifier.weight(1f).clip(RoundedCornerShape(6.dp))
                                    .background(if (isHi) Palette.Gold else Color.Transparent)
                                    .padding(horizontal = 6.dp, vertical = 1.dp),
                            )
                        }
                    }
                }
            }
        }
    }
}

// ======================================================================== 面对面（平板横放，白左黑右）

@Composable
internal fun ChessFaceLayout(game: ChessGame, onExit: () -> Unit) {
    val store = LocalDeps.current.store
    BackHandler(enabled = game.selected != null) { game.clearSelection() }
    Row(Modifier.fillMaxSize().padding(vertical = 10.dp, horizontal = 8.dp), verticalAlignment = Alignment.CenterVertically) {
        ChessSeat(game, Ch.WHITE, onExit, Modifier.rotate90(clockwise = true))
        Box(Modifier.weight(1f).fillMaxHeight(), contentAlignment = Alignment.Center) {
            ChessBoard(
                board = game.position.board,
                flipped = false,
                marks = game.marks(store.settings.showLegalMoves),
                faceToFace = true,
                modifier = Modifier.rotate90(clockwise = true),
                onSquare = { game.onSquare(it) },
            )
        }
        ChessSeat(game, Ch.BLACK, onExit, Modifier.rotate90(clockwise = false))
    }
}

@Composable
private fun ChessSeat(game: ChessGame, color: Int, onExit: () -> Unit, modifier: Modifier) {
    val myTurn = !game.finished && game.position.turn == color
    val inCheck = myTurn && Ch.inCheck(game.position)
    var armed by remember { mutableStateOf<String?>(null) }
    LaunchedEffect(armed) { if (armed != null) { delay(3000); armed = null } }
    val o = game.outcome
    val (status, tone) = when {
        o != null && o.winner == 0 -> "和棋 · ${ChessGame.reasonText(o.reason)}" to Palette.Gold
        o != null && o.winner == color -> "你赢了 · ${ChessGame.reasonText(o.reason, true)}" to Palette.Gold
        o != null -> "你输了" to Palette.Muted
        inCheck -> "将军！快应将" to Palette.Cinnabar
        myTurn -> "轮到你走" to Palette.Jade
        else -> "等待对方走棋" to Palette.Muted
    }
    Column(
        modifier.fillMaxWidth().height(120.dp).clip(RoundedCornerShape(20.dp))
            .background(if (myTurn) Palette.InkCard else Palette.InkRaised)
            .border(if (myTurn) 2.dp else 1.dp, if (myTurn) Palette.Gold else Palette.InkLine, RoundedCornerShape(20.dp))
            .padding(horizontal = 18.dp, vertical = 12.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            ChessDisc(color, 28.dp)
            Spacer(Modifier.width(10.dp))
            Text(if (color == Ch.WHITE) "白方" else "黑方", style = Type.Title)
            Spacer(Modifier.width(14.dp))
            Text(status, style = Type.BodyStrong.copy(color = tone))
        }
        Spacer(Modifier.weight(1f))
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            if (game.finished) {
                TvButton("再来一局", { game.restart() }, compact = true, primary = true)
                TvButton("退出", onExit, compact = true)
            } else {
                TvButton("悔棋", { game.undo() }, compact = true, enabled = game.canUndo)
                TvButton(
                    if (armed == "draw") "再点确认求和" else "求和",
                    { if (armed == "draw") { armed = null; game.agreeDraw() } else armed = "draw" },
                    compact = true,
                )
                TvButton(
                    if (armed == "resign") "再点确认认输" else "认输",
                    { if (armed == "resign") { armed = null; game.resign(color) } else armed = "resign" },
                    compact = true,
                    danger = true,
                )
            }
        }
    }
}

// ======================================================================== 升变选子

@Composable
fun PromotionDialog(color: Int, onPick: (Int?) -> Unit) {
    val pieces = rememberChessPieces()
    val first = remember { FocusRequester() }
    LaunchedEffect(Unit) { runCatching { first.requestFocus() } }
    Dialog(onDismissRequest = { onPick(null) }, properties = DialogProperties(usePlatformDefaultWidth = false)) {
        Column(
            Modifier.clip(RoundedCornerShape(22.dp)).background(Palette.InkRaised)
                .border(1.dp, Palette.Gold.copy(alpha = 0.6f), RoundedCornerShape(22.dp)).padding(24.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Text("兵升变为", style = Type.Title)
            Spacer(Modifier.height(16.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(14.dp)) {
                listOf(Ch.QUEEN to "后", Ch.ROOK to "车", Ch.BISHOP to "象", Ch.KNIGHT to "马").forEachIndexed { i, (type, label) ->
                    FocusCard(
                        onClick = { onPick(type) },
                        modifier = Modifier.width(104.dp).height(128.dp).let { if (i == 0) it.focusRequester(first) else it }.touchClick { onPick(type) },
                        contentPadding = PaddingValues(10.dp),
                    ) {
                        Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) {
                            pieces[type * color]?.let { Image(it, label, Modifier.size(72.dp)) }
                            Text(label, style = Type.BodyStrong)
                        }
                    }
                }
            }
            Spacer(Modifier.height(14.dp))
            TvButton("取消", { onPick(null) }, compact = true)
        }
    }
}

// ======================================================================== 复盘

@Composable
fun ChessReviewScreen(nav: NavHostController, id: String) {
    val store = LocalDeps.current.store
    val record = remember(id) { store.chessHistory().firstOrNull { it.id == id } }
    if (record == null) {
        Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) { Text("没有找到这局棋谱", style = Type.Body) }
        return
    }
    val replay = remember(id) { runCatching { Ch.replay(record.moves) }.getOrNull() }
    val moves = replay?.moves.orEmpty()
    val positions = remember(id) {
        val list = arrayListOf(Ch.initial())
        moves.forEach { list.add(Ch.play(list.last(), it)) }
        list
    }
    var index by remember { mutableIntStateOf(moves.size) }
    var playing by remember { mutableStateOf(false) }
    var confirmDelete by remember { mutableStateOf(false) }
    val focus = remember { FocusRequester() }
    var focused by remember { mutableStateOf(false) }
    LaunchedEffect(Unit) { runCatching { focus.requestFocus() } }
    LaunchedEffect(playing) {
        if (playing && index >= moves.size) index = 0
        while (playing && index < moves.size) {
            delay(1100)
            index++
        }
        playing = false
    }
    val last = moves.getOrNull(index - 1)
    val pos = positions[index.coerceIn(0, positions.lastIndex)]

    Row(Modifier.fillMaxSize().padding(horizontal = 36.dp, vertical = 22.dp)) {
        Box(Modifier.fillMaxHeight().weight(1f), contentAlignment = Alignment.Center) {
            ChessBoard(
                board = pos.board,
                flipped = record.userColor == Ch.BLACK && record.mode != "human",
                marks = ChessMarks(
                    lastFrom = last?.from,
                    lastTo = last?.to,
                    checkSquare = if (Ch.inCheck(pos)) Ch.kingSquare(pos.board, pos.turn) else null,
                ),
                interactive = false,
                modifier = Modifier.fillMaxHeight(),
            )
        }
        Spacer(Modifier.width(28.dp))
        Column(Modifier.width(360.dp).fillMaxHeight(), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Seal("谱", size = 30.dp)
                Spacer(Modifier.width(10.dp))
                Column {
                    Text("国际象棋 · ${chessModeLabel(record)}", style = Type.Title)
                    Text("${formatDate(record.endedAt)} · ${record.resultText.ifBlank { "未完成" }}", style = Type.Small)
                }
            }
            Column(
                Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp))
                    .background(if (focused) Palette.InkCard else Palette.InkRaised)
                    .border(if (focused) 2.5.dp else 1.dp, if (focused) Palette.Gold else Palette.InkLine, RoundedCornerShape(16.dp))
                    .onKeyEvent { e ->
                        if (e.type != KeyEventType.KeyDown) return@onKeyEvent false
                        when (e.key) {
                            Key.DirectionLeft -> { playing = false; if (index > 0) index--; true }
                            Key.DirectionRight -> { playing = false; if (index < moves.size) index++; true }
                            Key.DirectionCenter, Key.Enter -> { playing = !playing; true }
                            else -> false
                        }
                    }
                    .onFocusChanged { focused = it.isFocused }
                    .focusRequester(focus)
                    .focusable()
                    .padding(16.dp),
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text("◀  第 $index / ${moves.size} 步  ▶", style = Type.Title.copy(fontSize = 18.sp))
                    Spacer(Modifier.weight(1f))
                    Text(if (playing) "播放中" else "左右键逐步", style = Type.Small.copy(color = Palette.GoldSoft))
                }
                Spacer(Modifier.height(10.dp))
                ProgressBar(if (moves.isEmpty()) 0f else index.toFloat() / moves.size, Modifier.fillMaxWidth())
            }
            NotationPanel(replay?.sans.orEmpty(), Modifier.weight(1f), highlight = index - 1)
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                TvButton("开局", { playing = false; index = 0 }, Modifier.weight(1f), compact = true)
                TvButton("上一步", { playing = false; if (index > 0) index-- }, Modifier.weight(1f), compact = true)
                TvButton("下一步", { playing = false; if (index < moves.size) index++ }, Modifier.weight(1f), compact = true)
            }
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                TvButton(if (playing) "暂停" else "自动播放", { playing = !playing }, Modifier.weight(1f), compact = true, primary = true)
                TvButton("删除", { confirmDelete = true }, Modifier.weight(1f), compact = true, danger = true)
                TvButton("返回", { nav.popBackStack() }, Modifier.weight(1f), compact = true)
            }
        }
    }
    if (confirmDelete) {
        ConfirmDialog(
            title = "删除这局棋谱？",
            message = "删除后不能恢复。",
            confirmText = "删除",
            onConfirm = { confirmDelete = false; store.deleteChessHistory(record.id); nav.popBackStack() },
            onDismiss = { confirmDelete = false },
        )
    }
}
