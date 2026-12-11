// components/RtdMapCanvas.tsx
'use client';

import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import { RtdDataset, ScenarioType, VillageRawTuple } from '../types/rtd';
import type { CartographicSymbolDefinition } from './CartographicSymbol';
import { LEGEND_DEFINITIONS } from './MapLegend';

export type BasemapKey =
  | 'osmfr'
  | 'opentopo'
  | 'esri_topo'
  | 'esri_imagery'
  | 'esri_streets'
  | 'esri_gray'
  | 'esri_dark'
  | 'esri_shaded'
  | 'esri_terrain'
  | 'esri_natgeo';

export interface MapLayerFlags {
  roadOverlay: boolean;
  labelOverlay: boolean;
  batasAwas: boolean;
  batasSiaga: boolean;
  batasWaspada: boolean;
  kontur: boolean;
  cells: boolean;
  villages: boolean;
  dam: boolean;
  roads: boolean;
  bridges: boolean;
  weirs: boolean;
  infrastructure: boolean;
  reservoir: boolean;
  rivers: boolean;
  assemblyPoints: boolean;
  shelters: boolean;
  evacuationRoutes: boolean;
  administrativeBoundary: boolean;
  reconstructedBoundary: boolean;
}

type ReferenceLayerKey =
  | 'roads'
  | 'bridges'
  | 'weirs'
  | 'infrastructure'
  | 'reservoir'
  | 'rivers'
  | 'assemblyPoints'
  | 'shelters'
  | 'evacuationRoutes'
  | 'administrativeBoundary'
  | 'reconstructedBoundary';

interface RtdMapCanvasProps {
  data: RtdDataset;
  scenario: ScenarioType;
  currentHour: number;
  basemap: BasemapKey;
  resetZoomToken: number;
  deviceLocation?: [number, number];
  selectedVillageCode: string | null;
  onSelectVillage: (village: VillageRawTuple | null) => void;
  layers: MapLayerFlags;
}

interface VillageMarkerItem {
  marker: L.CircleMarker;
  ring: L.CircleMarker;
  raw: VillageRawTuple;
  lastFill: string;
  lastColor: string;
  lastWeight: number;
  lastRadius: number;
  lastSelected: boolean;
}

const BASEMAP_CONFIG: Record<BasemapKey, { url: string; attribution: string }> = {
  osmfr: {
    url: 'https://{s}.tile.openstreetmap.fr/osmfr/{z}/{x}/{y}.png',
    attribution: '© OpenStreetMap France',
  },
  opentopo: {
    url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
    attribution: '© OpenTopoMap (CC-BY-SA)',
  },
  esri_topo: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles © Esri — World Topographic Map',
  },
  esri_imagery: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles © Esri — World Imagery',
  },
  esri_streets: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles © Esri — World Street Map',
  },
  esri_gray: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles © Esri — World Light Gray Canvas',
  },
  esri_dark: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles © Esri — World Dark Gray Canvas',
  },
  esri_shaded: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Shaded_Relief/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles © Esri — World Shaded Relief',
  },
  esri_terrain: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Terrain_Base/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles © Esri — World Terrain Base',
  },
  esri_natgeo: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/NatGeo_World_Map/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles © Esri — National Geographic World Map',
  },
};

const SERMO_FIT_BOUNDS: L.LatLngBoundsExpression = [
  [-7.95, 110.06],
  [-7.818, 110.21],
];

const FLOOD_COLOR_BANDS: Array<[number, number, number]> = [
  [107, 174, 214],
  [49, 130, 189],
  [8, 81, 156],
  [8, 48, 107],
];
const RECEDED_FLOOD_COLOR: [number, number, number] = [158, 202, 225];

function getLegendPointSymbol(key: keyof MapLayerFlags) {
  const symbol = LEGEND_DEFINITIONS.find((definition) => definition.key === key)?.symbol;
  if (!symbol || symbol.kind !== 'point') {
    throw new Error(`Simbol titik legenda tidak tersedia untuk layer ${key}`);
  }
  return symbol;
}

