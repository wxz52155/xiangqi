package com.qilian.tv.ui.screens

import android.Manifest
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.navigation.NavHostController
import androidx.tv.material3.Text
import com.google.zxing.BarcodeFormat
import com.google.zxing.EncodeHintType
import com.google.zxing.qrcode.QRCodeWriter
import com.google.zxing.qrcode.decoder.ErrorCorrectionLevel
import com.qilian.tv.chess.Ch
import com.qilian.tv.game.ChessMarks
import com.qilian.tv.online.Online
import com.qilian.tv.online.OnlineGame
import com.qilian.tv.online.OnlineSession
import com.qilian.tv.online.OnlineSession.Mic
import com.qilian.tv.online.XiangqiReplay
import com.qilian.tv.ui.Avatar
import com.qilian.tv.ui.ConfirmDialog
import com.qilian.tv.ui.LocalDeps
import com.qilian.tv.ui.Palette
import com.qilian.tv.ui.Panel
import com.qilian.tv.ui.Routes
import com.qilian.tv.ui.ScreenTitle
import com.qilian.tv.ui.Segmented
import com.qilian.tv.ui.Toast
import com.qilian.tv.ui.TvButton
import com.qilian.tv.ui.Type
import com.qilian.tv.ui.board.BoardMarks
import com.qilian.tv.ui.board.ChessBoard
import com.qilian.tv.ui.board.XiangqiBoard
import com.qilian.tv.xiangqi.Xq

// ======================================================================== 联机大厅：建房 / 输入联机码

@Composable
fun OnlineLobbyScreen(nav: NavHostController) {
    val bridge = LocalDeps.current.bridge
    var variant by rememberSaveable { mutableStateOf(OnlineGame.XIANGQI) }
    var pick by rememberSaveable { mutableStateOf("r") }
    var code by rememberSaveable { mutableStateOf("") }
    val first = remember { FocusRequester() }
    LaunchedEffect(Unit) { runCatching { first.requestFocus() } }
    val chess = variant == OnlineGame.CHESS

    fun join() {
        if (code.length == 6) nav.navigate(Routes.onlineRoom(code, host = false))
    }

    Row(
        Modifier
            .fillMaxSize()
            .padding(horizontal = 48.dp, vertical = 30.dp)
            .onPreviewKeyEvent { e ->
                // 遥控器上的数字键直接输入联机码
                if (e.type != KeyEventType.KeyDown) return@onPreviewKeyEvent false
                val digit = digitOf(e.key)
                when {
                    digit != null -> { if (code.length < 6) code += digit; true }
                    e.key == Key.Backspace || e.key == Key.Delete -> { code = code.dropLast(1); true }
                    else -> false
                }
            },
    ) {
        Column(Modifier.weight(1f)) {
            ScreenTitle("联机对战", "和朋友隔空下一盘", subtitle = "一方建房得到 6 位联机码，另一方输入即可直连对局，还能开麦聊天。和网页版 qi.nanpo.cc 互通，手机扫码就能加入。")
            Spacer(Modifier.height(22.dp))
            Panel(Modifier.fillMaxWidth()) {
                Text("创建房间", style = Type.Title)
                Spacer(Modifier.height(14.dp))
                Text("棋种", style = Type.Label)
                Spacer(Modifier.height(8.dp))
                Segmented(
                    listOf(OnlineGame.XIANGQI to "中国象棋", OnlineGame.CHESS to "国际象棋"),
                    variant,
                    { variant = it },
                    Modifier.focusRequester(first),
                )
                Spacer(Modifier.height(14.dp))
                Text("我执", style = Type.Label)
                Spacer(Modifier.height(8.dp))
                Segmented(
                    listOf("r" to if (chess) "白方（先走）" else "红方（先走）", "b" to "黑方（后走）", "random" to "随机"),
                    pick,
                    { pick = it },
                )
                Spacer(Modifier.height(18.dp))
                TvButton(
                    "创建房间",
                    {
                        val color = if (pick == "random") listOf("r", "b").random() else pick
                        nav.navigate(Routes.onlineRoom(Online.makeCode(), host = true, variant = variant, color = color))
                    },
                    seal = "建",
                    primary = true,
                )
            }
            bridge.failure?.let {
                Spacer(Modifier.height(14.dp))
                Text(it, style = Type.Small.copy(color = Palette.Cinnabar))
            }
        }
        Spacer(Modifier.width(28.dp))
        Panel(Modifier.width(400.dp).fillMaxHeight()) {
            Text("加入房间", style = Type.Title)
            Spacer(Modifier.height(4.dp))
            Text("输入对方给你的 6 位联机码（遥控器数字键也可以）", style = Type.Small)
            Spacer(Modifier.height(16.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                for (i in 0 until 6) {
                    val ch = code.getOrNull(i)?.toString() ?: ""
                    Box(
                        Modifier
                            .weight(1f)
                            .height(58.dp)
                            .clip(RoundedCornerShape(12.dp))
                            .background(Palette.Night.copy(alpha = 0.6f))
                            .border(
                                if (i == code.length) 2.dp else 1.dp,
                                if (i == code.length) Palette.Gold else Palette.InkLine,
                                RoundedCornerShape(12.dp),
                            ),
                        contentAlignment = Alignment.Center,
                    ) {
                        Text(ch, style = Type.Headline.copy(fontSize = 28.sp, color = Palette.Ivory))
                    }
                }
            }
            Spacer(Modifier.height(16.dp))
            val rows = listOf(listOf("1", "2", "3"), listOf("4", "5", "6"), listOf("7", "8", "9"), listOf("删", "0", "清"))
            rows.forEach { row ->
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxWidth()) {
                    row.forEach { key ->
                        TvButton(
                            when (key) { "删" -> "删除"; "清" -> "清空"; else -> key },
                            {
                                code = when (key) {
                                    "删" -> code.dropLast(1)
                                    "清" -> ""
                                    else -> if (code.length < 6) code + key else code
                                }
                            },
                            Modifier.weight(1f),
                            compact = true,
                        )
                    }
                }
                Spacer(Modifier.height(10.dp))
            }
            Spacer(Modifier.height(6.dp))
            TvButton("加入", { join() }, Modifier.fillMaxWidth(), seal = "入", primary = true, enabled = code.length == 6)
        }
    }
}

