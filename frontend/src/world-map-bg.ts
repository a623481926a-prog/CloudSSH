interface MapNode {
  id: number;
  name: string;
  country: string;
  city: string;
  lat: number | null;
  lon: number | null;
  online: boolean;
}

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
  if (document.getElementById('cloudssh-world-map-panel')) return;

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

  // 作为独立区块放在服务器列表正上方，完全不遮挡任何卡片
  const panel = document.createElement('div');
  panel.id = 'cloudssh-world-map-panel';
  panel.style.cssText = `
    width: 100%;
    max-width: 1280px;
    margin: 0 auto 24px auto;
    border-radius: 12px;
    border: 1px solid rgba(56, 189, 248, 0.22);
    background: radial-gradient(circle at 50% 45%, rgba(15, 23, 42, 0.78) 0%, rgba(9, 13, 22, 0.92) 100%);
    box-shadow: 0 8px 30px rgba(0, 0, 0, 0.35);
    overflow: hidden;
    position: relative;
  `;

  // 顶部状态栏（显示在线/离线统计）
  const headerBar = document.createElement('div');
  headerBar.style.cssText = `
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 8px 16px;
    border-bottom: 1px solid rgba(148, 163, 184, 0.12);
    font-size: 12px;
    color: #94a3b8;
  `;
  headerBar.innerHTML = `
    <span style="font-weight: 600; color: #e2e8f0; letter-spacing: 0.04em;">GLOBAL NODES RADAR · 全球节点分布</span>
    <span id="cloudssh-map-summary">正在检测节点状态...</span>
  `;

  const stage = document.createElement('div');
  stage.style.cssText = `
    position: relative;
    width: 100%;
    height: 300px;
  `;

  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'position: absolute; inset: 0; width: 100%; height: 100%; display: block;';

  const markersLayer = document.createElement('div');
  markersLayer.style.cssText = 'position: absolute; inset: 0;';

  stage.appendChild(canvas);
  stage.appendChild(markersLayer);
  panel.appendChild(headerBar);
  panel.appendChild(stage);

  function mountPanel() {
    const serverGrid = document.getElementById('server-grid');
    const userSpace = document.getElementById('user-space-section');
    if (serverGrid && serverGrid.parentElement) {
      // 插入到搜索栏/服务器网格所在的容器最顶部，服务器列表自动排在地图下方
      const container = serverGrid.parentElement;
      container.insertBefore(panel, container.firstChild);
    } else if (userSpace) {
      userSpace.insertBefore(panel, userSpace.firstChild);
    } else {
      document.body.prepend(panel);
    }
    drawDottedMap();
  }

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

    // 经纬度参考线
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.07)';
    ctx.lineWidth = 1;
    for (let lon = -150; lon <= 150; lon += 30) {
      const x = ((lon + 180) / 360) * w;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let lat = -60; lat <= 60; lat += 30) {
      const y = ((90 - lat) / 155) * h;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // 科技点阵世界地图
    const step = Math.max(5, Math.floor(w / 160));
    for (let px = step; px < w; px += step) {
      for (let py = step; py < h; py += step) {
        const lon = (px / w) * 360 - 180;
        const lat = 90 - (py / h) * 155;
        if (lat < -58 || lat > 82) continue;
        if (isLand(lon, lat)) {
          ctx.fillStyle = 'rgba(56, 189, 248, 0.42)';
          ctx.beginPath();
          ctx.arc(px, py, 1.45, 0, Math.PI * 2);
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

      let onlineCount = 0;
      let offlineCount = 0;

      for (const node of data.servers) {
        if (node.online) onlineCount++;
        else offlineCount++;

        if (node.lat === null || node.lon === null) continue;
        const leftPct = ((node.lon + 180) / 360) * 100;
        const topPct = ((90 - node.lat) / 155) * 100;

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
          bottom: 14px;
          left: 50%;
          transform: translateX(-50%);
          background: rgba(15, 23, 42, 0.92);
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

      const summary = document.getElementById('cloudssh-map-summary');
      if (summary) {
        summary.innerHTML = `
          <span style="color:#4ade80;margin-right:10px;">● 在线 ${onlineCount}</span>
          <span style="color:#f87171;">● 离线 ${offlineCount}</span>
        `;
      }
    } catch {
      /* ignore */
    }
  }

  // 等待 DOM 渲染后挂载并监听窗口大小变化
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountPanel);
  } else {
    setTimeout(mountPanel, 100);
  }

  window.addEventListener('resize', drawDottedMap);
  void refreshMarkers();
  setInterval(refreshMarkers, 30000);
}
