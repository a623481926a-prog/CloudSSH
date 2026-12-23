interface MapNode {
  id: number;
  name: string;
  country: string;
  city: string;
  lat: number | null;
  lon: number | null;
  online: boolean;
}

const WORLD_MAP_SVG = `
<svg xmlns="http://w3.org" viewBox="0 0 1000 500" style="width:100%;height:100%;display:block;">
  <defs>
    <pattern id="map-grid" width="50" height="50" patternUnits="userSpaceOnUse">
      <path d="M 50 0 L 0 0 0 50" fill="none" stroke="rgba(148, 163, 184, 0.08)" stroke-width="0.6"/>
    </pattern>
  </defs>
  <rect width="1000" height="500" fill="url(#map-grid)"/>
  <line x1="0" y1="250" x2="1000" y2="250" stroke="rgba(148, 163, 184, 0.16)" stroke-dasharray="4 4" stroke-width="0.8"/>
  <g fill="rgba(71, 85, 105, 0.35)" stroke="rgba(148, 163, 184, 0.45)" stroke-width="0.9" stroke-linejoin="round">
    <path d="M350,35 L415,28 L435,58 L395,92 L360,82 Z"/>
    <path d="M75,65 L155,55 L220,62 L285,82 L315,112 L275,148 L252,188 L225,212 L205,232 L182,215 L165,178 L132,145 L95,110 Z"/>
    <path d="M242,248 L288,242 L338,275 L358,318 L332,375 L298,438 L276,445 L268,385 L252,315 L238,272 Z"/>
    <path d="M458,68 L515,58 L565,68 L585,95 L575,132 L542,148 L512,155 L485,152 L462,138 L452,115 L468,92 Z"/>
    <path d="M452,102 L465,98 L468,118 L454,120 Z"/>
    <path d="M458,168 L518,165 L562,185 L592,228 L582,282 L555,342 L525,382 L498,378 L485,315 L465,265 L445,225 Z"/>
    <path d="M598,315 L610,312 L606,352 L594,348 Z"/>
    <path d="M578,65 L685,55 L795,62 L895,78 L925,98 L875,125 L845,158 L818,195 L785,222 L745,232 L715,218 L688,242 L665,215 L635,205 L605,212 L578,185 L568,142 Z"/>
    <path d="M742,248 L772,252 L778,275 L748,272 Z M788,255 L825,258 L832,282 L792,280 Z M815,222 L828,225 L826,245 L812,242 Z"/>
    <path d="M862,135 L876,128 L882,152 L866,162 Z"/>
    <path d="M778,308 L845,302 L882,332 L875,382 L825,392 L775,375 L768,338 Z M902,388 L918,382 L914,415 L898,412 Z"/>
  </g>
</svg>
`;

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
  `;

  const style = document.createElement('style');
  style.textContent = `
    @keyframes map-pulse-green {
      0% { box-shadow: 0 0 0 0 rgba(34, 197, 94, 0.75); }
      70% { box-shadow: 0 0 0 10px rgba(34, 197, 94, 0); }
      100% { box-shadow: 0 0 0 0 rgba(34, 197, 94, 0); }
    }
    @keyframes map-pulse-red {
      0% { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.75); }
      70% { box-shadow: 0 0 0 10px rgba(239, 68, 68, 0); }
      100% { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0); }
    }
    .map-marker-online {
      background: #22c55e;
      animation: map-pulse-green 2s infinite;
    }
    .map-marker-offline {
      background: #ef4444;
      animation: map-pulse-red 2s infinite;
    }
  `;
  document.head.appendChild(style);

  const wrapper = document.createElement('div');
  wrapper.style.cssText = 'position: relative; width: 100vw; max-width: 1440px; aspect-ratio: 2 / 1;';

  const mapLayer = document.createElement('div');
  mapLayer.style.cssText = 'position: absolute; inset: 0;';
  mapLayer.innerHTML = WORLD_MAP_SVG;

  const markersLayer = document.createElement('div');
  markersLayer.style.cssText = 'position: absolute; inset: 0; pointer-events: auto;';

  wrapper.appendChild(mapLayer);
  wrapper.appendChild(markersLayer);
  container.appendChild(wrapper);
  document.body.prepend(container);

  async function refreshMarkers() {
    try {
      const res = await fetch('/api/servers/map-status', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as { servers: MapNode[] };
      markersLayer.innerHTML = '';

      for (const node of data.servers) {
        if (node.lat === null || node.lon === null) continue;
        const leftPct = ((node.lon + 180) / 360) * 100;
        const topPct = ((90 - node.lat) / 180) * 100;

        const dot = document.createElement('div');
        dot.className = node.online ? 'map-marker-online' : 'map-marker-offline';
        dot.style.cssText = `
          position: absolute;
          left: ${leftPct}%;
          top: ${topPct}%;
          width: 10px;
          height: 10px;
          border-radius: 50%;
          transform: translate(-50%, -50%);
          cursor: pointer;
          border: 1.5px solid #ffffff;
          z-index: 2;
        `;

        const label = document.createElement('div');
        const locText = [node.country, node.city].filter(Boolean).join(' · ');
        const statusText = node.online ? '在线' : '离线';
        label.textContent = `${node.name} (${locText}) · ${statusText}`;
        label.style.cssText = `
          position: absolute;
          bottom: 14px;
          left: 50%;
          transform: translateX(-50%);
          background: rgba(15, 23, 42, 0.88);
          color: #f8fafc;
          font-size: 11px;
          line-height: 1.2;
          padding: 3px 8px;
          border-radius: 4px;
          white-space: nowrap;
          border: 1px solid ${node.online ? 'rgba(34, 197, 94, 0.5)' : 'rgba(239, 68, 68, 0.5)'};
          pointer-events: none;
        `;

        dot.appendChild(label);
        markersLayer.appendChild(dot);
      }
    } catch {
      /* ignore */
    }
  }

  void refreshMarkers();
  setInterval(refreshMarkers, 30000);
}
