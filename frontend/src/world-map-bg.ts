interface MapNode {
  id: number;
  name: string;
  country: string;
  city: string;
  lat: number | null;
  lon: number | null;
  online: boolean;
}

interface GeoFeature {
  properties?: { name?: string; NAME?: string; ADMIN?: string };
  geometry: {
    type: 'Polygon' | 'MultiPolygon';
    coordinates: number[][][] | number[][][][];
  };
}

export function initWorldMapBackground(): void {
  if (document.getElementById('cloudssh-world-map-bg')) return;

  // 注入全屏呼吸灯样式 + 自动把服务器方块与搜索框改为半透明毛玻璃
  const style = document.createElement('style');
  style.textContent = `
    @keyframes radar-ping-green {
      0% { transform: translate(-50%, -50%) scale(0.8); opacity: 0.95; }
      100% { transform: translate(-50%, -50%) scale(3.4); opacity: 0; }
    }
    @keyframes radar-ping-red {
      0% { transform: translate(-50%, -50%) scale(0.8); opacity: 0.95; }
      100% { transform: translate(-50%, -50%) scale(3.4); opacity: 0; }
    }
    .map-node-dot {
      position: absolute;
      width: 11px;
      height: 11px;
      border-radius: 50%;
      transform: translate(-50%, -50%);
      border: 1.5px solid #ffffff;
      z-index: 5;
      cursor: pointer;
    }
    .map-node-ring {
      position: absolute;
      left: 50%;
      top: 50%;
      width: 24px;
      height: 24px;
      border-radius: 50%;
      pointer-events: none;
    }
    .map-online .map-node-dot { background: #22c55e; box-shadow: 0 0 14px #22c55e; }
    .map-online .map-node-ring { border: 1.5px solid #22c55e; animation: radar-ping-green 2s ease-out infinite; }
    .map-offline .map-node-dot { background: #ef4444; box-shadow: 0 0 14px #ef4444; }
    .map-offline .map-node-ring { border: 1.5px solid #ef4444; animation: radar-ping-red 2s ease-out infinite; }

    /* 让页面主容器透明并浮在全屏地图上方 */
    #app, main, #user-space-section {
      position: relative;
      z-index: 1;
      background: transparent !important;
    }

    /* 把服务器卡片方块、搜索框、下拉框全部变成通透的半透明毛玻璃 */
    #server-grid > div,
    #server-grid article,
    .server-card,
    #server-search,
    #server-tag-filter,
    #server-sort {
      background-color: rgba(15, 23, 42, 0.28) !important;
      backdrop-filter: blur(5px) !important;
      -webkit-backdrop-filter: blur(5px) !important;
      border-color: rgba(56, 189, 248, 0.25) !important;
    }
  `;
  document.head.appendChild(style);

  // 全屏铺满整个页面的世界地图底层容器
  const container = document.createElement('div');
  container.id = 'cloudssh-world-map-bg';
  container.style.cssText = `
    position: fixed;
    inset: 0;
    width: 100vw;
    height: 100vh;
    z-index: 0;
    pointer-events: none;
    overflow: hidden;
    background: radial-gradient(circle at 50% 45%, rgba(14, 165, 233, 0.08) 0%, rgba(7, 11, 20, 0.96) 80%);
  `;

  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'position: absolute; inset: 0; width: 100%; height: 100%; display: block;';

  const markersLayer = document.createElement('div');
  markersLayer.style.cssText = 'position: absolute; inset: 0; pointer-events: none;';

  container.appendChild(canvas);
  container.appendChild(markersLayer);
  document.body.prepend(container);

  let geoFeatures: GeoFeature[] = [];

  function drawFullScreenMap() {
    const dpr = window.devicePixelRatio || 1;
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (!w || !h) return;

    canvas.width = w * dpr;
    canvas.height = h * dpr;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    // 1. 全屏经纬度网格线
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
      const y = ((90 - lat) / 150) * h;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // 2. 高清矢量陆地与国界轮廓（铺满全屏）
    ctx.fillStyle = 'rgba(30, 41, 59, 0.72)';
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
    ctx.lineWidth = 0.9;
    ctx.lineJoin = 'round';

    const drawRing = (ring: number[][]) => {
      if (!ring.length) return;
      ctx.beginPath();
      let started = false;
      for (let i = 0; i < ring.length; i++) {
        const [lon, lat] = ring[i];
        const clampedLat = Math.max(-60, Math.min(84, lat));
        const x = ((lon + 180) / 360) * w;
        const y = ((90 - clampedLat) / 150) * h;
        if (!started) {
          ctx.moveTo(x, y);
          started = true;
        } else {
          ctx.lineTo(x, y);
        }
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    };

    for (const f of geoFeatures) {
      const name = f.properties?.name || f.properties?.NAME || f.properties?.ADMIN || '';
      if (name === 'Antarctica') continue;
      if (f.geometry.type === 'Polygon') {
        for (const ring of f.geometry.coordinates as number[][][]) {
          drawRing(ring);
        }
      } else if (f.geometry.type === 'MultiPolygon') {
        for (const poly of f.geometry.coordinates as number[][][][]) {
          for (const ring of poly) {
            drawRing(ring);
          }
        }
      }
    }
  }

  async function loadGeoJson() {
    try {
      const res = await fetch('/api/world-map');
      if (!res.ok) return;
      const geo = (await res.json()) as { features?: GeoFeature[] };
      geoFeatures = geo.features || [];
      drawFullScreenMap();
    } catch {
      /* ignore */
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
        const topPct = ((90 - node.lat) / 150) * 100;

        const wrap = document.createElement('div');
        wrap.className = node.online ? 'map-online' : 'map-offline';
        wrap.style.cssText = `position: absolute; left: ${leftPct}%; top: ${topPct}%; pointer-events: auto;`;

        const dot = document.createElement('div');
        dot.className = 'map-node-dot';

        const ring = document.createElement('div');
        ring.className = 'map-node-ring';
        dot.appendChild(ring);

        const label = document.createElement('div');
        const locText = [node.country, node.city].filter(Boolean).join(' · ');
        const statusText = node.online ? '在线' : '离线';
        label.innerHTML = `<span style="color:${node.online ? '#4ade80' : '#f87171'};font-weight:700;">●</span> ${node.name} <span style="opacity:0.85">(${locText} · ${statusText})</span>`;
        label.style.cssText = `
          position: absolute;
          top: 15px;
          left: 50%;
          transform: translateX(-50%);
          background: rgba(15, 23, 42, 0.78);
          backdrop-filter: blur(4px);
          color: #f8fafc;
          font-size: 11px;
          padding: 3px 8px;
          border-radius: 5px;
          white-space: nowrap;
          border: 1px solid ${node.online ? 'rgba(34, 197, 94, 0.55)' : 'rgba(239, 68, 68, 0.55)'};
          box-shadow: 0 4px 12px rgba(0,0,0,0.4);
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

  window.addEventListener('resize', drawFullScreenMap);
  drawFullScreenMap();
  void loadGeoJson();
  void refreshMarkers();
  setInterval(refreshMarkers, 30000);
}
