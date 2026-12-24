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
  geometry?: {
    type: string;
    coordinates: any;
  } | null;
}

interface GeoData {
  features: GeoFeature[];
}

const WORLD_GEOJSON_URL =
  'https://raw.githubusercontent.com/datasets/geo-countries/main/data/countries.geojson';

// 地图显示范围：经度 -180° 到 180°，纬度 -60° 到 85°
const MAP_TOP = 85;
const MAP_BOTTOM = -60;
const MAP_LAT_RANGE = MAP_TOP - MAP_BOTTOM;

export function initWorldMapBackground(): void {
  if (document.getElementById('cloudssh-world-map-bg')) return;

  // ============================
  // 1. 页面样式
  // ============================

  const style = document.createElement('style');

  style.id = 'cloudssh-world-map-style';

  style.textContent = `
    @keyframes radar-ping {
      0% {
        transform: translate(-50%, -50%) scale(0.8);
        opacity: 0.95;
      }
      100% {
        transform: translate(-50%, -50%) scale(3.5);
        opacity: 0;
      }
    }

    .map-node-dot {
      position: absolute;
      width: 11px;
      height: 11px;
      border-radius: 50%;
      transform: translate(-50%, -50%);
      border: 1.5px solid #fff;
      z-index: 5;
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

    .map-online .map-node-dot {
      background: #22c55e;
      box-shadow: 0 0 14px #22c55e;
    }

    .map-online .map-node-ring {
      border: 1.5px solid #22c55e;
      animation: radar-ping 2s ease-out infinite;
    }

    .map-offline .map-node-dot {
      background: #ef4444;
      box-shadow: 0 0 14px #ef4444;
    }

    .map-offline .map-node-ring {
      border: 1.5px solid #ef4444;
      animation: radar-ping 2s ease-out infinite;
    }

    #app, main, #user-space-section {
      background: transparent !important;
    }

    header {
      position: relative;
      z-index: 10;
    }

    #user-space-section > main,
    #user-space-section > div:not(:first-child),
    main > div:has(#server-grid) {
      margin-top: 22vh !important;
      padding-bottom: 16px !important;
      background: transparent !important;
      border: none !important;
    }

    #user-space-section > main div:has(> h1),
    #user-space-section > main div:has(> h2),
    #user-space-section > div:not(:first-child) div:has(> h1),
    #user-space-section > div:not(:first-child) div:has(> h2),
    main > div:has(#server-grid) div:has(> h1),
    main > div:has(#server-grid) div:has(> h2) {
      display: inline-block !important;
      padding: 8px 14px !important;
      border: 1px solid rgba(74,222,128,.45) !important;
      border-radius: 6px !important;
      background: transparent !important;
    }

    #user-space-section h1,
    #user-space-section h2,
    #user-space-section h1 + p,
    #user-space-section h2 + p,
    main > div:has(#server-grid) h1,
    main > div:has(#server-grid) h2 {
      color: #fff !important;
    }

    #server-grid > div,
    #server-grid article,
    .server-card {
      background: transparent !important;
      background-color: transparent !important;
      backdrop-filter: none !important;
      border: 1px solid rgba(74,222,128,.5) !important;
      border-radius: 8px !important;
      box-shadow: 0 0 14px rgba(74,222,128,.08) !important;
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
      color: #fff !important;
    }

    #server-search,
    #server-tag-filter,
    #server-sort,
    #server-grid button,
    #add-server-btn,
    #credentials-btn {
      border: 1px solid rgba(74,222,128,.4) !important;
      border-radius: 6px !important;
    }

    #server-search::placeholder {
      color: rgba(255,255,255,.75) !important;
    }

    #server-grid button:hover,
    #add-server-btn:hover,
    #credentials-btn:hover {
      border-color: rgba(74,222,128,.9) !important;
      background: rgba(74,222,128,.12) !important;
    }

    .cloudssh-map-label {
      position: absolute;
      bottom: 15px;
      left: 50%;
      transform: translateX(-50%);
      background: rgba(5,18,30,.88);
      backdrop-filter: blur(5px);
      font-size: 11px;
      font-weight: 600;
      padding: 4px 8px;
      border-radius: 5px;
      white-space: nowrap;
      border: 1px solid rgba(34,197,94,.55);
      color: #4ade80;
      pointer-events: none;
    }

    .cloudssh-map-loading {
      position: absolute;
      left: 50%;
      top: 50%;
      transform: translate(-50%,-50%);
      color: rgba(56,189,248,.55);
      font-size: 12px;
      pointer-events: none;
    }
  `;

  document.head.appendChild(style);

  // ============================
  // 2. 创建地图背景
  // ============================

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
    background:
      radial-gradient(
        circle at 50% 42%,
        rgba(14,165,233,.10) 0%,
        rgba(7,15,28,.98) 85%
      );
  `;

  const canvas = document.createElement('canvas');

  canvas.style.cssText = `
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    display: block;
  `;

  const markersLayer = document.createElement('div');

  markersLayer.style.cssText = `
    position: absolute;
    inset: 0;
    pointer-events: none;
    overflow: hidden;
  `;

  const loading = document.createElement('div');

  loading.className = 'cloudssh-map-loading';
  loading.textContent = '正在加载高清世界地图...';

  container.appendChild(canvas);
  container.appendChild(markersLayer);
  container.appendChild(loading);

  document.body.prepend(container);

  let worldFeatures: GeoFeature[] = [];

  // ============================
  // 3. 经纬度转换
  // ============================

  function project(lon: number, lat: number) {
    const w = window.innerWidth;
    const h = window.innerHeight;

    return {
      x: ((lon + 180) / 360) * w,
      y: ((MAP_TOP - lat) / MAP_LAT_RANGE) * h
    };
  }

  // ============================
  // 4. 绘制经纬度网格
  // ============================

  function drawGrid(ctx: CanvasRenderingContext2D) {
    const w = window.innerWidth;
    const h = window.innerHeight;

    ctx.save();

    ctx.strokeStyle = 'rgba(56,189,248,.10)';
    ctx.lineWidth = 1;

    for (let lon = -180; lon <= 180; lon += 30) {
      const p = project(lon, 0);

      ctx.beginPath();
      ctx.moveTo(p.x, 0);
      ctx.lineTo(p.x, h);
      ctx.stroke();
    }

    for (let lat = -60; lat <= 80; lat += 30) {
      const p = project(0, lat);

      ctx.beginPath();
      ctx.moveTo(0, p.y);
      ctx.lineTo(w, p.y);
      ctx.stroke();
    }

    ctx.restore();
  }

  // ============================
  // 5. 绘制真实世界国家边界
  // ============================

  function drawRing(
    ctx: CanvasRenderingContext2D,
    coordinates: number[][]
  ) {
    if (!coordinates || coordinates.length < 3) return;

    ctx.beginPath();

    let previousLon: number | null = null;
    let hasSegment = false;

    for (const coordinate of coordinates) {
      const lon = coordinate[0];
      const lat = coordinate[1];

      if (
        !Number.isFinite(lon) ||
        !Number.isFinite(lat) ||
        lat < MAP_BOTTOM ||
        lat > MAP_TOP
      ) {
        previousLon = null;
        hasSegment = false;
        continue;
      }

      const p = project(lon, lat);

      if (
        previousLon !== null &&
        Math.abs(lon - previousLon) > 180
      ) {
        ctx.stroke();
        ctx.beginPath();
        hasSegment = false;
      }

      if (!hasSegment) {
        ctx.moveTo(p.x, p.y);
        hasSegment = true;
      } else {
        ctx.lineTo(p.x, p.y);
      }

      previousLon = lon;
    }

    ctx.stroke();
  }

  function drawPolygon(ctx: CanvasRenderingContext2D, polygon: any) {
    if (!Array.isArray(polygon)) return;

    for (const ring of polygon) {
      drawRing(ctx, ring);
    }
  }

  function drawWorld(ctx: CanvasRenderingContext2D) {
    ctx.save();

    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // 大陆填充
    ctx.fillStyle = 'rgba(24,52,78,.48)';

    // 国家边界
    ctx.strokeStyle = 'rgba(56,189,248,.85)';
    ctx.lineWidth = 0.8;

    for (const feature of worldFeatures) {
      const geometry = feature.geometry;

      if (!geometry) continue;

      const type = geometry.type;
      const coordinates = geometry.coordinates;

      if (type === 'Polygon') {
        for (const ring of coordinates) {
          if (!ring || ring.length < 3) continue;

          ctx.beginPath();

          let first = true;
          let previousLon: number | null = null;

          for (const coordinate of ring) {
            const lon = coordinate[0];
            const lat = coordinate[1];

            if (
              lat < MAP_BOTTOM ||
              lat > MAP_TOP ||
              !Number.isFinite(lon) ||
              !Number.isFinite(lat)
            ) {
              previousLon = null;
              first = true;
              continue;
            }

            const p = project(lon, lat);

            if (
              previousLon !== null &&
              Math.abs(lon - previousLon) > 180
            ) {
              first = true;
            }

            if (first) {
              ctx.moveTo(p.x, p.y);
              first = false;
            } else {
              ctx.lineTo(p.x, p.y);
            }

            previousLon = lon;
          }

          ctx.stroke();
        }
      }

      if (type === 'MultiPolygon') {
        for (const polygon of coordinates) {
          drawPolygon(ctx, polygon);
        }
      }
    }

    ctx.restore();
  }

  // ============================
  // 6. 绘制整体地图
  // ============================

  function drawFullScreenMap() {
    const dpr = window.devicePixelRatio || 1;

    const w = window.innerWidth;
    const h = window.innerHeight;

    if (!w || !h) return;

    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);

    const ctx = canvas.getContext('2d');

    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.clearRect(0, 0, w, h);

    // 海洋背景
    const ocean = ctx.createRadialGradient(
      w * 0.5,
      h * 0.45,
      0,
      w * 0.5,
      h * 0.45,
      Math.max(w, h) * 0.8
    );

    ocean.addColorStop(0, '#071b30');
    ocean.addColorStop(1, '#020914');

    ctx.fillStyle = ocean;
    ctx.fillRect(0, 0, w, h);

    drawGrid(ctx);

    if (worldFeatures.length > 0) {
      drawWorld(ctx);
    }

    // 经纬度刻度
    ctx.save();

    ctx.fillStyle = 'rgba(56,189,248,.85)';
    ctx.font = '11px Arial';
    ctx.textAlign = 'center';

    for (let lon = -180; lon <= 180; lon += 60) {
      const p = project(lon, 0);

      let text = lon === 0
        ? '0°'
        : `${Math.abs(lon)}°${lon < 0 ? 'W' : 'E'}`;

      ctx.fillText(text, p.x, 22);
    }

    ctx.textAlign = 'left';

    for (let lat = -60; lat <= 60; lat += 30) {
      const p = project(0, lat);

      const text = lat === 0
        ? '0°'
        : `${Math.abs(lat)}°${lat > 0 ? 'N' : 'S'}`;

      ctx.fillText(text, 12, p.y - 5);
    }

    ctx.restore();
  }

  // ============================
  // 7. 加载高清地理数据
  // ============================

  async function loadWorldMap() {
    try {
      const response = await fetch(WORLD_GEOJSON_URL, {
        cache: 'force-cache'
      });

      if (!response.ok) {
        throw new Error('世界地图数据加载失败');
      }

      const data = await response.json() as GeoData;

      if (!data.features || !Array.isArray(data.features)) {
        throw new Error('世界地图数据格式错误');
      }

      worldFeatures = data.features;

      loading.remove();

      drawFullScreenMap();

    } catch (error) {
      console.error('[CloudSSH] 世界地图加载失败:', error);

      loading.textContent = '世界地图数据加载失败，请检查网络';

      // 保留深色背景和经纬度网格
      drawFullScreenMap();
    }
  }

  // ============================
  // 8. 自动识别服务器坐标
  // ============================

  function resolveCoords(
    node: MapNode
  ): { lat: number; lon: number } | null {

    let lat = node.lat;
    let lon = node.lon;

    if (lat === null || lon === null) {
      const text = `${node.name} ${node.country} ${node.city}`
        .toLowerCase();

      if (
        text.includes('virginia') ||
        text.includes('弗吉尼亚')
      ) {
        lat = 38.03;
        lon = -78.48;

      } else if (
        text.includes('frankfurt') ||
        text.includes('法兰克福')
      ) {
        lat = 50.11;
        lon = 8.68;

      } else if (
        text.includes('dubai') ||
        text.includes('迪拜')
      ) {
        lat = 25.20;
        lon = 55.27;

      } else if (
        text.includes('singapore') ||
        text.includes('新加坡')
      ) {
        lat = 1.35;
        lon = 103.82;

      } else if (
        text.includes('sao paulo') ||
        text.includes('são paulo') ||
        text.includes('圣保罗')
      ) {
        lat = -23.55;
        lon = -46.63;

      } else if (
        text.includes('johannesburg') ||
        text.includes('约翰内斯堡')
      ) {
        lat = -26.20;
        lon = 28.04;

      } else if (
        text.includes('sydney') ||
        text.includes('悉尼')
      ) {
        lat = -33.87;
        lon = 151.21;

        } else if (
   text.includes('亚洲东南部') ||
   text.includes('亚太地区东南部') ||
   text.includes('亚太东南部')
  ) {
   lat = 1.35;
   lon = 103.82;
  } else if (
   text.includes('亚太地区东北部') ||
   text.includes('亚太东北部') ||
   text.includes('亚洲东北部')
  ) {
   lat = 35.68;
   lon = 139.76;
  } else if (
   text.includes('亚太地区') ||
   text.includes('亚太') ||
   text.includes('亚洲')
  ) {
   lat = 22.31;
   lon = 114.16;


      } else if (
        text.includes('美国') ||
        text.includes('北美')
      ) {
        lat = 37.38;
        lon = -122.08;

      } else if (
        text.includes('欧洲')
      ) {
        lat = 50.11;
        lon = 8.68;
      }
    }

    if (lat === null || lon === null) return null;

    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lon) ||
      lat < -90 ||
      lat > 90 ||
      lon < -180 ||
      lon > 180
    ) {
      return null;
    }

    return { lat, lon };
  }

  // ============================
  // 9. 绘制服务器节点
  // ============================

  async function refreshMarkers() {
    try {
      const response = await fetch(
        '/api/servers/map-status',
        { cache: 'no-store' }
      );

      if (!response.ok) return;

      const data = await response.json() as {
        servers: MapNode[];
      };

      if (!Array.isArray(data.servers)) return;

      markersLayer.innerHTML = '';

      data.servers.forEach((node) => {
        const coords = resolveCoords(node);

        if (!coords) return;

        const p = project(coords.lon, coords.lat);

        const wrap = document.createElement('div');

        wrap.className = node.online
          ? 'map-online'
          : 'map-offline';

        wrap.style.cssText = `
          position: absolute;
          left: ${p.x}px;
          top: ${p.y}px;
          width: 0;
          height: 0;
        `;

        const dot = document.createElement('div');

        dot.className = 'map-node-dot';

        const ring = document.createElement('div');

        ring.className = 'map-node-ring';

        dot.appendChild(ring);

        const label = document.createElement('div');

        label.className = 'cloudssh-map-label';

        const locText = [
          node.country,
          node.city
        ].filter(Boolean).join(' · ');

        // 使用 textContent，避免服务器名称被当作 HTML 执行
        const status = node.online ? '在线' : '离线';

        label.textContent =
          `● ${node.name} (${locText ? locText + ' · ' : ''}${status})`;

        label.style.color = node.online
          ? '#4ade80'
          : '#f87171';

        label.style.borderColor = node.online
          ? 'rgba(34,197,94,.55)'
          : 'rgba(239,68,68,.55)';

        dot.appendChild(label);

        wrap.appendChild(dot);

        markersLayer.appendChild(wrap);
      });

    } catch (error) {
      console.error('[CloudSSH] 服务器节点更新失败:', error);
    }
  }

  // ============================
  // 10. 启动地图
  // ============================

  window.addEventListener(
    'resize',
    drawFullScreenMap
  );

  drawFullScreenMap();

  void loadWorldMap();

  void refreshMarkers();

  // 每30秒刷新服务器在线状态
  window.setInterval(refreshMarkers, 30000);
}
