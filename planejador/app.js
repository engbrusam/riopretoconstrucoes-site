(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const state = {
    map: null,
    drawMode: false,
    draftPoints: [],
    polygonPoints: [],
    polygonLayer: null,
    draftLayer: null,
    draftMarkers: [],
    bufferLayer: null,
    routeLayer: null,
    waypointLayer: null,
    endpointLayer: null,
    layerControl: null,
    plan: null,
  };

  function setStatus(element, message, type = '') {
    element.textContent = message;
    element.className = `status ${type}`.trim();
  }

  function formatArea(m2) {
    if (m2 >= 10000) return `${(m2 / 10000).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} ha`;
    return `${m2.toLocaleString('pt-BR', { maximumFractionDigits: 0 })} m²`;
  }

  function formatDistance(m) {
    return m >= 1000 ? `${(m / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} km` : `${m.toLocaleString('pt-BR', { maximumFractionDigits: 0 })} m`;
  }

  function formatTime(seconds) {
    const h = Math.floor(seconds / 3600);
    const min = Math.floor((seconds % 3600) / 60);
    const sec = seconds % 60;
    return h ? `${h}h ${min}min` : `${min}min ${sec}s`;
  }

  function safeFilename(value) {
    return String(value || 'plano-de-voo')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .toLowerCase() || 'plano-de-voo';
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function initializeMap() {
    if (!window.L) {
      setStatus($('areaStatus'), 'O mapa não carregou. Verifique a conexão com a internet e atualize a página.', 'error');
      return;
    }

    const osm = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 20,
      attribution: '&copy; OpenStreetMap contributors',
    });
    const satellite = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 20,
      attribution: 'Tiles &copy; Esri',
    });
    const topo = L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', {
      maxZoom: 17,
      attribution: 'Map data &copy; OpenStreetMap, SRTM | Map style &copy; OpenTopoMap',
    });

    state.map = L.map('map', { center: [-15.7939, -47.8828], zoom: 11, layers: [osm], doubleClickZoom: false });
    state.layerControl = L.control.layers(
      { 'Mapa': osm, 'Satélite': satellite, 'Topográfico': topo },
      {},
      { position: 'topright', collapsed: false }
    ).addTo(state.map);
    L.control.scale({ imperial: false, position: 'bottomleft' }).addTo(state.map);
    state.map.on('click', onMapClick);
  }

  function onMapClick(event) {
    if (!state.drawMode) return;
    state.draftPoints.push({ lat: event.latlng.lat, lon: event.latlng.lng, altitude: 0 });
    redrawDraft();
  }

  function removeLayer(key) {
    const layer = state[key];
    if (!layer) return;
    if (state.layerControl) state.layerControl.removeLayer(layer);
    if (state.map && state.map.hasLayer(layer)) state.map.removeLayer(layer);
    state[key] = null;
  }

  function addOverlay(layer, name) {
    if (state.layerControl) state.layerControl.addOverlay(layer, name);
    return layer;
  }

  function redrawDraft() {
    if (!state.map) return;
    if (state.draftLayer) state.map.removeLayer(state.draftLayer);
    state.draftMarkers.forEach((m) => state.map.removeLayer(m));
    state.draftMarkers = [];
    if (!state.draftPoints.length) return;
    state.draftLayer = L.polyline(state.draftPoints.map((p) => [p.lat, p.lon]), { color: '#f59e0b', weight: 3, dashArray: '7 6' }).addTo(state.map);
    state.draftMarkers = state.draftPoints.map((p, i) => L.circleMarker([p.lat, p.lon], { radius: 5, color: '#fff', weight: 2, fillColor: '#f59e0b', fillOpacity: 1 }).bindTooltip(String(i + 1)).addTo(state.map));
  }

  function startDrawing() {
    if (!state.map) return;
    clearPlanLayers();
    state.drawMode = true;
    state.draftPoints = [];
    redrawDraft();
    $('drawBtn').classList.add('active');
    $('mapHint').classList.add('visible');
    setStatus($('areaStatus'), 'Modo desenho ativo. Marque pelo menos 3 pontos no mapa.');
  }

  function finishDrawing() {
    if (!state.drawMode && state.draftPoints.length === 0) return;
    if (state.draftPoints.length < 3) {
      setStatus($('areaStatus'), 'Marque pelo menos 3 pontos antes de finalizar.', 'error');
      return;
    }
    state.drawMode = false;
    $('drawBtn').classList.remove('active');
    $('mapHint').classList.remove('visible');
    setPolygon(state.draftPoints);
    state.draftPoints = [];
    if (state.draftLayer) { state.map.removeLayer(state.draftLayer); state.draftLayer = null; }
    state.draftMarkers.forEach((m) => state.map.removeLayer(m));
    state.draftMarkers = [];
  }

  function setPolygon(points) {
    try {
      state.polygonPoints = WaypointPlanner.normalizeRing(points);
      removeLayer('polygonLayer');
      state.polygonLayer = addOverlay(L.polygon(state.polygonPoints.map((p) => [p.lat, p.lon]), {
        color: '#198754', weight: 3, fillColor: '#8bc64a', fillOpacity: 0.22,
      }).addTo(state.map), 'Poligonal');
      state.map.fitBounds(state.polygonLayer.getBounds(), { padding: [30, 30] });
      const area = WaypointPlanner.polygonArea(state.polygonPoints);
      setStatus($('areaStatus'), `Poligonal definida: ${state.polygonPoints.length} vértices · ${formatArea(area)}.`, 'ok');
      clearPlanLayers();
    } catch (error) {
      setStatus($('areaStatus'), error.message, 'error');
    }
  }

  function clearPlanLayers() {
    ['bufferLayer', 'routeLayer', 'waypointLayer', 'endpointLayer'].forEach(removeLayer);
    state.plan = null;
    $('reverseRouteBtn').disabled = true;
    $('reverseRouteBtn').textContent = 'Trocar início ↔ fim';
    $('resultsPanel').classList.remove('visible');
  }

  function clearAll() {
    state.drawMode = false;
    state.draftPoints = [];
    state.polygonPoints = [];
    state.plan = null;
    ['polygonLayer', 'bufferLayer', 'routeLayer', 'waypointLayer', 'endpointLayer'].forEach(removeLayer);
    if (state.draftLayer && state.map) state.map.removeLayer(state.draftLayer);
    state.draftLayer = null;
    state.draftMarkers.forEach((m) => state.map.removeLayer(m));
    state.draftMarkers = [];
    $('drawBtn').classList.remove('active');
    $('mapHint').classList.remove('visible');
    $('reverseRouteBtn').disabled = true;
    $('reverseRouteBtn').textContent = 'Trocar início ↔ fim';
    $('resultsPanel').classList.remove('visible');
    setStatus($('areaStatus'), 'Nenhuma poligonal definida.');
    setStatus($('generateStatus'), 'O processamento será feito localmente e não será enviado ao servidor.');
  }

  function parseKml(text) {
    const xml = new DOMParser().parseFromString(text, 'application/xml');
    if (xml.querySelector('parsererror')) throw new Error('Arquivo KML inválido.');
    const polygons = Array.from(xml.getElementsByTagNameNS('*', 'Polygon'));
    let coordsElement = null;
    for (const polygon of polygons) {
      coordsElement = polygon.getElementsByTagNameNS('*', 'coordinates')[0];
      if (coordsElement) break;
    }
    if (!coordsElement) throw new Error('O KML não possui uma poligonal.');
    const points = coordsElement.textContent.trim().split(/\s+/).map((item) => {
      const [lon, lat, altitude = '0'] = item.split(',');
      return { lon: Number(lon), lat: Number(lat), altitude: Number(altitude) || 0 };
    });
    return WaypointPlanner.normalizeRing(points);
  }

  function parseGeoJson(text) {
    const data = JSON.parse(text);
    let geometry = data.type === 'Feature' ? data.geometry : data;
    if (data.type === 'FeatureCollection') {
      const feature = data.features.find((f) => f.geometry && ['Polygon', 'MultiPolygon'].includes(f.geometry.type));
      geometry = feature && feature.geometry;
    }
    if (!geometry) throw new Error('GeoJSON sem poligonal.');
    const coordinates = geometry.type === 'Polygon' ? geometry.coordinates[0] : geometry.coordinates[0][0];
    return WaypointPlanner.normalizeRing(coordinates.map(([lon, lat, altitude = 0]) => ({ lon, lat, altitude })));
  }

  async function importFile(file) {
    try {
      const text = await file.text();
      const extension = file.name.split('.').pop().toLowerCase();
      const points = extension === 'kml' ? parseKml(text) : parseGeoJson(text);
      setPolygon(points);
    } catch (error) {
      setStatus($('areaStatus'), `Falha ao importar: ${error.message}`, 'error');
    } finally {
      $('fileInput').value = '';
    }
  }

  function getConfig() {
    return {
      operationName: $('operationName').value.trim() || 'Plano de voo Rio Preto',
      droneEnum: 68,
      droneSubEnum: 0,
      altitude: Number($('altitude').value),
      speed: Number($('speed').value),
      lineSpacing: Number($('lineSpacing').value),
      buffer: Number($('buffer').value),
      pairSpacing: 4,
      gimbalPitch: Number($('gimbalPitch').value),
      finishAction: $('finishAction').value,
      directionMode: $('directionMode').value,
      bearing: Number($('bearing').value),
      transitionalSpeed: 2.5,
      author: 'Rio Preto Construções',
    };
  }

  function renderPlan(plan) {
    clearPlanLayers();
    state.plan = plan;

    state.bufferLayer = addOverlay(L.polygon(plan.bufferedRing.map((p) => [p.lat, p.lon]), {
      color: '#f59e0b', weight: 2, dashArray: '8 7', fillColor: '#f59e0b', fillOpacity: 0.08,
    }).addTo(state.map), 'Área com buffer');

    state.routeLayer = addOverlay(L.polyline(plan.waypoints.map((p) => [p.lat, p.lon]), {
      color: '#00b7c7', weight: 3, opacity: 0.95,
    }).addTo(state.map), 'Rota de voo');

    state.waypointLayer = addOverlay(L.layerGroup().addTo(state.map), 'Waypoints');
    const step = plan.waypoints.length > 250 ? Math.ceil(plan.waypoints.length / 250) : 1;
    plan.waypoints.forEach((p, i) => {
      if (i % step !== 0 && i !== plan.waypoints.length - 1) return;
      L.marker([p.lat, p.lon], { icon: L.divIcon({ className: '', html: '<div class="waypoint-dot"></div>', iconSize: [8,8], iconAnchor: [4,4] }), interactive: false }).addTo(state.waypointLayer);
    });

    const first = plan.waypoints[0];
    const last = plan.waypoints[plan.waypoints.length - 1];
    state.endpointLayer = addOverlay(L.layerGroup([
      L.marker([first.lat, first.lon], { icon: L.divIcon({ className: '', html: '<div class="start-dot"></div>', iconSize: [16,16], iconAnchor: [8,8] }) }).bindTooltip('Início'),
      L.marker([last.lat, last.lon], { icon: L.divIcon({ className: '', html: '<div class="end-dot"></div>', iconSize: [16,16], iconAnchor: [8,8] }) }).bindTooltip('Fim'),
    ]).addTo(state.map), 'Início e fim');

    state.map.fitBounds(state.bufferLayer.getBounds(), { padding: [30, 30] });
    $('metricArea').textContent = formatArea(plan.areaOriginal);
    $('metricBufferArea').textContent = formatArea(plan.areaBuffered);
    $('metricLines').textContent = String(plan.lineCount);
    $('metricWaypoints').textContent = String(plan.waypoints.length);
    $('metricDistance').textContent = formatDistance(plan.routeDistance);
    $('metricTime').textContent = formatTime(plan.durationSeconds);
    $('reverseRouteBtn').disabled = false;
    $('reverseRouteBtn').textContent = plan.routeReversed ? 'Restaurar sentido original' : 'Trocar início ↔ fim';
    $('resultsPanel').classList.add('visible');
  }

  function generatePlan() {
    try {
      if (state.polygonPoints.length < 3) throw new Error('Desenhe ou importe uma poligonal antes de gerar o voo.');
      const config = getConfig();
      const plan = WaypointPlanner.generateFlightPlan(state.polygonPoints, config);
      renderPlan(plan);
      const warning = plan.waypoints.length > 200 ? ' Atenção: a missão possui mais de 200 waypoints; confirme o limite aceito no seu controle.' : '';
      setStatus($('generateStatus'), `Plano gerado: ${plan.lineCount} linhas, ${plan.waypoints.length} waypoints e azimute ${plan.usedBearing.toFixed(1)}°.${warning}`, 'ok');
    } catch (error) {
      setStatus($('generateStatus'), error.message, 'error');
    }
  }

  function reverseRoute() {
    try {
      if (!state.plan) throw new Error('Gere o plano de voo antes de trocar o início e o fim.');
      const plan = WaypointPlanner.reverseFlightPlan(state.plan);
      renderPlan(plan);
      const first = plan.waypoints[0];
      setStatus(
        $('generateStatus'),
        `${plan.routeReversed ? 'Sentido invertido' : 'Sentido original restaurado'}. O início da missão está em ${first.lat.toFixed(6)}, ${first.lon.toFixed(6)}.`,
        'ok'
      );
    } catch (error) {
      setStatus($('generateStatus'), error.message, 'error');
    }
  }

  async function downloadKmz() {
    if (!state.plan) return;
    try {
      setStatus($('generateStatus'), 'Gerando arquivo KMZ...');
      const config = getConfig();
      const blob = await WaypointPlanner.buildDjiKmz(state.plan, config, window.JSZip);
      downloadBlob(blob, `${safeFilename(config.operationName)}.kmz`);
      setStatus($('generateStatus'), 'Arquivo KMZ gerado com sucesso.', 'ok');
    } catch (error) {
      setStatus($('generateStatus'), `Erro ao gerar KMZ: ${error.message}`, 'error');
    }
  }

  function downloadKml() {
    if (!state.plan) return;
    const config = getConfig();
    const content = WaypointPlanner.buildPreviewKml(state.plan, config.operationName);
    downloadBlob(new Blob([content], { type: 'application/vnd.google-earth.kml+xml;charset=utf-8' }), `${safeFilename(config.operationName)}-visualizacao.kml`);
  }

  async function searchLocation(query) {
    const latLon = query.match(/^\s*(-?\d+(?:\.\d+)?)\s*[,;]\s*(-?\d+(?:\.\d+)?)\s*$/);
    if (latLon) {
      state.map.setView([Number(latLon[1]), Number(latLon[2])], 17);
      return;
    }
    const response = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(query)}`, { headers: { 'Accept-Language': 'pt-BR' } });
    if (!response.ok) throw new Error('Serviço de busca indisponível.');
    const results = await response.json();
    if (!results.length) throw new Error('Local não encontrado.');
    state.map.setView([Number(results[0].lat), Number(results[0].lon)], 16);
  }

  function bindEvents() {
    $('drawBtn').addEventListener('click', startDrawing);
    $('finishDrawBtn').addEventListener('click', finishDrawing);
    $('clearBtn').addEventListener('click', clearAll);
    $('fileInput').addEventListener('change', (e) => e.target.files[0] && importFile(e.target.files[0]));
    $('generateBtn').addEventListener('click', generatePlan);
    $('reverseRouteBtn').addEventListener('click', reverseRoute);
    $('downloadKmzBtn').addEventListener('click', downloadKmz);
    $('downloadKmlBtn').addEventListener('click', downloadKml);
    $('directionMode').addEventListener('change', () => { $('bearingField').hidden = $('directionMode').value !== 'manual'; });
    $('fitBtn').addEventListener('click', () => {
      const layer = state.bufferLayer || state.polygonLayer;
      if (layer) state.map.fitBounds(layer.getBounds(), { padding: [30,30] });
    });
    $('locateBtn').addEventListener('click', () => state.map && state.map.locate({ setView: true, maxZoom: 17 }));
    $('searchForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const query = $('searchInput').value.trim();
      if (!query || !state.map) return;
      try { await searchLocation(query); } catch (error) { setStatus($('areaStatus'), error.message, 'error'); }
    });
    window.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && state.drawMode) {
        state.drawMode = false;
        $('drawBtn').classList.remove('active');
        $('mapHint').classList.remove('visible');
      }
      if ((event.key === 'Backspace' || event.key === 'Delete') && state.drawMode && !['INPUT','SELECT','TEXTAREA'].includes(document.activeElement.tagName)) {
        state.draftPoints.pop();
        redrawDraft();
      }
    });
  }

  initializeMap();
  bindEvents();
})();
