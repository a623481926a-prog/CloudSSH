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
  properties?: { name?: string };
  geometry: {
    type: 'Polygon' | 'MultiPolygon';
    coordinates: number[][][] | number[][][][];
  };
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
    background: radial-gradient(circle at 50% 45%, rgba(14, 165, 233, 0.06) 0%, transparent 70%);
  `;

  const style = document.createElement('style');
  style.textContent = `
    @keyframes radar-ping-green {
      0% { transform: translate(-50%, -50%) scale(0.8); opacity: 0.9; }
      100% { transform: translate(-50%, -50%) scale(2.8); opacity: 0; }
    }
    @keyframes radar-ping-red {
      0% { transform: translate(-50%, -50%) scale(0.8); opacity: 0.9; }
      100% { transform: translate(-50%, -50%) scale(2.8); opacity: 0; }
    }
    .map-node-dot {
      position: absolute;
      width: 9px;
      height: 9px;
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
      width: 18px;
      height: 18px;
      border-radius: 50%;
      pointer-events: none;
    }
    .map-online .map-node-dot { background: #22c55e; box-shadow: 0 0 10px #22c55e; }
    .map-online .map-node-ring { border: 1.5px solid #22c55e; animation: radar-ping-green 2s ease-out infinite; }
    .map-offline .map-node-dot { background: #ef4444; box-shadow: 0 0 10px #ef4444; }
    .map-offline .map-node-ring { border: 1.5px solid #ef4444; animation: radar-ping-red 2s ease-out infinite; }
  `;
  document.head.appendChild(style);

  const stage = document.createElement('div');
  stage.style.cssText = `
    position: relative;
    width: 96vw;
    max-width: 1480px;
    aspect-ratio: 2 / 1;
  `;

  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'position: absolute; inset: 0; width: 100%; height: 100%; display: block;';

  const markersLayer = document.createElement('div');
  markersLayer.style.cssText = 'position: absolute; inset: 0; pointer-events: auto;';

  stage.appendChild(canvas);
  stage.appendChild(markersLayer);
  container.appendChild(stage);
  document.body.prepend(container);

  let geoFeatures: GeoFeature[] = [];

  function drawMap() {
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

    // 1. 绘制细腻的经纬度网格线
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
      const y = ((90 - lat) / 180) * h;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // 2. 绘制高精度各国真实边界
    ctx.fillStyle = 'rgba(30, 41, 59, 0.55)';
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.28)';
    ctx.lineWidth = 0.8;

    const drawRing = (ring: number[][]) => {
      ctx.beginPath();
      for (let i = 0; i < ring.length; i++) {
        const [lon, lat] = ring[i];
        // 裁掉最底部南极洲，视觉比例更舒展
        if (lat < -60) continue;
        const x = ((lon + 180) / 360) * w;
        const y = ((90 - lat) / 155) * h;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    };

    for (const f of geoFeatures) {
      if (f.properties?.name === 'Antarctica') continue;
      if (f.geometry.type === 'Polygon') {
        for (const ring of f.geometry.coordinates as number[][][]) drawRing(ring);
      } else if (f.geometry.type === 'MultiPolygon') {
        for (const poly of f.geometry.coordinates as number[][][][]) {
          for (const ring of poly) drawRing(ring);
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
      drawMap();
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
        label.innerHTML = `<span style="color:${node.online ? '#4ade80' : '#f87171'};font-weight:600;">●</span> ${node.name} <span style="opacity:0.75">(${locText} · ${statusText})</span>`;
        label.style.cssText = `
          position: absolute;
          bottom: 14px;
          left: 50%;
          transform: translateX(-50%);
          background: rgba(15, 23, 42, 0.85);
          backdrop-filter: blur(4px);
          color: #f1f5f9;
          font-size: 11px;
          padding: 3px 8px;
          border-radius: 5px;
          white-space: nowrap;
          border: 1px solid ${node.online ? 'rgba(34, 197, 94, 0.45)' : 'rgba(239, 68, 68, 0.45)'};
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

  window.addEventListener('resize', drawMap);
  void loadGeoJson();
  void refreshMarkers();
  setInterval(refreshMarkers, 30000);
}
