interface MapNode {
  id: number;
  name: string;
  country: string;
  city: string;
  lat: number | null;
  lon: number | null;
  online: boolean;
}

const BUILTIN_POLYGONS: number[][][] = [
  [[-168,66],[-162,70],[-140,70],[-125,70],[-110,74],[-95,74],[-82,70],[-78,62],[-65,60],[-60,54],[-54,48],[-64,44],[-70,41],[-75,38],[-80,32],[-81,25],[-83,29],[-90,29],[-97,26],[-97,20],[-87,21],[-84,15],[-83,10],[-78,8],[-85,11],[-92,15],[-105,20],[-110,24],[-114,31],[-117,33],[-122,37],[-124,42],[-124,48],[-130,54],[-138,59],[-148,61],[-152,58],[-162,55],[-166,60]],
  [[-55,60],[-44,60],[-35,66],[-22,70],[-18,77],[-24,82],[-45,83],[-62,81],[-72,77],[-58,74],[-53,68]],
  [[-85,22],[-79,23],[-74,20],[-78,20],[-84,21]],
  [[-78,9],[-75,11],[-71,12],[-62,10],[-52,5],[-48,0],[-35,-6],[-35,-10],[-39,-15],[-41,-22],[-48,-26],[-53,-33],[-58,-38],[-63,-41],[-66,-47],[-68,-54],[-72,-54],[-75,-48],[-73,-40],[-71,-30],[-70,-18],[-76,-14],[-81,-5],[-80,1],[-78,8]],
  [[-9,37],[-9,43],[-2,43],[-4,48],[2,51],[5,53],[9,54],[8,57],[11,58],[5,60],[6,63],[14,68],[25,71],[31,70],[41,67],[44,68],[58,70],[60,60],[60,50],[48,46],[40,45],[36,45],[30,46],[28,41],[26,40],[23,37],[20,39],[18,41],[14,45],[12,44],[16,38],[15,40],[10,44],[6,43],[3,42],[-2,36],[-6,36]],
  [[-6,50],[-5,55],[-3,58],[0,58],[2,53],[1,51],[-2,50]],
  [[-10,52],[-9,55],[-6,55],[-6,52]],
  [[-24,64],[-14,64],[-14,66],[-23,66]],
  [[-17,15],[-16,21],[-13,27],[-6,35],[0,36],[10,37],[11,33],[20,32],[25,31],[32,31],[34,28],[38,21],[43,12],[51,12],[49,5],[41,-2],[40,-10],[40,-16],[35,-20],[35,-25],[31,-30],[25,-34],[18,-34],[17,-29],[14,-22],[12,-16],[12,-6],[9,0],[9,4],[4,5],[-4,5],[-8,4],[-13,9]],
  [[44,-25],[47,-25],[50,-16],[49,-12],[46,-16],[44,-21]],
  [[28,41],[35,42],[41,41],[48,46],[60,50],[60,68],[72,72],[85,74],[105,77],[120,73],[140,72],[160,69],[178,66],[170,60],[162,56],[156,51],[142,54],[136,45],[131,42],[129,35],[126,35],[125,40],[121,40],[118,38],[122,37],[120,35],[122,31],[121,25],[117,23],[110,20],[108,21],[106,17],[109,12],[105,9],[103,2],[100,6],[98,16],[94,16],[91,22],[88,22],[85,19],[80,13],[78,8],[75,13],[72,20],[68,24],[62,25],[56,26],[51,29],[48,30],[50,26],[55,24],[59,22],[54,17],[44,13],[42,17],[38,22],[35,28],[35,32],[36,36],[32,36],[27,37]],
  [[130,31],[132,33],[136,34],[140,36],[141,41],[145,44],[141,45],[140,42],[137,37],[132,35],[130,33]],
  [[120,22],[122,22],[122,25],[120,25]],
  [[95,5],[100,2],[105,-5],[103,-6],[97,1]],
  [[106,-6],[114,-7],[114,-8],[106,-7]],
  [[109,1],[115,5],[118,5],[118,-3],[112,-4],[109,-1]],
  [[120,6],[126,7],[125,11],[122,14],[120,18],[122,18],[120,14],[120,9]],
  [[131,-1],[141,-3],[148,-7],[150,-10],[142,-9],[136,-5],[131,-3]],
  [[114,-22],[122,-17],[126,-14],[131,-12],[136,-12],[136,-15],[141,-17],[142,-11],[146,-19],[150,-23],[153,-28],[150,-37],[145,-38],[139,-35],[136,-35],[131,-32],[123,-34],[115,-34],[113,-26]],
  [[167,-46],[171,-44],[174,-41],[172,-41],[168,-44]],
  [[174,-41],[178,-38],[174,-35],[173,-37],[175,-40]],
];

