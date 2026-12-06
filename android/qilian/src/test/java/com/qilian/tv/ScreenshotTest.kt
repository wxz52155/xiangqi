package com.qilian.tv

import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.rememberCoroutineScope
import androidx.navigation.compose.rememberNavController
import app.cash.paparazzi.DeviceConfig
import app.cash.paparazzi.Paparazzi
import com.android.resources.Density
import com.android.resources.ScreenOrientation
import com.qilian.tv.data.Content
import com.qilian.tv.data.Store
import com.qilian.tv.data.TrainingKind
import com.qilian.tv.game.Mode
import com.qilian.tv.game.TrainingSession
import com.qilian.tv.game.XiangqiGame
import com.qilian.tv.ui.AppBackground
import com.qilian.tv.ui.AppDeps
import com.qilian.tv.ui.LocalDeps
import com.qilian.tv.ui.QilianTheme
import com.qilian.tv.ui.Routes
import com.qilian.tv.ui.WithDrawer
import com.qilian.tv.ui.screens.GameLayout
import com.qilian.tv.ui.screens.HomeScreen
import com.qilian.tv.ui.screens.SettingsScreen
import com.qilian.tv.ui.screens.SetupScreen
import com.qilian.tv.ui.screens.TrainingHubScreen
import com.qilian.tv.ui.screens.TrainingListScreen
import com.qilian.tv.ui.screens.TrainingPlayContent
import org.junit.Rule
import org.junit.Test
import androidx.compose.ui.unit.dp
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.ui.Modifier

/** 1080p 电视（xhdpi → 960×540dp）上渲染主要界面，用于检查布局。 */
open class ScreenshotTest {
    open val device = DeviceConfig.PIXEL_5.copy(
        screenWidth = 1920,
        screenHeight = 1080,
        xdpi = 320,
        ydpi = 320,
        density = Density.XHIGH,
        orientation = ScreenOrientation.LANDSCAPE,
        softButtons = false,
    )

    @get:Rule
    val paparazzi by lazy { Paparazzi(deviceConfig = device, maxPercentDifference = 100.0) }

    private fun deps() = AppDeps(paparazzi.context, Store.get(paparazzi.context), null)

    private fun shot(content: @Composable () -> Unit) {
        val d = deps()
        paparazzi.snapshot {
            QilianTheme {
                CompositionLocalProvider(LocalDeps provides d) {
                    com.qilian.tv.ui.AdaptiveScale { AppBackground { content() } }
                }
            }
        }
    }

    private fun seedContent() {
        val text = javaClass.classLoader!!.getResource("sample-tactics.json")!!.readText()
        Content.seed(TrainingKind.TACTICS, Content.parse(TrainingKind.TACTICS, text))
        val lessons = javaClass.classLoader!!.getResource("sample-endgames.json")!!.readText()
        Content.seed(TrainingKind.ENDGAME, Content.parse(TrainingKind.ENDGAME, lessons))
        Content.seed(TrainingKind.OPENING, Content.parse(TrainingKind.OPENING, lessons))
    }

    @Test
    fun home() {
        seedContent()
        shot {
            val nav = rememberNavController()
            WithDrawer(nav, Routes.HOME) { HomeScreen(nav) }
        }
    }

    @Test
    fun setup() = shot {
        val nav = rememberNavController()
        WithDrawer(nav, Routes.SETUP) { SetupScreen(nav) }
    }

    @Test
    fun game() = shot {
        val scope = rememberCoroutineScope()
        val d = LocalDeps.current
        val game = androidx.compose.runtime.remember {
            XiangqiGame(scope, d.store, null).apply {
                start(Mode.HUMAN, 1, 2)
                for (ucci in listOf("h2e2", "h9g7", "h0g2", "i9h9", "i0h0", "b9c7")) {
                    val (f, t) = com.qilian.tv.xiangqi.Xq.parseUcci(ucci)!!
                    onPoint(f); onPoint(t)
                }
                onPoint(com.qilian.tv.xiangqi.Xq.parseUcci("e2e6")!!.first)
            }
        }
        GameLayout(game, onExit = {}, onReview = {})
    }

    @Test
    fun chessHome() = shot {
        val nav = rememberNavController()
        WithDrawer(nav, Routes.CHESS) { com.qilian.tv.ui.screens.ChessHomeScreen(nav) }
    }

    @Test
    fun chessGame() = shot {
        val scope = rememberCoroutineScope()
        val d = LocalDeps.current
        val game = androidx.compose.runtime.remember {
            com.qilian.tv.game.ChessGame(scope, d.store, null, null).apply {
                start("human", 1, 1)
                val ch = com.qilian.tv.chess.Ch
                for (uci in listOf("e2e4", "e7e5", "g1f3", "b8c6", "f1c4", "g8f6")) {
                    onSquare(ch.parseSquare(uci.substring(0, 2))); onSquare(ch.parseSquare(uci.substring(2, 4)))
                }
                onSquare(ch.parseSquare("f3"))
            }
        }
        com.qilian.tv.ui.screens.ChessLayout(game, onExit = {}, onReview = {})
    }

