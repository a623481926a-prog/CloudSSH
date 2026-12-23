interface MapNode {
  id: number;
  name: string;
  country: string;
  city: string;
  lat: number | null;
  lon: number | null;
  online: boolean;
}

export function initWorldMapBackground(): void {
  if (document.getElementById('cloudssh-world-map-bg')) return;

  const style = document.createElement('style');
  style.textContent = `
    @keyframes radar-ping-green {
      0% { transform: translate(-50%, -50%) scale(0.8); opacity: 0.95; }
      100% { transform: translate(-50%, -50%) scale(3.5); opacity: 0; }
    }
    @keyframes radar-ping-red {
      0% { transform: translate(-50%, -50%) scale(0.8); opacity: 0.95; }
      100% { transform: translate(-50%, -50%) scale(3.5); opacity: 0; }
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

    /* 把服务器列表整体推到页面下方，让出上半屏完整展示世界地图 */
    #user-space-section {
      display: flex !important;
      flex-direction: column !important;
      justify-content: flex-end !important;
      min-height: calc(100vh - 64px) !important;
      padding-top: 52vh !important;
      padding-bottom: 24px !important;
      background: transparent !important;
    }

    #app, main {
      position: relative;
      z-index: 1;
      background: transparent !important;
    }

    /* 服务器方块、搜索栏、下拉框全部设为全透明，不遮挡一丝地图 */
    #server-grid > div,
    #server-grid article,
    .server-card,
    #server-search,
    #server-tag-filter,
    #server-sort {
      background: transparent !important;
      background-color: transparent !important;
      backdrop-filter: none !important;
      -webkit-backdrop-filter: none !important;
      border: 1px solid rgba(56, 189, 248, 0.35) !important;
      box-shadow: none !important;
    }
  `;
  document.head.appendChild(style);

  // 全屏铺满整个页面的世界地图底层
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
    background: radial-gradient(circle at 50% 38%, rgba(14, 165, 233, 0.1) 0%, rgba(7, 11, 20, 0.98) 85%);
  `;

  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'position: absolute; inset: 0; width: 100%; height: 100%; display: block;';

  const markersLayer = document.createElement('div');
  markersLayer.style.cssText = 'position: absolute; inset: 0; pointer-events: none;';

  container.appendChild(canvas);
  container.appendChild(markersLayer);
  document.body.prepend(container);

  let polygons: number[][][] = [];

  // 同时支持解析 TopoJSON (world-atlas) 和 GeoJSON (countries.geo.json)
  function extractPolygons(data: any): number[][][] {
    const result: number[][][] = [];
    if (!data) return result;

    // 情况 A：TopoJSON 格式
    if (data.type === 'Topology' && data.arcs && data.objects) {
      const scale = data.transform?.scale || new Array(1, 1);
const translate = data.transform?.translate || new Array(0, 0);
      const decodedArcs: number[][][] = data.arcs.map((arc: number[][]) => {
        let x = 0;
        let y = 0;
        return arc.map(([dx, dy]) => {
          x += dx;
          y += dy;
          return [x * scale[0] + translate[0], y * scale[1] + translate[1]];
        });
      });

      const stitchRing = (arcIndexes: number[]): number[][] => {
        const ring: number[][] = [];
        for (const idx of arcIndexes) {
          const arc = idx >= 0 ? decodedArcs[idx] : [...decodedArcs[~idx]].reverse();
          if (arc) ring.push(...arc);
        }
        return ring;
      };

      const objKey = Object.keys(data.objects)[0];
      const geometries = data.objects[objKey]?.geometries || [];
      for (const g of geometries) {
        if (g.id === '010' || g.properties?.name === 'Antarctica') continue;
        if (g.type === 'Polygon') {
          for (const ringIdx of g.arcs) result.push(stitchRing(ringIdx));
        } else if (g.type === 'MultiPolygon') {
          for (const polyIdx of g.arcs) {
            for (const ringIdx of polyIdx) result.push(stitchRing(ringIdx));
          }
        }
      }
      return result;
    }

    // 情况 B：标准 GeoJSON 格式
    if (Array.isArray(data.features)) {
      for (const f of data.features) {
        const name = f.properties?.name || f.properties?.NAME || '';
        if (name === 'Antarctica') continue;
        if (f.geometry?.type === 'Polygon') {
          for (const ring of f.geometry.coordinates) result.push(ring);
        } else if (f.geometry?.type === 'MultiPolygon') {
          for (const poly of f.geometry.coordinates) {
            for (const ring of poly) result.push(ring);
          }
        }
      }
    }
    return result;
  }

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

    // 1. 细腻经纬度网格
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
      const y = ((90 - lat) / 150) * h;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // 2. 绘制高清世界各国边界轮廓
    ctx.fillStyle = 'rgba(30, 41, 59, 0.78)';
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.52)';
    ctx.lineWidth = 0.95;
    ctx.lineJoin = 'round';

    for (const ring of polygons) {
      if (!ring || ring.length < 3) continue;
      ctx.beginPath();
      let prevLon = ring[0][0];
      for (let i = 0; i < ring.length; i++) {
        const [lon, lat] = ring[i];
        const clampedLat = Math.max(-60, Math.min(84, lat));
        const x = ((lon + 180) / 360) * w;
        const y = ((90 - clampedLat) / 150) * h;
        // 防止跨越国际日期变更线（180度）时拉出横穿全屏的飞线
        if (i === 0 || Math.abs(lon - prevLon) > 180) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
        prevLon = lon;
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  async function loadMapData() {
    try {
      const res = await fetch('/api/world-map');
      if (!res.ok) return;
      const raw = await res.json();
      polygons = extractPolygons(raw);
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
          bottom: 15px;
          left: 50%;
          transform: translateX(-50%);
          background: rgba(15, 23, 42, 0.85);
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

  window.addEventListener('resize', drawFullScreenMap);
  drawFullScreenMap();
  void loadMapData();
  void refreshMarkers();
  setInterval(refreshMarkers, 30000);
}