export function initWorldMapBackground(): void {
  if (document.getElementById('cloudssh-world-map-bg')) return;

  const style = document.createElement('style');
  style.textContent = `
    @keyframes radar-ping { 0% { transform: translate(-50%, -50%) scale(0.8); opacity: 0.95; } 100% { transform: translate(-50%, -50%) scale(3.5); opacity: 0; } }
    .map-node-dot { position: absolute; width: 11px; height: 11px; border-radius: 50%; transform: translate(-50%, -50%); border: 1.5px solid #fff; z-index: 5; }
    .map-node-ring { position: absolute; left: 50%; top: 50%; width: 24px; height: 24px; border-radius: 50%; pointer-events: none; }
    .map-online .map-node-dot { background: #22c55e; box-shadow: 0 0 14px #22c55e; }
    .map-online .map-node-ring { border: 1.5px solid #22c55e; animation: radar-ping 2s ease-out infinite; }
    .map-offline .map-node-dot { background: #ef4444; box-shadow: 0 0 14px #ef4444; }
    .map-offline .map-node-ring { border: 1.5px solid #ef4444; animation: radar-ping 2s ease-out infinite; }
    #app, main, #user-space-section { background: transparent !important; }
    #user-space-section > header, header { position: relative; z-index: 10; }
    #user-space-section > div:last-of-type, #user-space-section > section:last-of-type { margin-top: 48vh !important; }
    #server-grid > div, #server-grid article, .server-card, #server-search, #server-tag-filter, #server-sort {
      background: transparent !important; background-color: transparent !important; backdrop-filter: none !important;
      border: 1px solid rgba(56, 189, 248, 0.38) !important; box-shadow: none !important;
    }
  `;
  document.head.appendChild(style);

  const container = document.createElement('div');
  container.id = 'cloudssh-world-map-bg';
  container.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;z-index:0;pointer-events:none;overflow:hidden;background:radial-gradient(circle at 50% 42%,rgba(14,165,233,0.08) 0%,rgba(7,11,20,0.98) 85%);';

  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;';
  const markersLayer = document.createElement('div');
  markersLayer.style.cssText = 'position:absolute;inset:0;pointer-events:none;';
  container.appendChild(canvas);
  container.appendChild(markersLayer);
  document.body.prepend(container);

  let activePolygons: number[][][] = BUILTIN_POLYGONS;

  function drawFullScreenMap() {
    const dpr = window.devicePixelRatio || 1;
    const w = window.innerWidth, h = window.innerHeight;
    if (!w || !h) return;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.07)';
    ctx.lineWidth = 1;
    for (let lon = -150; lon <= 150; lon += 30) {
      const x = ((lon + 180) / 360) * w;
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let lat = -60; lat <= 60; lat += 30) {
      const y = ((90 - lat) / 150) * h;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }

    ctx.fillStyle = 'rgba(30, 41, 59, 0.82)';
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.58)';
    ctx.lineWidth = 1.1;
    ctx.lineJoin = 'round';

    for (const ring of activePolygons) {
      if (!ring || ring.length < 3) continue;
      ctx.beginPath();
      let prevLon = ring[0][0];
      for (let i = 0; i < ring.length; i++) {
        const [lon, lat] = ring[i];
        const clampedLat = Math.max(-60, Math.min(84, lat));
        const x = ((lon + 180) / 360) * w;
        const y = ((90 - clampedLat) / 150) * h;
        if (i === 0 || Math.abs(lon - prevLon) > 180) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
        prevLon = lon;
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  async function tryUpgradeHighResMap() {
    try {
      const url = 'https://fastly.' + 'jsdelivr.net/gh/apache/echarts-website@asf-site/examples/data/asset/geo/world.json';
      const res = await fetch(url);
      if (!res.ok) return;
      const geo = (await res.json()) as { features?: Array<{ properties?: { name?: string }; geometry?: { type: string; coordinates: any } }> };
      const parsed: number[][][] = [];
      for (const f of geo.features || []) {
        if (f.properties?.name === 'Antarctica') continue;
        if (f.geometry?.type === 'Polygon') parsed.push(...f.geometry.coordinates);
        else if (f.geometry?.type === 'MultiPolygon') f.geometry.coordinates.forEach((p: any) => parsed.push(...p));
      }
      if (parsed.length > 20) { activePolygons = parsed; drawFullScreenMap(); }
    } catch { /* 保留内置精细轮廓 */ }
  }

  async function refreshMarkers() {
    try {
      const res = await fetch('/api/servers/map-status', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as { servers: MapNode[] };
      markersLayer.innerHTML = '';
      for (const node of data.servers) {
        if (node.lat === null || node.lon === null) continue;
        const wrap = document.createElement('div');
        wrap.className = node.online ? 'map-online' : 'map-offline';
        wrap.style.cssText = `position:absolute;left:${((node.lon + 180) / 360) * 100}%;top:${((90 - node.lat) / 150) * 100}%;`;

        const dot = document.createElement('div');
        dot.className = 'map-node-dot';
        const ring = document.createElement('div');
        ring.className = 'map-node-ring';
        dot.appendChild(ring);

        const label = document.createElement('div');
        const locText = [node.country, node.city].filter(Boolean).join(' · ');
        label.innerHTML = `<span style="color:${node.online ? '#4ade80' : '#f87171'};font-weight:700;">●</span> ${node.name} <span style="opacity:0.85">(${locText} · ${node.online ? '在线' : '离线'})</span>`;
        label.style.cssText = `position:absolute;bottom:15px;left:50%;transform:translateX(-50%);background:rgba(15,23,42,0.85);color:#f8fafc;font-size:11px;padding:3px 8px;border-radius:5px;white-space:nowrap;border:1px solid ${node.online ? 'rgba(34,197,94,0.55)' : 'rgba(239,68,68,0.55)'};`;

        dot.appendChild(label);
        wrap.appendChild(dot);
        markersLayer.appendChild(wrap);
      }
    } catch { /* ignore */ }
  }

  window.addEventListener('resize', drawFullScreenMap);
  drawFullScreenMap();
  void tryUpgradeHighResMap();
  void refreshMarkers();
  setInterval(refreshMarkers, 30000);
}
