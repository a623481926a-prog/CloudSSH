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
  [[-168,66],[-140,70],[-95,74],[-65,60],[-54,48],[-70,41],[-81,25],[-97,26],[-84,15],[-78,8],[-92,15],[-105,20],[-117,33],[-124,48],[-138,59],[-166,60]],
  [[-55,60],[-22,70],[-24,82],[-62,81],[-72,77]],
  [[-78,9],[-52,5],[-35,-6],[-41,-22],[-53,-33],[-68,-54],[-75,-48],[-71,-30],[-81,-5]],
  [[-9,37],[-9,43],[2,51],[11,58],[6,63],[25,71],[41,67],[60,60],[60,50],[40,45],[28,41],[23,37],[14,45],[3,42],[-6,36]],
  [[-17,15],[-6,35],[10,37],[32,31],[43,12],[51,12],[40,-16],[35,-25],[18,-34],[12,-16],[9,4],[-8,4]],
  [[28,41],[48,46],[60,68],[105,77],[140,72],[178,66],[162,56],[136,45],[121,40],[121,25],[108,21],[109,12],[103,2],[98,16],[88,22],[78,8],[68,24],[56,26],[48,30],[36,36]],
  [[130,31],[136,34],[141,41],[145,44],[137,37],[130,33]],
  [[114,-22],[131,-12],[142,-11],[153,-28],[145,-38],[131,-32],[115,-34]],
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

    /* 保持顶部状态栏完全原样，不改动任何颜色与位置 */
    #app, main, #user-space-section { background: transparent !important; }
    header { position: relative; z-index: 10; }

    /* 服务器列表区域适当下移一屏展示，不再加整个大外框 */
    #user-space-section > main,
    #user-space-section > div:not(:first-child),
    main > div:has(#server-grid) {
      margin-top: 22vh !important;
      padding-bottom: 16px !important;
      background: transparent !important;
      border: none !important;
    }

    /* 只给“服务器列表 + 管理你的服务器连接”这一小块加上和凭据库一样风格的绿色外框 */
    #user-space-section > main div:has(> h1),
    #user-space-section > main div:has(> h2),
    #user-space-section > div:not(:first-child) div:has(> h1),
    #user-space-section > div:not(:first-child) div:has(> h2),
    main > div:has(#server-grid) div:has(> h1),
    main > div:has(#server-grid) div:has(> h2) {
      display: inline-block !important;
      padding: 8px 14px !important;
      border: 1px solid rgba(74, 222, 128, 0.45) !important;
      border-radius: 6px !important;
      background: transparent !important;
    }

    /* “服务器列表”和“管理你的服务器连接”文字改成科技绿 */
    #user-space-section > main h1,
    #user-space-section > main h2,
    #user-space-section > main h1 + p,
    #user-space-section > main h2 + p,
    #user-space-section > div:not(:first-child) h1,
    #user-space-section > div:not(:first-child) h2,
    #user-space-section > div:not(:first-child) h1 + p,
    #user-space-section > div:not(:first-child) h2 + p,
    main > div:has(#server-grid) h1,
    main > div:has(#server-grid) h2,
    main > div:has(#server-grid) h1 + p,
    main > div:has(#server-grid) h2 + p {
      color: #ffffff !important;
    }

    /* 服务器卡片方块、搜索栏、下拉框、按钮统一全透明 + 绿色边框 + 绿色字体 */
    #server-grid > div,
    #server-grid article,
    .server-card {
      background: transparent !important;
      background-color: transparent !important;
      backdrop-filter: none !important;
      border: 1px solid rgba(74, 222, 128, 0.5) !important;
      border-radius: 8px !important;
      box-shadow: 0 0 14px rgba(74, 222, 128, 0.08) !important;
    }

    #server-grid > div *,
    #server-grid article *,
    .server-card *,
    #server-search,
    #server-tag-filter,
    #server-sort,
    #add-server-btn,
    #credentials-btn {
      background: transparent !important;
      background-color: transparent !important;
      color: #ffffff !important;
    }

    #server-search,
    #server-tag-filter,
    #server-sort,
    #server-grid button,
    #add-server-btn,
    #credentials-btn {
      border: 1px solid rgba(74, 222, 128, 0.4) !important;
      border-radius: 6px !important;
    }
    #server-search::placeholder { color: rgba(255, 255, 255, 0.75) !important; }
    #server-grid button:hover,
    #add-server-btn:hover,
    #credentials-btn:hover {
      border-color: rgba(74, 222, 128, 0.9) !important;
      background: rgba(74, 222, 128, 0.12) !important;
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

  function resolveCoords(node: MapNode, index: number): { lat: number; lon: number } | null {
  let lat = node.lat;
  let lon = node.lon;

  // 如果后端没识别出坐标，根据服务器名称或地区标签自动匹配经纬度（具体分区排在前面）
  if (lat === null || lon === null) {
    const text = `${node.name} ${node.country} ${node.city}`;
    if (text.includes('亚洲东北部')) {
      lat = 35.68; lon = 139.69; // 东京/首尔一带
    } else if (text.includes('亚洲东南部')) {
      lat = 1.35; lon = 103.81;  // 新加坡一带
    } else if (text.includes('亚洲')) {
      lat = 22.31; lon = 114.16; // 香港/东亚中心一带
    } else if (text.includes('美国') || text.includes('北美')) {
      lat = 37.38; lon = -122.08; // 美西硅谷一带
    } else if (text.includes('欧洲')) {
      lat = 50.11; lon = 8.68;   // 法兰克福一带
    }
  }

  if (lat === null || lon === null) return null;

  // 给每台服务器加一点点固定偏移，防止同地区多台服务器重叠在一起
  const offsetLat = ((index % 3) - 1) * 1.2;
  const offsetLon = (((index + 1) % 3) - 1) * 1.5;
  return { lat: lat + offsetLat, lon: lon + offsetLon };
}

function resolveCoords(node: MapNode, index: number): { lat: number; lon: number } | null {
  let lat = node.lat;
  let lon = node.lon;

  // 如果后端没识别出坐标，根据服务器名称或地区标签自动匹配经纬度（具体分区排在前面）
  if (lat === null || lon === null) {
    const text = `${node.name} ${node.country} ${node.city}`;
    if (text.includes('亚洲东北部')) {
      lat = 35.68; lon = 139.69; // 东京/首尔一带
    } else if (text.includes('亚洲东南部')) {
      lat = 1.35; lon = 103.81;  // 新加坡一带
    } else if (text.includes('亚洲')) {
      lat = 22.31; lon = 114.16; // 香港/东亚中心一带
    } else if (text.includes('美国') || text.includes('北美')) {
      lat = 37.38; lon = -122.08; // 美西硅谷一带
    } else if (text.includes('欧洲')) {
      lat = 50.11; lon = 8.68;   // 法兰克福一带
    }
  }

  if (lat === null || lon === null) return null;

  // 给每台服务器加一点点固定偏移，防止同地区多台服务器重叠在一起
  const offsetLat = ((index % 3) - 1) * 1.2;
  const offsetLon = (((index + 1) % 3) - 1) * 1.5;
  return { lat: lat + offsetLat, lon: lon + offsetLon };
}

function resolveCoords(node: MapNode, index: number): { lat: number; lon: number } | null {
  let lat = node.lat;
  let lon = node.lon;

  // 如果后端没识别出坐标，根据服务器名称或地区标签自动匹配经纬度（具体分区排在前面）
  if (lat === null || lon === null) {
    const text = `${node.name} ${node.country} ${node.city}`;
    if (text.includes('亚洲东北部')) {
      lat = 35.68; lon = 139.69; // 东京/首尔一带
    } else if (text.includes('亚洲东南部')) {
      lat = 1.35; lon = 103.81;  // 新加坡一带
    } else if (text.includes('亚洲')) {
      lat = 22.31; lon = 114.16; // 香港/东亚中心一带
    } else if (text.includes('美国') || text.includes('北美')) {
      lat = 37.38; lon = -122.08; // 美西硅谷一带
    } else if (text.includes('欧洲')) {
      lat = 50.11; lon = 8.68;   // 法兰克福一带
    }
  }

  if (lat === null || lon === null) return null;

  // 给每台服务器加一点点固定偏移，防止同地区多台服务器重叠在一起
  const offsetLat = ((index % 3) - 1) * 1.2;
  const offsetLon = (((index + 1) % 3) - 1) * 1.5;
  return { lat: lat + offsetLat, lon: lon + offsetLon };
}

function resolveCoords(node: MapNode, index: number): { lat: number; lon: number } | null {
  let lat = node.lat;
  let lon = node.lon;

  // 如果后端没识别出坐标，根据服务器名称或地区标签自动匹配经纬度（具体分区排在前面）
  if (lat === null || lon === null) {
    const text = `${node.name} ${node.country} ${node.city}`;
    if (text.includes('亚洲东北部')) {
      lat = 35.68; lon = 139.69; // 东京/首尔一带
    } else if (text.includes('亚洲东南部')) {
      lat = 1.35; lon = 103.81;  // 新加坡一带
    } else if (text.includes('亚洲')) {
      lat = 22.31; lon = 114.16; // 香港/东亚中心一带
    } else if (text.includes('美国') || text.includes('北美')) {
      lat = 37.38; lon = -122.08; // 美西硅谷一带
    } else if (text.includes('欧洲')) {
      lat = 50.11; lon = 8.68;   // 法兰克福一带
    }
  }

  if (lat === null || lon === null) return null;

  // 给每台服务器加一点点固定偏移，防止同地区多台服务器重叠在一起
  const offsetLat = ((index % 3) - 1) * 1.2;
  const offsetLon = (((index + 1) % 3) - 1) * 1.5;
  return { lat: lat + offsetLat, lon: lon + offsetLon };
}

async function refreshMarkers() {
  try {
    const res = await fetch('/api/servers/map-status', { cache: 'no-store' });
    if (!res.ok) return;
    const data = (await res.json()) as { servers: MapNode[] };
    markersLayer.innerHTML = '';

    data.servers.forEach((node, index) => {
      const coords = resolveCoords(node, index);
      if (!coords) return;

      const wrap = document.createElement('div');
      wrap.className = node.online ? 'map-online' : 'map-offline';
      wrap.style.cssText = `position:absolute;left:${((coords.lon + 180) / 360) * 100}%;top:${((90 - coords.lat) / 150) * 100}%;`;

      const dot = document.createElement('div');
      dot.className = 'map-node-dot';

      const ring = document.createElement('div');
      ring.className = 'map-node-ring';
      dot.appendChild(ring);

      const label = document.createElement('div');
      const locText = [node.country, node.city].filter(Boolean).join(' · ');
      label.innerHTML = `<span style="color:${node.online ? '#4ade80' : '#f87171'};font-weight:700;">● </span> ${node.name} <span style="opacity:0.85">(${locText ? locText + ' · ' : ''}${node.online ? '在线' : '离线'})</span>`;
      label.style.cssText = `position:absolute;bottom:15px;left:50%;transform:translateX(-50%);background:rgba(15,23,42,0.85);color:${node.online ? '#4ade80' : '#f87171'};font-weight:600;font-size:11px;padding:3px 8px;border-radius:5px;white-space:nowrap;border:1px solid ${node.online ? 'rgba(34,197,94,0.55)' : 'rgba(239,68,68,0.55)'};`;

      dot.appendChild(label);
      wrap.appendChild(dot);
      markersLayer.appendChild(wrap);
    });
  } catch { /* ignore */ }
}

  window.addEventListener('resize', drawFullScreenMap);
  drawFullScreenMap();
  void tryUpgradeHighResMap();
  void refreshMarkers();
  setInterval(refreshMarkers, 30000);
}