private fun digitOf(key: Key): String? = when (key) {
    Key.Zero, Key.NumPad0 -> "0"
    Key.One, Key.NumPad1 -> "1"
    Key.Two, Key.NumPad2 -> "2"
    Key.Three, Key.NumPad3 -> "3"
    Key.Four, Key.NumPad4 -> "4"
    Key.Five, Key.NumPad5 -> "5"
    Key.Six, Key.NumPad6 -> "6"
    Key.Seven, Key.NumPad7 -> "7"
    Key.Eight, Key.NumPad8 -> "8"
    Key.Nine, Key.NumPad9 -> "9"
    else -> null
}

// ======================================================================== 房间

@Composable
fun OnlineRoomScreen(nav: NavHostController, code: String, host: Boolean, variant: String, color: String) {
    val deps = LocalDeps.current
    val scope = rememberCoroutineScope()
    val session = remember {
        OnlineSession(
            scope, deps.bridge, deps.store, deps.sounds, code, host,
            if (host) OnlineGame.new(color, variant = variant) else null,
        )
    }
    DisposableEffect(Unit) {
        session.start()
        onDispose { session.leave() }
    }
    var confirmLeave by remember { mutableStateOf(false) }
    var confirmResign by remember { mutableStateOf(false) }
    var emotes by remember { mutableStateOf(false) }
    val boardFocus = remember { FocusRequester() }
    LaunchedEffect(Unit) { runCatching { boardFocus.requestFocus() } }

    // 麦克风：连上后自动申请一次；拒绝 / 没麦克风就只听对方
    val permission = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        if (granted) session.micOn() else session.micDenied()
    }
    var autoAsked by rememberSaveable { mutableStateOf(false) }
    fun requestMic() {
        if (deps.bridge.hasMicPermission()) session.micOn()
        else runCatching { permission.launch(Manifest.permission.RECORD_AUDIO) }.onFailure { session.micDenied() }
    }
    LaunchedEffect(session.connected) {
        if (session.connected && !autoAsked && session.mic == OnlineSession.Mic.OFF) {
            autoAsked = true
            requestMic()
        }
    }

    BackHandler {
        if (session.selected != null) session.clearSelection() else confirmLeave = true
    }

    val game = session.game
    val chess = game.isChess
    val myColor = session.myColor

    Row(Modifier.fillMaxSize().padding(horizontal = 32.dp, vertical = 20.dp)) {
        Box(Modifier.fillMaxHeight().weight(1f), contentAlignment = Alignment.Center) {
            if (chess) {
                val replay = remember(game.moves) { runCatching { Ch.replay(game.moves) }.getOrNull() }
                val pos = replay?.position ?: Ch.initial()
                val last = replay?.moves?.lastOrNull()
                ChessBoard(
                    board = pos.board,
                    flipped = myColor == "b",
                    marks = ChessMarks(
                        selected = session.selected,
                        targets = if (deps.store.settings.showLegalMoves) session.targets else emptySet(),
                        lastFrom = last?.from,
                        lastTo = last?.to,
                        checkSquare = if (Ch.inCheck(pos)) Ch.kingSquare(pos.board, pos.turn) else null,
                        mate = game.result?.reason == "checkmate",
                    ),
                    focusRequester = boardFocus,
                    modifier = Modifier.fillMaxHeight(),
                    onSquare = { session.onChessSquare(it) },
                )
            } else {
                val replay = remember(game.moves, game.startFen) { runCatching { XiangqiReplay.of(game) }.getOrNull() }
                val pos = replay?.position ?: Xq.initial()
                val last = replay?.lastMove
                val inCheck = Xq.inCheck(pos.board, pos.turn)
                XiangqiBoard(
                    board = pos.board,
                    flipped = myColor == "b",
                    marks = BoardMarks(
                        selected = session.selected,
                        targets = if (deps.store.settings.showLegalMoves) session.targets else emptySet(),
                        lastFrom = last?.from,
                        lastTo = last?.to,
                        checkSquare = if (inCheck && game.result == null) Xq.kingSquare(pos.board, pos.turn) else null,
                        mateSquare = if (game.result?.reason == "checkmate") Xq.kingSquare(pos.board, pos.turn) else null,
                    ),
                    focusRequester = boardFocus,
                    modifier = Modifier.fillMaxHeight(),
                    onPoint = { session.onXiangqiPoint(it) },
                )
            }
            Column(Modifier.align(Alignment.TopCenter).padding(top = 14.dp)) {
                AnimatedVisibility(session.toast != null, enter = fadeIn(), exit = fadeOut()) { Toast(session.toast ?: "") }
            }
            game.result?.let { result ->
                val title = Online.resultText(result, myColor, chess)
                ResultCard(
                    title = title.substringBefore(" · "),
                    detail = title.substringAfter(" · ", ""),
                    win = result.winner == myColor,
                    onAgain = { session.ask("rematch") },
                    onReview = null,
                    onExit = { confirmLeave = true },
                    againText = if (session.outgoing == "rematch") "等待对方同意…" else "再来一局",
                )
            }
        }
        Spacer(Modifier.width(24.dp))
        Column(
            Modifier.width(380.dp).fillMaxHeight().verticalScroll(rememberScrollState()),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            RoomHeader(session)
            RoomPlayers(session)
            VoicePanel(session, onRequestMic = { requestMic() })
            // 对局操作
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                val busy = session.outgoing != null
                TvButton(
                    if (session.outgoing == "undo") "等待同意" else "悔棋",
                    { session.ask("undo") },
                    Modifier.weight(1f),
                    seal = "悔",
                    compact = true,
                    enabled = session.canPlay && !busy && game.moves.isNotEmpty() && Online.undoCount(game, myColor) > 0,
                )
                TvButton(
                    if (session.outgoing == "draw") "等待同意" else "求和",
                    { session.ask("draw") },
                    Modifier.weight(1f),
                    seal = "和",
                    compact = true,
                    enabled = session.canPlay && !busy,
                )
                TvButton("认输", { confirmResign = true }, Modifier.weight(1f), seal = "降", danger = true, compact = true, enabled = session.canPlay)
            }
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                TvButton("表情", { emotes = !emotes }, Modifier.weight(1f), seal = "言", compact = true, enabled = session.connected)
                TvButton("离开房间", { confirmLeave = true }, Modifier.weight(1f), seal = "退", compact = true)
            }
            if (emotes) {
                OnlineSession.EMOTES.chunked(2).forEach { row ->
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        row.forEach { text ->
                            TvButton(text, { session.emote(text); emotes = false }, Modifier.weight(1f), compact = true)
                        }
                        if (row.size == 1) Spacer(Modifier.weight(1f))
                    }
                }
            }
        }
    }

    session.incoming?.let { kind ->
        ConfirmDialog(
            title = "对方请求${OnlineSession.askText(kind)}",
            message = when (kind) {
                "undo" -> "同意后撤回最近的一步或两步。"
                "draw" -> "同意后本局记为和棋。"
                else -> "同意后开始新的一局，双方交换先后手。"
            },
            confirmText = "同意",
            dismissText = "拒绝",
            danger = false,
            onConfirm = { session.answer(true) },
            onDismiss = { session.answer(false) },
        )
    }
    session.problem?.let { message ->
        ConfirmDialog(
            title = "联机出了点问题",
            message = message,
            confirmText = "回到大厅",
            dismissText = "知道了",
            danger = false,
            onConfirm = { nav.popBackStack() },
            onDismiss = { session.dismissProblem() },
        )
    }
    if (confirmResign) {
        ConfirmDialog(
            title = "确认认输？",
            message = "认输后本局判对方获胜。",
            confirmText = "认输",
            onConfirm = { confirmResign = false; session.resign() },
            onDismiss = { confirmResign = false },
        )
    }
    if (confirmLeave) {
        ConfirmDialog(
            title = "离开房间？",
            message = if (game.result == null && game.moves.isNotEmpty()) "对局还没结束，离开后对方会看到你掉线。" else "离开后这个联机码就失效了。",
            confirmText = "离开",
            onConfirm = { confirmLeave = false; nav.popBackStack() },
            onDismiss = { confirmLeave = false },
        )
    }
    if (chess) session.promotion?.let { PromotionDialog(if (myColor == "r") Ch.WHITE else Ch.BLACK) { session.choosePromotion(it) } }
}