function createPointSymbolIcon(symbol: Extract<CartographicSymbolDefinition, { kind: 'point' }>) {
  const size = 24;
  const html = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><path d="${symbol.path}" fill="${symbol.color}" fill-rule="${symbol.fillRule ?? 'nonzero'}" stroke="${symbol.haloColor ?? '#ffffff'}" stroke-width="${symbol.haloWidth ?? 1.5}" paint-order="stroke"/></svg>`;

  return L.divIcon({
    className: 'cartographic-point-icon',
    html,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

function resolveGridGeometry(data: RtdDataset) {
  const anyData = data as unknown as Record<string, any>;

  let minCol = Infinity;
  let maxCol = -Infinity;
  let minRow = Infinity;
  let maxRow = -Infinity;

  if (Array.isArray(data.cells)) {
    for (let i = 0; i < data.cells.length; i++) {
      const c = data.cells[i];
      if (c[0] < minCol) minCol = c[0];
      if (c[0] > maxCol) maxCol = c[0];
      if (c[1] < minRow) minRow = c[1];
      if (c[1] > maxRow) maxRow = c[1];
    }
  }

  if (!isFinite(minCol)) {
    minCol = 0;
    maxCol = 150;
    minRow = 0;
    maxRow = 150;
  }

  const g =
    anyData.grid ||
    anyData.gridMeta ||
    anyData.raster ||
    anyData.meta ||
    anyData.G ||
    anyData.origin;

  if (g) {
    const lat0 =
      g.lat0 ??
      g.originLat ??
      g.startLat ??
      g.north ??
      g.maxLat ??
      (Array.isArray(g) ? g[0] : undefined);
    const lng0 =
      g.lng0 ??
      g.lon0 ??
      g.originLng ??
      g.startLng ??
      g.west ??
      g.minLng ??
      (Array.isArray(g) ? g[1] : undefined);
    const dLat =
      g.dLat ?? g.stepLat ?? g.cellLat ?? g.dy ?? (Array.isArray(g) ? g[2] : undefined);
    const dLng =
      g.dLng ?? g.dLon ?? g.stepLng ?? g.cellLng ?? g.dx ?? (Array.isArray(g) ? g[3] : dLat);

    if (typeof lat0 === 'number' && typeof lng0 === 'number' && typeof dLat === 'number') {
      const stepLat = Math.abs(dLat);
      const stepLng = Math.abs(dLng || dLat);
      return {
        minCol,
        maxCol,
        minRow,
        maxRow,
        north: lat0 - minRow * stepLat,
        south: lat0 - (maxRow + 1) * stepLat,
        west: lng0 + minCol * stepLng,
        east: lng0 + (maxCol + 1) * stepLng,
      };
    }
  }

  if (data.geo && Array.isArray(data.geo.features)) {
    const floodPolygons = {
      type: 'FeatureCollection' as const,
      features: data.geo.features.filter(
        (f: any) => f?.geometry?.type === 'Polygon' || f?.geometry?.type === 'MultiPolygon'
      ),
    };

    if (floodPolygons.features.length > 0) {
      const bounds = L.geoJSON(floodPolygons as any).getBounds();
      if (bounds.isValid()) {
        return {
          minCol,
          maxCol,
          minRow,
          maxRow,
          north: bounds.getNorth(),
          south: bounds.getSouth(),
          west: bounds.getWest(),
          east: bounds.getEast(),
        };
      }
    }
  }

  const stepLat = 0.000904;
  const stepLng = 0.000913;
  const lat0 = -7.8265;
  const lng0 = 110.0785;
  return {
    minCol,
    maxCol,
    minRow,
    maxRow,
    north: lat0 - minRow * stepLat,
    south: lat0 - (maxRow + 1) * stepLat,
    west: lng0 + minCol * stepLng,
    east: lng0 + (maxCol + 1) * stepLng,
  };
}

export default function RtdMapCanvas({
  data,
  scenario,
  currentHour,
  basemap,
  resetZoomToken,
  deviceLocation,
  selectedVillageCode,
  onSelectVillage,
  layers,
}: RtdMapCanvasProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const roadOverlayRef = useRef<L.TileLayer | null>(null);
  const labelOverlayRef = useRef<L.TileLayer | null>(null);
  const geoLayerRef = useRef<L.GeoJSON | null>(null);
  const deviceLayerRef = useRef<L.LayerGroup | null>(null);
  const damLayerRef = useRef<L.LayerGroup | null>(null);
  const referenceLayersRef = useRef<Partial<Record<ReferenceLayerKey, L.GeoJSON>>>({});
  const [referenceLayersReady, setReferenceLayersReady] = React.useState(false);

  const offscreenCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const floodCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const floodClipPathRef = useRef<Path2D | null>(null);
  const floodImageDataRef = useRef<ImageData | null>(null);
  const gridGeomRef = useRef(resolveGridGeometry(data));
  const redrawFloodCanvasRef = useRef<() => void>(() => {});

  const villageGroupRef = useRef<L.LayerGroup | null>(null);
  const villageItemsRef = useRef<VillageMarkerItem[]>([]);

  // 1. Inisialisasi Map + Canvas genangan yang mengikuti proyeksi Leaflet
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const awasGeometry = data.geo.features.find(
      (feature) => feature.properties?.level === 'Awas'
    )?.geometry;
    const awasPolygons =
      awasGeometry?.type === 'MultiPolygon'
        ? awasGeometry.coordinates
        : awasGeometry?.type === 'Polygon'
          ? [awasGeometry.coordinates]
          : null;

    if (!awasPolygons) {
      throw new Error('Geometri batas Awas tidak tersedia untuk merender genangan.');
    }

    const map = L.map(mapContainerRef.current, {
      zoomControl: false,
      preferCanvas: true,
    });

    map.createPane('referencePane');
    const referencePane = map.getPane('referencePane');
    if (referencePane) referencePane.style.zIndex = '420';

    map.fitBounds(SERMO_FIT_BOUNDS, { padding: [20, 20], maxZoom: 13 });
    L.control.zoom({ position: 'bottomright' }).addTo(map);
    L.control.scale({ position: 'bottomleft', metric: true, imperial: false }).addTo(map);

    const geom = resolveGridGeometry(data);
    gridGeomRef.current = geom;
    const cols = Math.max(1, geom.maxCol - geom.minCol + 1);
    const rows = Math.max(1, geom.maxRow - geom.minRow + 1);

    const gridCanvas = document.createElement('canvas');
    gridCanvas.width = cols;
    gridCanvas.height = rows;
    offscreenCanvasRef.current = gridCanvas;
    const gridContext = gridCanvas.getContext('2d');
    floodImageDataRef.current = gridContext?.createImageData(cols, rows) ?? null;

    const floodCanvas = document.createElement('canvas');
    floodCanvas.className = 'leaflet-zoom-hide';
    floodCanvas.style.position = 'absolute';
    floodCanvas.style.pointerEvents = 'none';
    map.getPane('overlayPane')?.appendChild(floodCanvas);
    floodCanvasRef.current = floodCanvas;

    const updateFloodViewport = () => {
      const size = map.getSize();
      const dpr = window.devicePixelRatio || 1;
      if (
        floodCanvas.width !== Math.round(size.x * dpr) ||
        floodCanvas.height !== Math.round(size.y * dpr)
      ) {
        floodCanvas.width = Math.round(size.x * dpr);
        floodCanvas.height = Math.round(size.y * dpr);
        floodCanvas.style.width = `${size.x}px`;
        floodCanvas.style.height = `${size.y}px`;
      }

      const topLeft = map.containerPointToLayerPoint([0, 0]);
      L.DomUtil.setPosition(floodCanvas, topLeft);

      const clipPath = new Path2D();
      for (const polygon of awasPolygons) {
        for (const ring of polygon) {
          ring.forEach((coordinate, index) => {
            const point = map.latLngToContainerPoint([coordinate[1], coordinate[0]]);
            if (index === 0) clipPath.moveTo(point.x, point.y);
            else clipPath.lineTo(point.x, point.y);
          });
          clipPath.closePath();
        }
      }
      floodClipPathRef.current = clipPath;
      redrawFloodCanvasRef.current();
    };

    map.on('move zoom viewreset resize', updateFloodViewport);
    mapInstanceRef.current = map;
    updateFloodViewport();

    const damIcon = createPointSymbolIcon(getLegendPointSymbol('dam'));

    const damLayer = L.layerGroup();
    L.marker(data.dam, { icon: damIcon })
      .addTo(damLayer)
      .bindTooltip('Bendungan Sermo (Titik Awal Dam-Break)', {
        direction: 'top',
        offset: [0, -14],
        sticky: true,
      });
    damLayerRef.current = damLayer;

    map.on('click', () => {
      onSelectVillage(null);
    });

    const observer = new ResizeObserver(() => {
      map.invalidateSize();
    });
    observer.observe(mapContainerRef.current);

    return () => {
      observer.disconnect();
      map.off('move zoom viewreset resize', updateFloodViewport);
      floodCanvas.remove();
      map.remove();
      mapInstanceRef.current = null;
      offscreenCanvasRef.current = null;
      floodCanvasRef.current = null;
      floodClipPathRef.current = null;
      floodImageDataRef.current = null;
      redrawFloodCanvasRef.current = () => {};
      damLayerRef.current = null;
    };
  }, [data, onSelectVillage]);

  useEffect(() => {
    const map = mapInstanceRef.current;
    const damLayer = damLayerRef.current;
    if (!map || !damLayer) return;
    if (layers.dam) damLayer.addTo(map);
    else damLayer.remove();
  }, [layers.dam]);

  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    let cancelled = false;
    const loadCollection = async (path: string): Promise<GeoJSON.FeatureCollection> => {
      const response = await fetch(path);
      if (!response.ok) throw new Error(`HTTP ${response.status} saat memuat ${path}`);
      return response.json() as Promise<GeoJSON.FeatureCollection>;
    };
    const collectionForKinds = (
      collection: GeoJSON.FeatureCollection,
      kinds: string[],
    ): GeoJSON.FeatureCollection => ({
      type: 'FeatureCollection',
      features: collection.features.filter((feature) =>
        kinds.includes(String(feature.properties?.kind ?? '')),
      ),
    });
    const makeLayer = (
      collection: GeoJSON.FeatureCollection,
      color: string,
      options: {
        weight?: number;
        dashArray?: string;
        fillColor?: string;
        fillOpacity?: number;
        radius?: number;
        pointSymbol?: Extract<CartographicSymbolDefinition, { kind: 'point' }>;
      } = {},
    ) =>
      L.geoJSON(collection, {
        pane: 'referencePane',
        style: {
          color,
          weight: options.weight ?? 2,
          dashArray: options.dashArray,
          fillColor: options.fillColor ?? color,
          fillOpacity: options.fillOpacity ?? 0.12,
        },
        pointToLayer: (_feature, latlng) =>
          options.pointSymbol
            ? L.marker(latlng, {
                pane: 'markerPane',
                interactive: true,
                icon: createPointSymbolIcon(options.pointSymbol),
              })
            : L.circleMarker(latlng, {
                pane: 'markerPane',
                interactive: true,
                radius: options.radius ?? 6,
                color: '#ffffff',
                weight: 1.5,
                fillColor: color,
                fillOpacity: 0.95,
              }),
        onEachFeature: (feature, layer) => {
          const properties = feature.properties ?? {};
          const name = String(
            properties.name ?? properties.title ?? properties.waterway ?? 'Fitur referensi',
          );
          const code = properties.code ?? properties.kode;
          const tooltip = document.createElement('span');
          tooltip.textContent = code ? `${String(code)} — ${name}` : name;
          layer.bindTooltip(tooltip, { direction: 'top', sticky: true });
        },
      });

    Promise.all([
      loadCollection('/data/layers/map_reference.json'),
      loadCollection('/data/layers/sungai.json'),
      loadCollection('/data/layers/titik_kumpul.json'),
      loadCollection('/data/layers/pengungsian.json'),
      loadCollection('/data/layers/reconstructed_routes.json'),
      loadCollection('/data/layers/reconstructed_boundary.json'),
    ])
      .then(([references, rivers, assemblyPoints, shelters, routes, reconstructedBoundary]) => {
        if (cancelled || !mapInstanceRef.current) return;

        const riverFeatures = rivers.features.map((feature) => ({
          ...feature,
          properties: { ...feature.properties, kind: 'REFERENCE_RIVER' },
        }));
        const withKind = (
          collection: GeoJSON.FeatureCollection,
          kind: string,
        ): GeoJSON.FeatureCollection => ({
          type: 'FeatureCollection',
          features: collection.features
            .filter(
              (feature) =>
                feature.geometry?.type === 'Point' &&
                feature.geometry.coordinates.length === 2 &&
                feature.geometry.coordinates.every(Number.isFinite),
            )
            .map((feature) => ({
              ...feature,
              properties: { ...feature.properties, kind },
            })),
        });

        referenceLayersRef.current = {
          roads: makeLayer(collectionForKinds(references, ['REFERENCE_ROAD']), '#b46f00', {
            weight: 3,
          }),
          bridges: makeLayer(collectionForKinds(references, ['REFERENCE_BRIDGE']), '#705080', {
            radius: 7,
            pointSymbol: getLegendPointSymbol('bridges'),
          }),
          weirs: makeLayer(collectionForKinds(references, ['REFERENCE_WEIR']), '#28766d', {
            radius: 7,
            pointSymbol: getLegendPointSymbol('weirs'),
          }),
          infrastructure: makeLayer(
            collectionForKinds(references, ['REFERENCE_INFRASTRUCTURE']),
            '#4b555a',
            { radius: 6, pointSymbol: getLegendPointSymbol('infrastructure') },
          ),
          reservoir: makeLayer(collectionForKinds(references, ['REFERENCE_RESERVOIR']), '#2f91b8', {
            weight: 2,
            fillColor: '#2f91b8',
            fillOpacity: 0.3,
          }),
          rivers: makeLayer({ type: 'FeatureCollection', features: riverFeatures }, '#187ba8', {
            weight: 2.5,
          }),
          assemblyPoints: makeLayer(withKind(assemblyPoints, 'ASSEMBLY_POINT'), '#00639a', {
            radius: 7,
            pointSymbol: getLegendPointSymbol('assemblyPoints'),
          }),
          shelters: makeLayer(withKind(shelters, 'SHELTER'), '#672d73', {
            radius: 7,
            pointSymbol: getLegendPointSymbol('shelters'),
          }),
          evacuationRoutes: makeLayer(
            collectionForKinds(routes, ['RECONSTRUCTED_EVACUATION_LINK']),
            '#147d55',
            { weight: 3, dashArray: '7 5' },
          ),
          administrativeBoundary: makeLayer(
            collectionForKinds(references, ['REFERENCE_BOUNDARY']),
            '#65716b',
            { weight: 2, dashArray: '6 4', fillOpacity: 0 },
          ),
          reconstructedBoundary: makeLayer(
            collectionForKinds(reconstructedBoundary, ['RECONSTRUCTED_BOUNDARY']),
            '#a31e67',
            { weight: 2.5, dashArray: '7 4', fillColor: '#c23c83', fillOpacity: 0.12 },
          ),
        };
        setReferenceLayersReady(true);
      })
      .catch((error: unknown) => {
        console.error('Gagal memuat layer infrastruktur, evakuasi, dan referensi:', error);
      });

    return () => {
      cancelled = true;
      Object.values(referenceLayersRef.current).forEach((layer) => layer?.remove());
      referenceLayersRef.current = {};
    };
  }, []);

  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !referenceLayersReady) return;

    const visibility: Array<[ReferenceLayerKey, boolean]> = [
      ['roads', layers.roads],
      ['bridges', layers.bridges],
      ['weirs', layers.weirs],
      ['infrastructure', layers.infrastructure],
      ['reservoir', layers.reservoir],
      ['rivers', layers.rivers],
      ['assemblyPoints', layers.assemblyPoints],
      ['shelters', layers.shelters],
      ['evacuationRoutes', layers.evacuationRoutes],
      ['administrativeBoundary', layers.administrativeBoundary],
      ['reconstructedBoundary', layers.reconstructedBoundary],
    ];
    visibility.forEach(([key, visible]) => {
      const layer = referenceLayersRef.current[key];
      if (!layer) return;
      if (visible) layer.addTo(map);
      else layer.remove();
    });
  }, [layers, referenceLayersReady]);

  // 2. Render sel dengan transisi waktu, lalu blur dan klip ke batas Awas
  useEffect(() => {
    const gridCanvas = offscreenCanvasRef.current;
    const floodCanvas = floodCanvasRef.current;
    const map = mapInstanceRef.current;
    if (!gridCanvas || !floodCanvas || !map) return;

    const gridContext = gridCanvas.getContext('2d');
    const floodContext = floodCanvas.getContext('2d');
    const image = floodImageDataRef.current;
    if (!gridContext || !floodContext || !image) return;

    const geom = gridGeomRef.current;
    const { data: pixels } = image;
    const arrivalIndex = scenario === 'PMF' ? 3 : 6;

    const redraw = () => {
      floodCanvas.style.display = layers.cells ? 'block' : 'none';
      if (!layers.cells || data.cells.length === 0) return;

      pixels.fill(0);
      for (const cell of data.cells) {
        const encodedArrival = cell[arrivalIndex];
        if (encodedArrival < 0) continue;

        const arrivalHour = encodedArrival / 10;
        if (currentHour < arrivalHour) continue;

        const duration = cell[arrivalIndex + 1];
        const depthBand = cell[arrivalIndex + 2];
        const color = currentHour >= arrivalHour + duration
          ? RECEDED_FLOOD_COLOR
          : FLOOD_COLOR_BANDS[depthBand];
        if (!color) continue;

        const x = cell[0] - geom.minCol;
        const y = cell[1] - geom.minRow;
        if (x < 0 || y < 0 || x >= gridCanvas.width || y >= gridCanvas.height) continue;

        const fadeIn = Math.min(1, (currentHour - arrivalHour) / 0.35);
        const isReceded = currentHour >= arrivalHour + duration;
        const fadeOut = isReceded
          ? Math.max(0.25, 1 - ((currentHour - arrivalHour - duration) / 3) * 0.75)
          : 1;
        const offset = (y * gridCanvas.width + x) * 4;
        pixels[offset] = color[0];
        pixels[offset + 1] = color[1];
        pixels[offset + 2] = color[2];
        pixels[offset + 3] = Math.round(255 * 0.78 * fadeIn * (isReceded ? fadeOut * 0.5 : 1));
      }

      gridContext.putImageData(image, 0, 0);
      const { north, south, west, east } = geom;
      const topLeft = map.latLngToContainerPoint([north, west]);
      const bottomRight = map.latLngToContainerPoint([south, east]);
      const width = bottomRight.x - topLeft.x;
      const height = bottomRight.y - topLeft.y;
      const clipPath = floodClipPathRef.current;
      if (!clipPath || width <= 0 || height <= 0) return;

      const dpr = window.devicePixelRatio || 1;
      floodContext.setTransform(dpr, 0, 0, dpr, 0, 0);
      floodContext.clearRect(0, 0, floodCanvas.width / dpr, floodCanvas.height / dpr);
      floodContext.save();
      floodContext.clip(clipPath, 'evenodd');
      floodContext.imageSmoothingEnabled = true;
      floodContext.imageSmoothingQuality = 'high';
      floodContext.filter = `blur(${Math.max(1, (width / gridCanvas.width) * 0.6)}px)`;
      floodContext.drawImage(gridCanvas, topLeft.x, topLeft.y, width, height);
      floodContext.restore();
    };

    redrawFloodCanvasRef.current = redraw;
    redraw();
  }, [data, scenario, currentHour, layers.cells]);

  // 3. Zoom to Layer
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || resetZoomToken === 0) return;
    map.fitBounds(SERMO_FIT_BOUNDS, { padding: [16, 16], maxZoom: 13, animate: true });
  }, [resetZoomToken]);

  // 4. Peta Dasar
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }

    const cfg = BASEMAP_CONFIG[basemap] || BASEMAP_CONFIG.esri_imagery;
    tileLayerRef.current = L.tileLayer(cfg.url, {
      maxZoom: 18,
      attribution: cfg.attribution,
    }).addTo(map);
    tileLayerRef.current.bringToBack();
  }, [basemap]);

  // 5. Overlay Jalan & Nama Tempat
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (roadOverlayRef.current) {
      map.removeLayer(roadOverlayRef.current);
      roadOverlayRef.current = null;
    }

    if (layers.roadOverlay) {
      roadOverlayRef.current = L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}',
        { maxZoom: 18, opacity: 0.85, pane: 'overlayPane' }
      ).addTo(map);
    }
  }, [layers.roadOverlay]);

  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (labelOverlayRef.current) {
      map.removeLayer(labelOverlayRef.current);
      labelOverlayRef.current = null;
    }

    if (layers.labelOverlay) {
      labelOverlayRef.current = L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
        { maxZoom: 18, opacity: 0.9, pane: 'overlayPane' }
      ).addTo(map);
    }
  }, [layers.labelOverlay]);

  // 6. Layer Batas Awas, Batas Siaga, & Batas Waspada 2 (interactive: false agar tidak memblokir klik desa)
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (geoLayerRef.current) {
      map.removeLayer(geoLayerRef.current);
      geoLayerRef.current = null;
    }

    if (!data.geo) return;

    geoLayerRef.current = L.geoJSON(data.geo, {
      interactive: false,
      filter: (feature) => {
        const geomType = feature?.geometry?.type;
        if (geomType === 'LineString' || geomType === 'MultiLineString') return false;

        const level = String(feature?.properties?.level || '').toLowerCase();
        if (level.includes('awas')) return layers.batasAwas;
        if (level.includes('siaga')) return layers.batasSiaga;
        if (level.includes('waspada')) return layers.batasWaspada;
        return false;
      },
      style: (feature) => {
        const level = String(feature?.properties?.level || '').toLowerCase();
        if (level.includes('awas')) {
          return { color: '#dc2626', weight: 1.7, fillColor: '#ef4444', fillOpacity: 0.1 };
        }
        if (level.includes('siaga')) {
          return { color: '#eab308', weight: 1.5, fillColor: '#facc15', fillOpacity: 0.08 };
        }
        return { color: '#2563eb', weight: 1.4, fillColor: '#3b82f6', fillOpacity: 0.07 };
      },
    }).addTo(map);
  }, [data.geo, layers.batasAwas, layers.batasSiaga, layers.batasWaspada]);

  // 7. Layer Kontur Lengkap dari public/data/kontur_kulon_progo.geojson
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    let isCancelled = false;
    let contourLayer: L.GeoJSON | null = null;

    if (layers.kontur) {
      const canvasRenderer = L.canvas({ padding: 0.5 });

      fetch('/data/kontur_kulon_progo.geojson')
        .then((res) => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return res.json();
        })
        .then((geoJsonData) => {
          if (isCancelled || !mapInstanceRef.current) return;

          contourLayer = L.geoJSON(geoJsonData, {
            interactive: false,
            style: (feature) => {
              const props = feature?.properties || {};
              const elev = Number(
                props.elev ??
                  props.elevation ??
                  props.ELEV ??
                  props.CONTOUR ??
                  props.contour ??
                  props.z ??
                  props.Z ??
                  props.height ??
                  0
              );
              const isMajor =
                props.major === true ||
                props.type === 'major' ||
                (elev > 0 && elev % 150 === 0);

              return {
                renderer: canvasRenderer,
                color: isMajor ? '#78350f' : '#a16207',
                weight: isMajor ? 1.85 : 0.8,
                opacity: isMajor ? 0.9 : 0.65,
              };
            },
          }).addTo(map);
        })
        .catch((err) => {
          console.error('Gagal memuat /data/kontur_kulon_progo.geojson:', err);
        });
    }

    return () => {
      isCancelled = true;
      if (contourLayer) {
        map.removeLayer(contourLayer);
      }
    };
  }, [layers.kontur]);

  // 8. Lingkaran Desa / Dukuh (Ditempatkan di markerPane agar selalu bisa diklik)
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (villageGroupRef.current) {
      villageGroupRef.current.remove();
      villageGroupRef.current = null;
      villageItemsRef.current = [];
    }

    const group = L.layerGroup();
    const villages = data.T[scenario] || [];
    const items: VillageMarkerItem[] = [];

    villages.forEach((v) => {
      const code = v[0];
      const name = v[1];
      const arriveHour = v[6];
      const recedeHour = v[8];
      const totalPop = v[12];
      const zone = v[13];
      const coords = v[19];

      const baseRadius = Math.max(5.5, Math.min(15, Math.sqrt(totalPop) * 0.2));
      const initialColor = zone === 1 ? '#eab308' : '#f97316';

      const ring = L.circleMarker(coords, {
        pane: 'markerPane',
        radius: baseRadius + 5.5,
        color: '#e7b900',
        weight: 3.5,
        fillColor: 'transparent',
        opacity: 0,
        interactive: false,
      }).addTo(group);

      const marker = L.circleMarker(coords, {
        pane: 'markerPane',
        interactive: true,
        radius: baseRadius,
        color: initialColor,
        weight: 2,
        fillColor: '#1e293b',
        fillOpacity: 0.88,
      });

      const tooltip = document.createElement('div');
      const heading = document.createElement('strong');
      heading.textContent = `${code} — ${name}`;
      tooltip.append(
        heading,
        document.createElement('br'),
        document.createTextNode(`Tiba: ${arriveHour} jam | Surut: ${recedeHour} jam`),
        document.createElement('br'),
        document.createTextNode(`Terdampak: ${totalPop.toLocaleString('id-ID')} jiwa`),
      );
      marker.bindTooltip(tooltip, { direction: 'top', sticky: true });

      marker.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        onSelectVillage(v);
        map.flyTo(coords, 14, { duration: 0.6 });
      });

      marker.addTo(group);
      items.push({
        marker,
        ring,
        raw: v,
        lastFill: '#1e293b',
        lastColor: initialColor,
        lastWeight: 2,
        lastRadius: baseRadius,
        lastSelected: false,
      });
    });

    villageGroupRef.current = group;
    villageItemsRef.current = items;

    if (layers.villages) {
      group.addTo(map);
    }

    return () => {
      group.remove();
      villageItemsRef.current = [];
      villageGroupRef.current = null;
    };
  }, [data.T, scenario, onSelectVillage]);

  useEffect(() => {
    const map = mapInstanceRef.current;
    const group = villageGroupRef.current;
    if (!map || !group) return;

    if (layers.villages) {
      if (!map.hasLayer(group)) group.addTo(map);
    } else {
      if (map.hasLayer(group)) map.removeLayer(group);
    }
  }, [layers.villages]);

  // 9. Update Simbol Desa Saat Simulasi Berjalan
  useEffect(() => {
    if (!layers.villages || villageItemsRef.current.length === 0) return;

    for (let i = 0; i < villageItemsRef.current.length; i++) {
      const item = villageItemsRef.current[i];
      const v = item.raw;
      const code = v[0];
      const arriveHour = v[6];
      const recedeHour = v[8];
      const totalPop = v[12];
      const zone = v[13];

      const isFlooded = currentHour >= arriveHour && currentHour < recedeHour && arriveHour >= 0;
      const isReceded = currentHour >= recedeHour && recedeHour > 0;
      const isSelected = selectedVillageCode === code;

      const baseRadius = Math.max(5.5, Math.min(15, Math.sqrt(totalPop) * 0.2));
      const nextRadius = isSelected ? baseRadius + 2.5 : baseRadius;
      const nextColor = isSelected ? '#ffffff' : zone === 1 ? '#eab308' : '#f97316';
      const nextWeight = isSelected ? 2.5 : 2;

      let nextFill = '#1e293b';
      if (isFlooded) nextFill = '#08306b';
      else if (isReceded) nextFill = '#6baed6';

      if (
        item.lastFill !== nextFill ||
        item.lastColor !== nextColor ||
        item.lastWeight !== nextWeight
      ) {
        item.marker.setStyle({
          fillColor: nextFill,
          color: nextColor,
          weight: nextWeight,
        });
        item.lastFill = nextFill;
        item.lastColor = nextColor;
        item.lastWeight = nextWeight;
      }

      if (item.lastRadius !== nextRadius) {
        item.marker.setRadius(nextRadius);
        item.lastRadius = nextRadius;
      }

      if (item.lastSelected !== isSelected) {
        item.ring.setStyle({ opacity: isSelected ? 1 : 0 });
        item.lastSelected = isSelected;
      }
    }
  }, [currentHour, selectedVillageCode, layers.villages]);

  // 10. Terbang ke desa ketika dipilih
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !selectedVillageCode) return;

    const target = data.T[scenario]?.find((v) => v[0] === selectedVillageCode);
    if (target) {
      map.flyTo(target[19], 14, { duration: 0.6 });
    }
  }, [selectedVillageCode, data.T, scenario]);

  // 11. Lokasi perangkat GPS
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (deviceLayerRef.current) {
      map.removeLayer(deviceLayerRef.current);
      deviceLayerRef.current = null;
    }

    if (!deviceLocation) return;

    const group = L.layerGroup().addTo(map);
    L.circleMarker([deviceLocation[1], deviceLocation[0]], {
      pane: 'markerPane',
      radius: 7,
      color: '#ffffff',
      weight: 3,
      fillColor: '#0076ad',
      fillOpacity: 1,
    })
      .bindTooltip('Lokasi perangkat Anda', { direction: 'top', sticky: true })
      .addTo(group);

    map.flyTo([deviceLocation[1], deviceLocation[0]], 14, { duration: 0.6 });
    deviceLayerRef.current = group;
  }, [deviceLocation]);

  return <div ref={mapContainerRef} className="w-full h-full z-0" />;
}