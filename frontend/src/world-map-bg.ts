interface MapNode {
  id: number;
  name: string;
  country: string;
  city: string;
  lat: number | null;
  lon: number | null;
  online: boolean;
}

// 全球主要陆地多边形经纬度轮廓（纯本地渲染，不依赖任何外部网址）
const LAND_POLYGONS: number[][][] = [
  // 北美洲
  [[-168,65],[-140,70],[-95,72],[-65,62],[-55,48],[-70,41],[-81,25],[-97,26],[-84,10],[-79,9],[-92,15],[-105,20],[-117,32],[-124,48],[-138,59],[-165,60]],
  // 格陵兰
  [[-55,60],[-20,70],[-18,82],[-60,81],[-68,76]],
  // 南美洲
  [[-78,10],[-60,5],[-35,-6],[-38,-18],[-53,-33],[-68,-54],[-74,-52],[-71,-18],[-81,-5]],
  // 欧洲
  [[-9,37],[-9,43],[2,51],[10,55],[5,61],[25,71],[42,67],[60,68],[60,52],[40,45],[28,41],[24,37],[16,38],[12,44],[3,43]],
  // 英国与爱尔兰
  [[-10,51],[-6,58],[2,58],[1,51]],
  // 非洲
  [[-17,15],[-6,35],[11,37],[32,31],[43,12],[51,11],[40,-15],[35,-25],[18,-34],[12,-16],[9,4],[-8,5],[-17,14]],
  // 马达加斯加
  [[44,-25],[50,-13],[49,-25]],
  // 亚洲大陆
  [[28,41],[40,45],[60,52],[60,68],[105,77],[145,70],[175,66],[162,55],[140,52],[132,42],[122,40],[121,25],[108,21],[109,12],[103,2],[98,16],[88,22],[80,8],[72,20],[62,25],[56,26],[48,30],[36,35]],
  // 日本列岛
  [[130,31],[136,34],[141,41],[145,44],[140,45],[136,36],[130,33]],
  // 东南亚群岛
  [[96,5],[105,-6],[115,-8],[125,-8],[135,-5],[140,-8],[130,-2],[118,2],[110,1],[100,2]],
  [[120,6],[125,6],[122,18],[119,17]],
  // 澳大利亚与新西兰
  [[114,-22],[130,-12],[142,-11],[153,-28],[148,-38],[136,-35],[115,-34]],
  [[167,-46],[174,-41],[178,-37],[173,-35],[168,-44]],
];

function pointInPolygon(lon: number, lat: number, poly: number[][]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], yi = poly[i][1];
    const xj = poly[j][0], yj = poly[j][1];
    const intersect = yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function isLand(lon: number, lat: number): boolean {
  return LAND_POLYGONS.some((poly) => pointInPolygon(lon, lat, poly));
}