@Composable
private fun RoomHeader(session: OnlineSession) {
    Panel(padding = 16.dp) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text(if (session.game.isChess) "国际象棋 · 联机" else "中国象棋 · 联机", style = Type.Label.copy(color = Palette.Gold))
                Spacer(Modifier.height(4.dp))
                Text("联机码", style = Type.Small)
                Text(session.code.chunked(3).joinToString(" "), style = Type.Headline.copy(fontSize = 34.sp, letterSpacing = 2.sp))
                Spacer(Modifier.height(6.dp))
                val (text, tone) = when {
                    session.connected -> "已直连对方" to Palette.Jade
                    session.status == "peer-left" -> "对方掉线了，等待重连…" to Palette.Cinnabar
                    session.status == "waiting" -> (if (session.isHost) "等待对方输入联机码…" else "正在寻找房间…") to Palette.GoldSoft
                    else -> "正在连接配对服务器…" to Palette.Muted
                }
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Box(Modifier.size(9.dp).clip(CircleShape).background(tone))
                    Spacer(Modifier.width(8.dp))
                    Text(text, style = Type.Small.copy(color = tone))
                }
            }
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                QrCode(Online.inviteUrl(session.code), Modifier.size(112.dp))
                Spacer(Modifier.height(4.dp))
                Text("手机扫码加入", style = Type.Small.copy(fontSize = 11.sp))
            }
        }
    }
}

