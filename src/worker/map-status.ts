import { connect } from 'cloudflare:sockets';
import { normalizeNetworkHostname, isBlockedIP, isReservedHostname } from './dns-check';

export interface ServerMapStatus {
  id: number;
  name: string;
  country: string;
  city: string;
  lat: number | null;
  lon: number | null;
  online: boolean;
}

async function checkTcpOnline(host: string, port: number): Promise<boolean> {
  const hostname = normalizeNetworkHostname(host);
  if (!hostname || isReservedHostname(hostname) || isBlockedIP(hostname)) return false;
  try {
    const socket = connect({ hostname, port: port || 22 });
    const timeout = new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 3000));
    const connected = socket.opened
      .then(() => {
        socket.close();
        return true;
      })
      .catch(() => false);
    return await Promise.race([connected, timeout]);
  } catch {
    return false;
  }
}

async function getGeoLocation(
  host: string
): Promise<{ country: string; city: string; lat: number | null; lon: number | null }> {
  const hostname = normalizeNetworkHostname(host);
  if (!hostname || isReservedHostname(hostname) || isBlockedIP(hostname)) {
    return { country: 'Unknown', city: '', lat: null, lon: null };
  }
  try {
    const res = await fetch(`https://ipinfo.io{encodeURIComponent(hostname)}/json`, {
      cf: { cacheTtl: 86400, cacheEverything: true },
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return { country: 'Unknown', city: '', lat: null, lon: null };
    const data = await res.json<{ country?: string; city?: string; loc?: string }>();
    let lat: number | null = null;
    let lon: number | null = null;
    if (data.loc) {
      const [la, lo] = data.loc.split(',').map(Number);
      if (Number.isFinite(la) && Number.isFinite(lo)) {
        lat = la;
        lon = lo;
      }
    }
    return { country: data.country || 'Unknown', city: data.city || '', lat, lon };
  } catch {
    return { country: 'Unknown', city: '', lat: null, lon: null };
  }
}

export async function handleMapStatusRequest(
  servers: Array<{ id: number; name: string; host: string; port: number }>
): Promise<Response> {
  const results: ServerMapStatus[] = await Promise.all(
    servers.map(async (s) => {
      const [online, geo] = await Promise.all([
        checkTcpOnline(s.host, s.port),
        getGeoLocation(s.host),
      ]);
      return {
        id: s.id,
        name: s.name,
        country: geo.country,
        city: geo.city,
        lat: geo.lat,
        lon: geo.lon,
        online,
      };
    })
  );
  return Response.json({ servers: results });
}