export function initWorldMapBackground(): void {
  if (document.getElementById('cloudssh-world-map-bg')) return;

  const container = document.createElement('div');
  container.id = 'cloudssh-world-map-bg';
  container.style.cssText = `
    position: fixed;
    inset: 0;
    z-index: 0;
    pointer-events: none;
    overflow: hidden;
    display: flex;
    align-items: center;
    justify-content: center;
    background: radial-gradient(circle at 50% 45%, rgba(56, 189, 248, 0.08) 0%, transparent 72%);
  `;

  const style = document.createElement('style');
  style.textContent = `
    @keyframes radar-ping-green {
      0% { transform: translate(-50%, -50%) scale(0.8); opacity: 0.95; }
      100% { transform: translate(-50%, -50%) scale(3.2); opacity: 0; }
    }
    @keyframes radar-ping-red {
      0% { transform: translate(-50%, -50%) scale(0.8); opacity: 0.95; }
      100% { transform: translate(-50%, -50%) scale(3.2); opacity: 0; }
    }
    .map-node-dot {
      position: absolute;
      width: 10px;
      height: 10px;
      border-radius: 50%;
      transform: translate(-50%, -50%);
      border: 1.5px solid #ffffff;
      z-index: 3;
      cursor: pointer;
    }
    .map-node-ring {
      position: absolute;
      left: 50%;
      top: 50%;
      width: 22px;
      height: 22px;
      border-radius: 50%;
      pointer-events: none;
    }
    .map-online .map-node-dot { background: #22c55e; box-shadow: 0 0 12px #22c55e; }
    .map-online .map-node-ring { border: 1.5px solid #22c55e; animation: radar-ping-green 2s ease-out infinite; }
    .map-offline .map-node-dot { background: #ef4444; box-shadow: 0 0 12px #ef4444; }
    .map-offline .map-node-ring { border: 1.5px solid #ef4444; animation: radar-ping-red 2s ease-out infinite; }
  `;
  document.head.appendChild(style);

  const stage = document.createElement('div');
  stage.style.cssText = 'position: relative; width: 96vw; max-width: 1480px; aspect-ratio: 2 / 1;';

  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'position: absolute; inset: 0; width: 100%; height: 100%; display: block;';

  const markersLayer = document.createElement('div');
  markersLayer.style.cssText = 'position: absolute; inset: 0; pointer-events: auto;';

  stage.appendChild(canvas);
  stage.appendChild(markersLayer);
  container.appendChild(stage);
  document.body.prepend(container);

  function drawDottedMap() {
    const dpr = window.devicePixelRatio || 1;
    const rect = stage.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);

    const w = rect.width;
    const h = rect.height;
    ctx.clearRect(0, 0, w, h);

    // 经纬度微弱参考线
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.06)';
    ctx.lineWidth = 1;
    for (let lon = -150; lon <= 150; lon += 30) {
      const x = ((lon + 180) / 360) * w;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let lat = -60; lat <= 60; lat += 30) {
      const y = ((90 - lat) / 160) * h;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // 科技点阵世界地图（仿 GitHub / Cloudflare 全球节点雷达点阵）
    const step = Math.max(7, Math.floor(w / 145));
    for (let px = step; px < w; px += step) {
      for (let py = step; py < h; py += step) {
        const lon = (px / w) * 360 - 180;
        const lat = 90 - (py / h) * 160;
        if (lat < -60 || lat > 82) continue;
        if (isLand(lon, lat)) {
          ctx.fillStyle = 'rgba(56, 189, 248, 0.34)';
          ctx.beginPath();
          ctx.arc(px, py, 1.55, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  async function refreshMarkers() {
    try {
      const res = await fetch('/api/servers/map-status', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as { servers: MapNode[] };
      markersLayer.innerHTML = '';

      for (const node of data.servers) {
        if (node.lat === null || node.lon === null) continue;
        const leftPct = ((node.lon + 180) / 360) * 100;
        const topPct = ((90 - node.lat) / 160) * 100;

        const wrap = document.createElement('div');
        wrap.className = node.online ? 'map-online' : 'map-offline';
        wrap.style.cssText = `position: absolute; left: ${leftPct}%; top: ${topPct}%;`;

        const dot = document.createElement('div');
        dot.className = 'map-node-dot';

        const ring = document.createElement('div');
        ring.className = 'map-node-ring';
        dot.appendChild(ring);

        const label = document.createElement('div');
        const locText = [node.country, node.city].filter(Boolean).join(' · ');
        const statusText = node.online ? '在线' : '离线';
        label.innerHTML = `<span style="color:${node.online ? '#4ade80' : '#f87171'};font-weight:700;">●</span> ${node.name} <span style="opacity:0.8">(${locText} · ${statusText})</span>`;
        label.style.cssText = `
          position: absolute;
          bottom: 15px;
          left: 50%;
          transform: translateX(-50%);
          background: rgba(15, 23, 42, 0.88);
          backdrop-filter: blur(4px);
          color: #f8fafc;
          font-size: 11px;
          padding: 3px 8px;
          border-radius: 5px;
          white-space: nowrap;
          border: 1px solid ${node.online ? 'rgba(34, 197, 94, 0.55)' : 'rgba(239, 68, 68, 0.55)'};
          box-shadow: 0 4px 12px rgba(0,0,0,0.45);
          pointer-events: none;
        `;

        dot.appendChild(label);
        wrap.appendChild(dot);
        markersLayer.appendChild(wrap);
      }
    } catch {
      /* ignore */
    }
  }

  window.addEventListener('resize', drawDottedMap);
  drawDottedMap();
  void refreshMarkers();
  setInterval(refreshMarkers, 30000);
}
