package com.qilian.tv.bridge

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.content.pm.PackageManager
import android.os.Handler
import android.os.Looper
import android.util.Log
import android.view.ViewGroup
import android.webkit.JavascriptInterface
import android.webkit.PermissionRequest
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import androidx.webkit.WebViewAssetLoader
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.asSharedFlow
import kotlinx.coroutines.withTimeoutOrNull
import org.json.JSONObject

/**
 * 隐藏的网页组件：加载 APK 里的 assets/bridge/bridge.html（网页版 `pnpm build:bridge` 打包），
 * 联机直连（WebRTC + MQTT/Nostr 信令）、语音聊天、国际象棋 Stockfish 都直接复用网页版代码，
 * 所以 App 和网页版可以互相联机。
 *
 * Kotlin → JS：evaluateJavascript("NanpoBridge.xxx(...)")
 * JS → Kotlin：window.NanpoAndroid.post(json)，在 [events] 里收到。
 */
class Bridge(context: Context) {
    private val appContext = context.applicationContext
    private val main = Handler(Looper.getMainLooper())
    private var webView: WebView? = null
    private var readySignal = CompletableDeferred<Boolean>()

    /** 网页组件是否已就绪（WebView 太旧跑不动时一直是 false） */
    var ready by mutableStateOf(false)
        private set
    /** 加载失败的原因（给界面提示用） */
    var failure by mutableStateOf<String?>(null)
        private set

    private val _events = MutableSharedFlow<JSONObject>(extraBufferCapacity = 64)
    val events: SharedFlow<JSONObject> = _events.asSharedFlow()

    private var engineSeq = 0
    private val engineWaiters = HashMap<Int, CompletableDeferred<String?>>()

    @SuppressLint("SetJavaScriptEnabled", "JavascriptInterface")
    fun attach(view: WebView) {
        if (webView === view) return
        webView = view
        val loader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(appContext))
            .build()
        view.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            mediaPlaybackRequiresUserGesture = false
            allowFileAccess = false
            allowContentAccess = false
        }
        view.addJavascriptInterface(JsSink(), "NanpoAndroid")
        view.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
                loader.shouldInterceptRequest(request.url)

            override fun onReceivedError(view: WebView, request: WebResourceRequest, error: android.webkit.WebResourceError) {
                if (request.isForMainFrame) fail("网页组件加载失败")
            }
        }
        view.webChromeClient = object : WebChromeClient() {
            override fun onPermissionRequest(request: PermissionRequest) {
                // 只给麦克风；而且只有 App 已拿到系统录音权限时才给
                val wantsAudio = request.resources.contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE)
                if (wantsAudio && hasMicPermission()) {
                    request.grant(arrayOf(PermissionRequest.RESOURCE_AUDIO_CAPTURE))
                } else {
                    request.deny()
                }
            }

            override fun onConsoleMessage(message: android.webkit.ConsoleMessage): Boolean {
                Log.d("NanpoBridge", "${message.message()} (${message.sourceId()}:${message.lineNumber()})")
                return true
            }
        }
        view.loadUrl("https://appassets.androidplatform.net/assets/bridge/bridge.html")
        // 太旧的系统 WebView（不支持 ES2020 / WebRTC）不会发 ready
        main.postDelayed({ if (!ready) fail("系统网页组件版本过旧，联机与国际象棋 AI 需要较新的 Android System WebView") }, 20_000)
    }

    fun hasMicPermission(): Boolean =
        ContextCompat.checkSelfPermission(appContext, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED

    /** 设备上没有可用的 WebView */
    fun unavailable() = fail("这台设备没有可用的系统网页组件（Android System WebView），联机与国际象棋 AI 暂不可用")

    private fun fail(message: String) {
        if (ready) return
        failure = message
        if (!readySignal.isCompleted) readySignal.complete(false)
    }

    /** 等网页组件就绪；超时返回 false */
    suspend fun awaitReady(timeoutMs: Long = 15_000): Boolean =
        ready || (withTimeoutOrNull(timeoutMs) { readySignal.await() } ?: false)

    private inner class JsSink {
        @JavascriptInterface
        fun post(json: String) {
            val event = runCatching { JSONObject(json) }.getOrNull() ?: return
            main.post { dispatch(event) }
        }
    }

    private fun dispatch(event: JSONObject) {
        when (event.optString("type")) {
            "ready" -> {
                ready = true
                failure = null
                if (!readySignal.isCompleted) readySignal.complete(true)
            }
            "bestmove" -> engineWaiters.remove(event.optInt("id"))?.complete(event.optString("move").takeIf { it.length >= 4 })
            "engine-error" -> engineWaiters.remove(event.optInt("id"))?.complete(null)
        }
        _events.tryEmit(event)
    }

    private fun call(script: String) {
        main.post { webView?.evaluateJavascript(script, null) }
    }

    private fun quote(text: String) = JSONObject.quote(text)

    // ------------------------------------------------------------------ 联机

    fun join(code: String, host: Boolean) = call("NanpoBridge.join(${quote(code)}, ${quote(if (host) "host" else "guest")})")
    fun send(message: JSONObject) = call("NanpoBridge.send(${quote(message.toString())})")
    fun leave() = call("NanpoBridge.leave()")
    fun micOn() = call("NanpoBridge.micOn()")
    fun micMute() = call("NanpoBridge.micMute()")
    fun speaker(on: Boolean) = call("NanpoBridge.speaker($on)")

    // ------------------------------------------------------------------ Stockfish

    fun warmUp() = call("NanpoBridge.warmUp()")

    /** 让 Stockfish 算一步；网页组件不可用或出错返回 null */
    suspend fun bestMove(fen: String, skill: Int, depth: Int, movetime: Int): String? {
        if (!awaitReady(8_000)) return null
        val id = ++engineSeq
        val waiter = CompletableDeferred<String?>()
        engineWaiters[id] = waiter
        call("NanpoBridge.bestMove($id, ${quote(fen)}, $skill, $depth, $movetime)")
        return withTimeoutOrNull(movetime + 15_000L) { waiter.await() }.also { engineWaiters.remove(id) }
    }

    fun stopEngine() = call("NanpoBridge.stopEngine()")
}

/**
 * 把网页组件挂到界面上（1×1、全透明）。挂在窗口上的 WebView 才能稳定跑计时器、播放对方的声音。
 */
@Composable
fun BridgeHost(bridge: Bridge) {
    AndroidView(
        factory = { ctx ->
            // 有的盒子没装 / 禁用了系统 WebView，构造时会抛异常
            runCatching {
                WebView(ctx).apply {
                    layoutParams = ViewGroup.LayoutParams(1, 1)
                    isFocusable = false
                    isFocusableInTouchMode = false
                    setBackgroundColor(android.graphics.Color.TRANSPARENT)
                    bridge.attach(this)
                }
            }.getOrElse {
                Log.w("NanpoBridge", "WebView unavailable", it)
                bridge.unavailable()
                android.view.View(ctx)
            }
        },
        modifier = Modifier.size(1.dp).alpha(0f),
    )
}
