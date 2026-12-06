import { defineConfig } from 'vite';
import path from 'node:path';
import fs from 'node:fs';

/**
 * 给 Android App 用的“连接组件”：联机直连（Trystero / WebRTC）、语音、Stockfish。
 * 输出到 android/app/src/main/assets/bridge/，App 里用隐藏 WebView 加载。
 * BRIDGE_OUT_DIR 可覆盖输出目录（e2e 测试用）。
 */
const outDir = process.env.BRIDGE_OUT_DIR || path.resolve(__dirname, '../../android/app/src/main/assets/bridge');

export default defineConfig({
  base: './',
  publicDir: false,
  build: {
    outDir,
    emptyOutDir: true,
    // 电视盒子的系统 WebView 往往停在 Chrome 7x，语法降级到这里
    target: 'chrome70',
    rollupOptions: { input: path.resolve(__dirname, 'bridge.html') },
  },
  plugins: [
    {
      name: 'copy-stockfish',
      closeBundle() {
        const src = path.resolve(__dirname, 'public/engines/stockfish');
        const dest = path.join(outDir, 'engines/stockfish');
        fs.mkdirSync(dest, { recursive: true });
        for (const file of fs.readdirSync(src)) fs.copyFileSync(path.join(src, file), path.join(dest, file));
      },
    },
  ],
  preview: { host: '127.0.0.1', port: 4174 },
});
