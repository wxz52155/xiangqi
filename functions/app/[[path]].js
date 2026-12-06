// qi.nanpo.cc/app/… —— TV 应用在线更新的国内可访问镜像（Cloudflare Pages Functions）。
//   /app/update.json            最新版本信息（GitHub Release 里的 update.json，补上镜像下载地址）
//   /app/download/<tag>/<apk>   转发 Release 里的安装包
//   /app/latest.apk             直接下载最新安装包（浏览器里给电视装第一次用）
// 只转发本仓库正式 Release 的这几个文件，别的路径一律 404。

const REPO = 'wxz52155/xiangqi';
const GH = `https://github.com/${REPO}/releases`;
const TAG = /^v\d+(\.\d+){1,3}$/;
const APK = /^NanpoXiangqi-v\d+(\.\d+){1,3}\.apk$/;

async function latestManifest() {
  const res = await fetch(`${GH}/latest/download/update.json`, {
    headers: { 'User-Agent': 'NanpoXiangqi-mirror' },
    cf: { cacheTtl: 120, cacheEverything: true },
  });
  if (!res.ok) return null;
  return res.json();
}

function mirrorUrl(origin, apkUrl) {
  const m = /\/releases\/download\/([^/]+)\/([^/?#]+)$/.exec(apkUrl || '');
  if (!m || !TAG.test(m[1]) || !APK.test(m[2])) return null;
  return `${origin}/app/download/${m[1]}/${m[2]}`;
}

async function relayApk(tag, name, request) {
  const res = await fetch(`${GH}/download/${tag}/${name}`, {
    headers: { 'User-Agent': 'NanpoXiangqi-mirror' },
    redirect: 'follow',
    cf: { cacheTtl: 86400, cacheEverything: true },
  });
  if (!res.ok) return new Response('not found', { status: 404 });
  const headers = new Headers({
    'Content-Type': 'application/vnd.android.package-archive',
    'Content-Disposition': `attachment; filename="${name}"`,
    'Cache-Control': 'public, max-age=86400, immutable',
  });
  const length = res.headers.get('Content-Length');
  if (length) headers.set('Content-Length', length);
  return new Response(request.method === 'HEAD' ? null : res.body, { status: 200, headers });
}

export async function onRequest({ request, params }) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('method not allowed', { status: 405 });
  const origin = new URL(request.url).origin;
  const parts = Array.isArray(params.path) ? params.path : [params.path].filter(Boolean);

  if (parts.length === 1 && parts[0] === 'update.json') {
    const manifest = await latestManifest();
    if (!manifest) return Response.json({ error: 'no release' }, { status: 502 });
    const mirror = mirrorUrl(origin, manifest.apkUrl);
    return Response.json(mirror ? { ...manifest, mirrorApkUrl: mirror } : manifest, {
      headers: { 'Cache-Control': 'no-cache', 'Access-Control-Allow-Origin': '*' },
    });
  }

  if (parts.length === 1 && parts[0] === 'latest.apk') {
    const manifest = await latestManifest();
    const mirror = manifest && mirrorUrl(origin, manifest.apkUrl);
    if (!mirror) return new Response('no release', { status: 502 });
    return Response.redirect(mirror, 302);
  }

  if (parts.length === 3 && parts[0] === 'download' && TAG.test(parts[1]) && APK.test(parts[2])) {
    return relayApk(parts[1], parts[2], request);
  }

  return new Response('not found', { status: 404 });
}
