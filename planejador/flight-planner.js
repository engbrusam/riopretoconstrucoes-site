(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.WaypointPlanner = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const EARTH_RADIUS = 6371000;

  function toNumber(value, fallback) {
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
  }

  function normalizeRing(points) {
    if (!Array.isArray(points)) throw new Error('Poligonal inválida.');
    const cleaned = points
      .map((p) => ({
        lat: toNumber(p.lat, NaN),
        lon: toNumber(p.lon ?? p.lng, NaN),
        altitude: toNumber(p.altitude, 0),
      }))
      .filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lon));

    if (cleaned.length > 1) {
      const first = cleaned[0];
      const last = cleaned[cleaned.length - 1];
      if (Math.abs(first.lat - last.lat) < 1e-10 && Math.abs(first.lon - last.lon) < 1e-10) {
        cleaned.pop();
      }
    }

    const unique = [];
    for (const p of cleaned) {
      const prev = unique[unique.length - 1];
      if (!prev || Math.abs(prev.lat - p.lat) > 1e-10 || Math.abs(prev.lon - p.lon) > 1e-10) {
        unique.push(p);
      }
    }
    if (unique.length < 3) throw new Error('A poligonal precisa ter pelo menos 3 pontos.');
    return unique;
  }

  function createProjector(ring) {
    const lat0 = ring.reduce((sum, p) => sum + p.lat, 0) / ring.length;
    const lon0 = ring.reduce((sum, p) => sum + p.lon, 0) / ring.length;
    const lat0Rad = lat0 * Math.PI / 180;
    const cosLat = Math.max(1e-8, Math.cos(lat0Rad));

    return {
      lat0,
      lon0,
      forward(p) {
        return {
          x: EARTH_RADIUS * ((p.lon - lon0) * Math.PI / 180) * cosLat,
          y: EARTH_RADIUS * ((p.lat - lat0) * Math.PI / 180),
          altitude: toNumber(p.altitude, 0),
        };
      },
      inverse(p) {
        return {
          lon: lon0 + (p.x / (EARTH_RADIUS * cosLat)) * 180 / Math.PI,
          lat: lat0 + (p.y / EARTH_RADIUS) * 180 / Math.PI,
          altitude: toNumber(p.altitude, 0),
        };
      },
    };
  }

  function signedAreaXY(points) {
    let area = 0;
    for (let i = 0; i < points.length; i += 1) {
      const a = points[i];
      const b = points[(i + 1) % points.length];
      area += a.x * b.y - b.x * a.y;
    }
    return area / 2;
  }

  function polygonArea(points) {
    const ring = normalizeRing(points);
    const projector = createProjector(ring);
    return Math.abs(signedAreaXY(ring.map(projector.forward)));
  }

  function lineIntersection(p1, d1, p2, d2) {
    const det = d1.x * d2.y - d1.y * d2.x;
    if (Math.abs(det) < 1e-9) return null;
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const t = (dx * d2.y - dy * d2.x) / det;
    return { x: p1.x + t * d1.x, y: p1.y + t * d1.y };
  }

  function bufferRing(points, distanceMeters) {
    const ring = normalizeRing(points);
    const distance = Math.max(0, toNumber(distanceMeters, 0));
    if (distance <= 0) return ring.map((p) => ({ ...p }));

    const projector = createProjector(ring);
    const xy = ring.map(projector.forward);
    const ccw = signedAreaXY(xy) > 0;
    const result = [];

    for (let i = 0; i < xy.length; i += 1) {
      const prev = xy[(i - 1 + xy.length) % xy.length];
      const curr = xy[i];
      const next = xy[(i + 1) % xy.length];

      const e1 = { x: curr.x - prev.x, y: curr.y - prev.y };
      const e2 = { x: next.x - curr.x, y: next.y - curr.y };
      const l1 = Math.hypot(e1.x, e1.y) || 1;
      const l2 = Math.hypot(e2.x, e2.y) || 1;
      e1.x /= l1; e1.y /= l1;
      e2.x /= l2; e2.y /= l2;

      const n1 = ccw ? { x: e1.y, y: -e1.x } : { x: -e1.y, y: e1.x };
      const n2 = ccw ? { x: e2.y, y: -e2.x } : { x: -e2.y, y: e2.x };
      const p1 = { x: curr.x + n1.x * distance, y: curr.y + n1.y * distance };
      const p2 = { x: curr.x + n2.x * distance, y: curr.y + n2.y * distance };
      let offset = lineIntersection(p1, e1, p2, e2);

      if (!offset || Math.hypot(offset.x - curr.x, offset.y - curr.y) > distance * 4) {
        let nx = n1.x + n2.x;
        let ny = n1.y + n2.y;
        const nl = Math.hypot(nx, ny) || 1;
        nx /= nl; ny /= nl;
        offset = { x: curr.x + nx * distance, y: curr.y + ny * distance };
      }
      result.push(projector.inverse({ ...offset, altitude: ring[i].altitude }));
    }
    return result;
  }

  function longestEdgeAngleXY(xy) {
    let bestLength = -1;
    let bestAngle = 0;
    for (let i = 0; i < xy.length; i += 1) {
      const a = xy[i];
      const b = xy[(i + 1) % xy.length];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const length = Math.hypot(dx, dy);
      if (length > bestLength) {
        bestLength = length;
        bestAngle = Math.atan2(dy, dx);
      }
    }
    return { angle: bestAngle, length: Math.max(0, bestLength) };
  }

  function rotateToUV(p, angle) {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    return { u: p.x * c + p.y * s, v: -p.x * s + p.y * c };
  }

  function rotateFromUV(p, angle) {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    return { x: p.u * c - p.v * s, y: p.u * s + p.v * c };
  }

  function scanlineSegments(uvRing, v) {
    const intersections = [];
    for (let i = 0; i < uvRing.length; i += 1) {
      const a = uvRing[i];
      const b = uvRing[(i + 1) % uvRing.length];
      const crosses = (a.v <= v && b.v > v) || (b.v <= v && a.v > v);
      if (!crosses) continue;
      const t = (v - a.v) / (b.v - a.v);
      intersections.push(a.u + t * (b.u - a.u));
    }
    intersections.sort((a, b) => a - b);
    const segments = [];
    for (let i = 0; i + 1 < intersections.length; i += 2) {
      if (intersections[i + 1] - intersections[i] > 0.5) {
        segments.push([intersections[i], intersections[i + 1]]);
      }
    }
    return segments;
  }

  function haversineDistance(a, b) {
    const p1 = a.lat * Math.PI / 180;
    const p2 = b.lat * Math.PI / 180;
    const dp = (b.lat - a.lat) * Math.PI / 180;
    const dl = (b.lon - a.lon) * Math.PI / 180;
    const x = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
    return EARTH_RADIUS * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
  }

  function calculateRouteDistance(waypoints) {
    let total = 0;
    for (let i = 0; i + 1 < waypoints.length; i += 1) total += haversineDistance(waypoints[i], waypoints[i + 1]);
    return total;
  }

  function reverseFlightPlan(plan) {
    if (!plan || !Array.isArray(plan.waypoints) || plan.waypoints.length < 2) {
      throw new Error('Gere uma rota antes de trocar o início e o fim.');
    }

    const waypoints = plan.waypoints.slice().reverse().map((point, index) => ({
      ...point,
      routeIndex: index,
    }));
    const flightLines = Array.isArray(plan.flightLines)
      ? plan.flightLines.slice().reverse().map((line) => line.slice().reverse())
      : [];
    const speed = Math.max(0.5, toNumber(plan.config && plan.config.speed, 11));
    const routeDistance = calculateRouteDistance(waypoints);

    return {
      ...plan,
      waypoints,
      flightLines,
      routeDistance,
      durationSeconds: Math.round(routeDistance / speed),
      routeReversed: !Boolean(plan.routeReversed),
    };
  }

  function generateFlightPlan(points, config) {
    const originalRing = normalizeRing(points);
    const altitude = Math.max(1, toNumber(config.altitude, 120));
    const speed = Math.max(0.5, toNumber(config.speed, 11));
    const lineSpacing = Math.max(1, toNumber(config.lineSpacing, 50));
    const buffer = Math.max(0, toNumber(config.buffer, 0));
    const pairSpacing = Math.max(0, toNumber(config.pairSpacing, 4));
    const bufferedRing = bufferRing(originalRing, buffer);
    const projector = createProjector(bufferedRing);
    const xy = bufferedRing.map(projector.forward);
    const auto = longestEdgeAngleXY(xy);

    let angle = auto.angle;
    if (config.directionMode === 'manual') {
      const bearing = toNumber(config.bearing, 0);
      angle = (90 - bearing) * Math.PI / 180;
    }

    const uv = xy.map((p) => rotateToUV(p, angle));
    const minV = Math.min(...uv.map((p) => p.v));
    const maxV = Math.max(...uv.map((p) => p.v));
    const spanV = maxV - minV;
    const scanValues = [];

    if (spanV <= lineSpacing) {
      scanValues.push((minV + maxV) / 2);
    } else {
      const first = minV + lineSpacing / 2;
      for (let v = first; v < maxV - 1e-6; v += lineSpacing) scanValues.push(v);
      if (!scanValues.length) scanValues.push((minV + maxV) / 2);
    }

    const waypoints = [];
    const flightLines = [];
    let lineNumber = 0;

    for (const v of scanValues) {
      let segments = scanlineSegments(uv, v);
      if (!segments.length) continue;
      const forward = lineNumber % 2 === 0;
      if (!forward) segments = segments.slice().reverse();

      for (let segmentIndex = 0; segmentIndex < segments.length; segmentIndex += 1) {
        const [low, high] = segments[segmentIndex];
        const startU = forward ? low : high;
        const endU = forward ? high : low;
        const sign = endU >= startU ? 1 : -1;
        const length = Math.abs(endU - startU);
        let us;
        if (pairSpacing > 0 && length > pairSpacing * 2 + 1) {
          us = [startU, startU + sign * pairSpacing, endU - sign * pairSpacing, endU];
        } else {
          us = [startU, endU];
        }

        const lineWaypoints = us.map((u) => {
          const geo = projector.inverse(rotateFromUV({ u, v }, angle));
          return {
            lat: Number(geo.lat.toFixed(8)),
            lon: Number(geo.lon.toFixed(8)),
            altitude,
            altitude_mode: 'relativeToStartPoint',
            line: lineNumber,
            segment: segmentIndex,
          };
        });
        waypoints.push(...lineWaypoints);
        flightLines.push(lineWaypoints);
      }
      lineNumber += 1;
    }

    if (waypoints.length < 2) throw new Error('Não foi possível criar linhas de voo dentro da poligonal.');

    const distance = calculateRouteDistance(waypoints);
    const durationSeconds = Math.round(distance / speed);
    const autoBearing = (90 - auto.angle * 180 / Math.PI + 360) % 360;
    const usedBearing = (90 - angle * 180 / Math.PI + 360) % 360;

    return {
      originalRing,
      bufferedRing,
      waypoints,
      flightLines,
      areaOriginal: polygonArea(originalRing),
      areaBuffered: polygonArea(bufferedRing),
      routeDistance: distance,
      durationSeconds,
      lineCount: lineNumber,
      autoBearing,
      usedBearing,
      routeReversed: false,
      config: { ...config, altitude, speed, lineSpacing, buffer, pairSpacing },
    };
  }

  function escapeXml(value) {
    return String(value ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&apos;');
  }

  function buildPreviewKml(plan, operationName) {
    const name = escapeXml(operationName || 'Plano de voo Rio Preto');
    const closeRing = (ring) => [...ring, ring[0]].map((p) => `${p.lon},${p.lat},0`).join(' ');
    const route = plan.waypoints.map((p) => `${p.lon},${p.lat},${p.altitude}`).join('\n          ');
    const waypointMarks = plan.waypoints.map((p, i) => `
    <Placemark><name>WP ${i + 1}</name><Point><altitudeMode>relativeToGround</altitudeMode><coordinates>${p.lon},${p.lat},${p.altitude}</coordinates></Point></Placemark>`).join('');

    return `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <name>${name}</name>
    <Style id="area"><LineStyle><color>ff2b7a3f</color><width>3</width></LineStyle><PolyStyle><color>332b7a3f</color></PolyStyle></Style>
    <Style id="buffer"><LineStyle><color>ff00a5ff</color><width>2</width></LineStyle><PolyStyle><color>1600a5ff</color></PolyStyle></Style>
    <Style id="route"><LineStyle><color>ff00ffff</color><width>4</width></LineStyle></Style>
    <Placemark><name>Área solicitada</name><styleUrl>#area</styleUrl><Polygon><outerBoundaryIs><LinearRing><coordinates>${closeRing(plan.originalRing)}</coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark>
    <Placemark><name>Área de voo com buffer</name><styleUrl>#buffer</styleUrl><Polygon><outerBoundaryIs><LinearRing><coordinates>${closeRing(plan.bufferedRing)}</coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark>
    <Placemark><name>Rota</name><styleUrl>#route</styleUrl><LineString><tessellate>1</tessellate><altitudeMode>relativeToGround</altitudeMode><coordinates>
          ${route}
        </coordinates></LineString></Placemark>${waypointMarks}
  </Document>
</kml>`;
  }

  function buildTemplateKml(config) {
    const now = Date.now();
    const author = escapeXml(config.author || 'Rio Preto Construções');
    return `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2" xmlns:wpml="http://www.uav.com/wpmz/1.0.2">
  <Document>
    <wpml:author>${author}</wpml:author>
    <wpml:createTime>${now}</wpml:createTime>
    <wpml:updateTime>${now}</wpml:updateTime>
    <wpml:missionConfig>
      <wpml:flyToWaylineMode>safely</wpml:flyToWaylineMode>
      <wpml:finishAction>${escapeXml(config.finishAction || 'goHome')}</wpml:finishAction>
      <wpml:exitOnRCLost>executeLostAction</wpml:exitOnRCLost>
      <wpml:executeRCLostAction>goBack</wpml:executeRCLostAction>
      <wpml:globalTransitionalSpeed>${toNumber(config.transitionalSpeed, 2.5)}</wpml:globalTransitionalSpeed>
      <wpml:droneInfo><wpml:droneEnumValue>${toNumber(config.droneEnum, 68)}</wpml:droneEnumValue><wpml:droneSubEnumValue>${toNumber(config.droneSubEnum, 0)}</wpml:droneSubEnumValue></wpml:droneInfo>
    </wpml:missionConfig>
  </Document>
</kml>`;
  }

  function buildWaylinesWpml(plan, config) {
    const speed = Math.max(0.5, toNumber(config.speed, 11));
    const transitionalSpeed = Math.max(0.5, toNumber(config.transitionalSpeed, 2.5));
    const gimbalPitch = Math.max(-90, Math.min(30, toNumber(config.gimbalPitch, -90)));
    const placemarks = plan.waypoints.map((wp, index) => {
      const turnMode = index === 0 ? 'toPointAndStopWithContinuityCurvature' : 'toPointAndPassWithContinuityCurvature';
      return `      <Placemark>
        <wpml:index>${index}</wpml:index>
        <Point><coordinates>\n            ${wp.lon},${wp.lat}\n          </coordinates></Point>
        <wpml:executeHeight>${wp.altitude}</wpml:executeHeight>
        <wpml:waypointSpeed>${speed}</wpml:waypointSpeed>
        <wpml:waypointHeadingParam>
          <wpml:waypointHeadingMode>followWayline</wpml:waypointHeadingMode>
          <wpml:waypointHeadingAngle>0</wpml:waypointHeadingAngle>
          <wpml:waypointPoiPoint>0.000000,0.000000,0.000000</wpml:waypointPoiPoint>
          <wpml:waypointHeadingAngleEnable>1</wpml:waypointHeadingAngleEnable>
          <wpml:waypointHeadingPathMode>followBadArc</wpml:waypointHeadingPathMode>
          <wpml:waypointHeadingPoiIndex>0</wpml:waypointHeadingPoiIndex>
        </wpml:waypointHeadingParam>
        <wpml:waypointTurnParam><wpml:waypointTurnMode>${turnMode}</wpml:waypointTurnMode><wpml:waypointTurnDampingDist>0</wpml:waypointTurnDampingDist></wpml:waypointTurnParam>
        <wpml:useStraightLine>0</wpml:useStraightLine>
        <wpml:waypointGimbalHeadingParam><wpml:waypointGimbalPitchAngle>${gimbalPitch}</wpml:waypointGimbalPitchAngle><wpml:waypointGimbalYawAngle>0</wpml:waypointGimbalYawAngle></wpml:waypointGimbalHeadingParam>
      </Placemark>`;
    }).join('\n');

    return `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2" xmlns:wpml="http://www.uav.com/wpmz/1.0.2">
  <Document>
    <wpml:missionConfig>
      <wpml:flyToWaylineMode>safely</wpml:flyToWaylineMode>
      <wpml:finishAction>${escapeXml(config.finishAction || 'goHome')}</wpml:finishAction>
      <wpml:exitOnRCLost>executeLostAction</wpml:exitOnRCLost>
      <wpml:executeRCLostAction>goBack</wpml:executeRCLostAction>
      <wpml:globalTransitionalSpeed>${transitionalSpeed}</wpml:globalTransitionalSpeed>
      <wpml:droneInfo><wpml:droneEnumValue>${toNumber(config.droneEnum, 68)}</wpml:droneEnumValue><wpml:droneSubEnumValue>${toNumber(config.droneSubEnum, 0)}</wpml:droneSubEnumValue></wpml:droneInfo>
    </wpml:missionConfig>
    <Folder>
      <wpml:templateId>0</wpml:templateId>
      <wpml:executeHeightMode>relativeToStartPoint</wpml:executeHeightMode>
      <wpml:waylineId>0</wpml:waylineId>
      <wpml:distance>${Math.round(plan.routeDistance)}</wpml:distance>
      <wpml:duration>${plan.durationSeconds}</wpml:duration>
      <wpml:autoFlightSpeed>${transitionalSpeed}</wpml:autoFlightSpeed>
${placemarks}
    </Folder>
  </Document>
</kml>`;
  }

  async function buildDjiKmz(plan, config, JSZipCtor) {
    const Zip = JSZipCtor || (typeof JSZip !== 'undefined' ? JSZip : null);
    if (!Zip) throw new Error('Biblioteca JSZip não carregada.');
    const zip = new Zip();
    zip.file('wpmz/template.kml', buildTemplateKml(config));
    zip.file('wpmz/waylines.wpml', buildWaylinesWpml(plan, config));
    return zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } });
  }

  return {
    normalizeRing,
    polygonArea,
    bufferRing,
    generateFlightPlan,
    reverseFlightPlan,
    calculateRouteDistance,
    buildPreviewKml,
    buildTemplateKml,
    buildWaylinesWpml,
    buildDjiKmz,
  };
});