@Composable
private fun RoomPlayers(session: OnlineSession) {
    val game = session.game
    val myColor = session.myColor
    val turn = if (session.synced) runCatching { Online.turnOf(game) }.getOrNull() else null
    Panel(padding = 16.dp) {
        listOf(Online.opposite(myColor), myColor).forEachIndexed { i, color ->
            if (i == 1) Box(Modifier.padding(vertical = 10.dp).fillMaxWidth().height(1.dp).background(Palette.InkLine))
            val me = color == myColor
            Row(verticalAlignment = Alignment.CenterVertically) {
                if (game.isChess) ChessDisc(if (color == "r") Ch.WHITE else Ch.BLACK, 36.dp)
                else Avatar(if (color == "r") "帅" else "将", red = color == "r", size = 36.dp)
                Spacer(Modifier.width(12.dp))
                Column(Modifier.weight(1f)) {
                    Text(if (me) "你" else "对方", style = Type.CardTitle)
                    Text(
                        Online.colorName(game, color) + if (!me) (if (session.connected) " · 在线" else if (session.everConnected) " · 掉线" else " · 未加入") else "",
                        style = Type.Small,
                    )
                }
                val speaking = if (me) session.meSpeaking else session.peerSpeaking
                if (speaking) Text("🔊", style = Type.Small)
                if (game.result == null && turn == color) {
                    Spacer(Modifier.width(8.dp))
                    Box(Modifier.size(12.dp).clip(CircleShape).background(if (me) Palette.Jade else Palette.Gold))
                }
            }
        }
        Spacer(Modifier.height(12.dp))
        val text = when {
            !session.synced -> "等待房主同步棋局…"
            game.result != null -> Online.resultText(game.result, myColor, game.isChess)
            !session.connected -> if (session.everConnected) "等待对方回来" else "等待对方加入"
            session.myTurn -> "轮到你走"
            else -> "等待对方走棋…"
        }
        Box(
            Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).background(Palette.Night.copy(alpha = 0.5f))
                .padding(horizontal = 14.dp, vertical = 10.dp),
        ) {
            Text(text, style = Type.BodyStrong.copy(color = Palette.GoldSoft), maxLines = 1)
        }
    }
}

