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

  const panel = document.createElement('div');
  panel.id = 'cloudssh-world-map-panel';
  panel.style.cssText = `
    width: 100%;
    max-width: 1280px;
    margin: 0 auto 24px auto;
    border-radius: 12px;
    border: 1px solid rgba(56, 189, 248, 0.25);
    background: radial-gradient(circle at 50% 45%, rgba(15, 23, 42, 0.85) 0%, rgba(8, 12, 20, 0.96) 100%);
    box-shadow: 0 10px 32px rgba(0, 0, 0, 0.4);
    overflow: hidden;
    position: relative;
  `;

  const headerBar = document.createElement('div');
  headerBar.style.cssText = `
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 9px 16px;
    border-bottom: 1px solid rgba(148, 163, 184, 0.14);
    font-size: 12px;
    color: #94a3b8;
  `;
  headerBar.innerHTML = `
    <span style="font-weight: 600; color: #e2e8f0; letter-spacing: 0.04em;">GLOBAL NODES RADAR · 全球服务器分布</span>
    <span id="cloudssh-map-summary">正在检测节点状态...</span>
  `;

  const stage = document.createElement('div');
  stage.style.cssText = `
    position: relative;
    width: 100%;
    height: 340px;
  `;

  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'position: absolute; inset: 0; width: 100%; height: 100%; display: block;';

  const markersLayer = document.createElement('div');
  markersLayer.style.cssText = 'position: absolute; inset: 0;';

  stage.appendChild(canvas);
  stage.appendChild(markersLayer);
  panel.appendChild(headerBar);
  panel.appendChild(stage);

  let geoFeatures: GeoFeature[] = [];

  function mountPanel() {
    const serverGrid = document.getElementById('server-grid');
    const userSpace = document.getElementById('user-space-section');
    if (serverGrid && serverGrid.parentElement) {
      const container = serverGrid.parentElement;
      container.insertBefore(panel, container.firstChild);
    } else if (userSpace) {
      userSpace.insertBefore(panel, userSpace.firstChild);
    } else {
      document.body.prepend(panel);
    }
    drawVectorMap();
  }

  function drawVectorMap() {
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

    // 1. 经纬度网格线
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

    // 2. 高清矢量陆地填充与精细国界描边
    ctx.fillStyle = 'rgba(30, 41, 59, 0.85)';
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.42)';
    ctx.lineWidth = 0.85;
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
      drawVectorMap();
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

      let onlineCount = 0;
      let offlineCount = 0;

      for (const node of data.servers) {
        if (node.online) onlineCount++;
        else offlineCount++;

        if (node.lat === null || node.lon === null) continue;
        const leftPct = ((node.lon + 180) / 360) * 100;
        const topPct = ((90 - node.lat) / 150) * 100;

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

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountPanel);
  } else {
    setTimeout(mountPanel, 100);
  }

  window.addEventListener('resize', drawVectorMap);
  void loadGeoJson();
  void refreshMarkers();
  setInterval(refreshMarkers, 30000);
}