    @Test
    fun chessFace() = shot {
        val scope = rememberCoroutineScope()
        val d = LocalDeps.current
        val game = androidx.compose.runtime.remember {
            com.qilian.tv.game.ChessGame(scope, d.store, null, null).apply {
                start("face", 1, 1)
                val ch = com.qilian.tv.chess.Ch
                for (uci in listOf("d2d4", "d7d5", "c2c4")) {
                    onSquare(ch.parseSquare(uci.substring(0, 2))); onSquare(ch.parseSquare(uci.substring(2, 4)))
                }
            }
        }
        com.qilian.tv.ui.screens.ChessFaceLayout(game, onExit = {})
    }

    @Test
    fun onlineLobby() = shot {
        val nav = rememberNavController()
        WithDrawer(nav, Routes.ONLINE) { com.qilian.tv.ui.screens.OnlineLobbyScreen(nav) }
    }

    @Test
    fun onlineRoom() = shot {
        val nav = rememberNavController()
        val owner = androidx.compose.runtime.remember {
            object : androidx.activity.result.ActivityResultRegistryOwner {
                override val activityResultRegistry = object : androidx.activity.result.ActivityResultRegistry() {
                    override fun <I, O> onLaunch(
                        requestCode: Int,
                        contract: androidx.activity.result.contract.ActivityResultContract<I, O>,
                        input: I,
                        options: androidx.core.app.ActivityOptionsCompat?,
                    ) = Unit
                }
            }
        }
        CompositionLocalProvider(androidx.activity.compose.LocalActivityResultRegistryOwner provides owner) {
            com.qilian.tv.ui.screens.OnlineRoomScreen(nav, "384920", host = true, variant = "chess", color = "r")
        }
    }

    @Test
    fun qrCode() = shot {
        androidx.compose.foundation.layout.Box(Modifier.padding(40.dp)) {
            com.qilian.tv.ui.screens.QrCode(com.qilian.tv.online.Online.inviteUrl("123456"), Modifier.size(200.dp))
        }
    }

    @Test
    fun faceToFace() = shot {
        val scope = rememberCoroutineScope()
        val d = LocalDeps.current
        val game = androidx.compose.runtime.remember {
            XiangqiGame(scope, d.store, null).apply {
                start(Mode.HUMAN, 1, 2, faceToFace = true)
                for (ucci in listOf("h2e2", "h9g7", "h0g2", "i9h9", "b2c2")) {
                    val (f, t) = com.qilian.tv.xiangqi.Xq.parseUcci(ucci)!!
                    onPoint(f); onPoint(t)
                }
                onPoint(com.qilian.tv.xiangqi.Xq.parseUcci("b9c7")!!.first)
            }
        }
        com.qilian.tv.ui.screens.FaceToFaceLayout(game, onExit = {})
    }

    @Test
    fun trainingHub() {
        seedContent()
        shot {
            val nav = rememberNavController()
            WithDrawer(nav, Routes.TRAIN) { TrainingHubScreen(nav) }
        }
    }

    @Test
    fun trainingList() {
        seedContent()
        shot { TrainingListScreen(rememberNavController(), TrainingKind.TACTICS) }
    }

    @Test
    fun trainingPlay() {
        seedContent()
        shot {
            val scope = rememberCoroutineScope()
            val d = LocalDeps.current
            val item = Content.cached(TrainingKind.TACTICS)!!.first()
            val session = androidx.compose.runtime.remember { TrainingSession(item, scope, d.store, null).apply { hint() } }
            TrainingPlayContent(rememberNavController(), TrainingKind.TACTICS, item, session)
        }
    }

    @Test
    fun lessonPlay() {
        seedContent()
        shot {
            val scope = rememberCoroutineScope()
            val d = LocalDeps.current
            val item = Content.cached(TrainingKind.ENDGAME)!!.first()
            val session = androidx.compose.runtime.remember { TrainingSession(item, scope, d.store, null) }
            TrainingPlayContent(rememberNavController(), TrainingKind.ENDGAME, item, session)
        }
    }

    @Test
    fun updateDialog() = shot {
        val d = LocalDeps.current
        val scope = rememberCoroutineScope()
        androidx.compose.runtime.remember {
            d.updates.preview(
                com.qilian.tv.data.Updater.Release(
                    versionCode = 9, versionName = "2.0.9",
                    notes = "• 新增在线更新：设置里可检查新版本，一键下载安装\n• 安装包下载走 gh-proxy 加速\n• 平板支持点击走子\n• 修复训练营收藏偶尔不刷新",
                    apkUrl = "https://github.com/wxz52155/nanpo-xiangqi/releases/download/v2.0.9/NanpoXiangqi-v2.0.9.apk",
                    sha256 = "", size = 2_600_000, publishedAt = "2026-11-21 10:00",
                ),
            )
        }
        val nav = rememberNavController()
        WithDrawer(nav, Routes.SETTINGS) { SettingsScreen(nav) }
        com.qilian.tv.ui.UpdateDialog(d.updates, scope)
    }

    @Test
    fun settings() = shot {
        val nav = rememberNavController()
        WithDrawer(nav, Routes.SETTINGS) { SettingsScreen(nav) }
    }
}