@Composable
private fun VoicePanel(session: OnlineSession, onRequestMic: () -> Unit) {
    Panel(padding = 16.dp) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text("语音", style = Type.Label.copy(color = Palette.Gold))
            Spacer(Modifier.weight(1f))
            Text(
                when {
                    !session.connected -> "连上后可以开麦聊天"
                    session.peerAudio && session.peerMicOn -> "对方已开麦"
                    session.peerMicOn -> "对方开麦了，正在接通…"
                    else -> "对方没开麦"
                },
                style = Type.Small,
            )
        }
        Spacer(Modifier.height(6.dp))
        Text(
            when (session.mic) {
                Mic.ON -> if (session.meSpeaking) "你正在说话…" else "麦克风已打开"
                Mic.MUTED -> "已静音，对方听不到你"
                Mic.ASKING -> "正在打开麦克风…"
                Mic.LISTEN -> "只听模式：能听到对方，对方听不到你"
                Mic.DENIED -> "没有录音权限，只能听对方。可以在系统设置里允许“麦克风”后再试"
                Mic.NODEVICE -> "这台设备没有麦克风，只能听对方说话"
                Mic.UNSUPPORTED -> "系统网页组件不支持语音，只能下棋"
                Mic.ERROR -> "麦克风打开失败，可以再试一次"
                Mic.OFF -> "还没开麦"
            },
            style = Type.Small.copy(color = Palette.IvoryMuted),
        )
        Spacer(Modifier.height(10.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            when (session.mic) {
                Mic.ON -> TvButton("静音", { session.micMute() }, Modifier.weight(1f), compact = true)
                Mic.NODEVICE, Mic.UNSUPPORTED -> Unit
                else -> TvButton(if (session.mic == Mic.MUTED) "取消静音" else "开麦", onRequestMic, Modifier.weight(1f), compact = true, primary = session.mic != Mic.LISTEN)
            }
            if (session.mic != Mic.LISTEN && session.mic != Mic.NODEVICE && session.mic != Mic.UNSUPPORTED) {
                TvButton("只听", { session.listenOnly() }, Modifier.weight(1f), compact = true)
            }
            TvButton(if (session.speakerOn) "关声音" else "开声音", { session.toggleSpeaker() }, Modifier.weight(1f), compact = true)
        }
    }
}

/** 二维码（白底黑块） */
@Composable
fun QrCode(text: String, modifier: Modifier = Modifier) {
    val matrix = remember(text) {
        runCatching {
            QRCodeWriter().encode(text, BarcodeFormat.QR_CODE, 0, 0, mapOf(EncodeHintType.ERROR_CORRECTION to ErrorCorrectionLevel.M, EncodeHintType.MARGIN to 1))
        }.getOrNull()
    }
    Canvas(modifier.clip(RoundedCornerShape(8.dp)).background(Color.White)) {
        val m = matrix ?: return@Canvas
        val cell = size.minDimension / m.width
        for (y in 0 until m.height) for (x in 0 until m.width) {
            if (m.get(x, y)) drawRect(Color.Black, Offset(x * cell, y * cell), Size(cell + 0.5f, cell + 0.5f))
        }
    }
}

