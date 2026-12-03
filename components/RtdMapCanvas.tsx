// components/RtdMapCanvas.tsx
'use client';

import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import { RtdDataset, ScenarioType, VillageRawTuple } from '../types/rtd';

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
}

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

  const offscreenCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const imageOverlayRef = useRef<L.ImageOverlay | null>(null);
  const gridGeomRef = useRef(resolveGridGeometry(data));

  const villageGroupRef = useRef<L.LayerGroup | null>(null);
  const villageItemsRef = useRef<VillageMarkerItem[]>([]);

  useEffect(() => {
    gridGeomRef.current = resolveGridGeometry(data);
  }, [data]);

  // 1. Inisialisasi Map + L.ImageOverlay Berbasis Canvas Geografis
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      zoomControl: false,
      preferCanvas: true,
    });

    map.fitBounds(SERMO_FIT_BOUNDS, { padding: [20, 20], maxZoom: 13 });
    L.control.zoom({ position: 'bottomright' }).addTo(map);
    L.control.scale({ position: 'bottomleft', metric: true, imperial: false }).addTo(map);

    const geom = resolveGridGeometry(data);
    gridGeomRef.current = geom;

    const cols = Math.max(1, geom.maxCol - geom.minCol + 1);
    const rows = Math.max(1, geom.maxRow - geom.minRow + 1);

    const canvas = document.createElement('canvas');
    canvas.width = cols;
    canvas.height = rows;
    offscreenCanvasRef.current = canvas;

    const overlayBounds: L.LatLngBoundsExpression = [
      [geom.south, geom.west],
      [geom.north, geom.east],
    ];

    const overlay = L.imageOverlay(canvas.toDataURL(), overlayBounds, {
      opacity: 0.88,
      interactive: false,
      className: 'crisp-flood-grid',
    }).addTo(map);
    imageOverlayRef.current = overlay;

    const damIcon = L.divIcon({
      className: 'custom-dam-marker',
      html: `
        <div style="position:relative;width:30px;height:30px;display:flex;align-items:center;justify-content:center;">
          <div style="position:absolute;inset:0;border-radius:9999px;background:rgba(18,62,92,0.22);border:1.5px solid rgba(18,62,92,0.55);"></div>
          <div style="width:20px;height:20px;border-radius:9999px;background:#123e5c;border:2px solid #ffffff;box-shadow:0 3px 8px rgba(0,0,0,0.35);display:flex;align-items:center;justify-content:center;">
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <path d="M2 6c.6.5 1.2 1 2.5 1C7 7 7 5 9.5 5c2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/>
              <path d="M2 12c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/>
              <path d="M2 18c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/>
            </svg>
          </div>
        </div>
      `,
      iconSize: [30, 30],
      iconAnchor: [15, 15],
    });

    L.marker(data.dam, { icon: damIcon })
      .addTo(map)
      .bindTooltip('Bendungan Sermo (Titik Awal Dam-Break)', {
        direction: 'top',
        offset: [0, -14],
      });

    map.on('click', () => {
      onSelectVillage(null);
    });

    mapInstanceRef.current = map;

    const observer = new ResizeObserver(() => {
      map.invalidateSize();
    });
    observer.observe(mapContainerRef.current);

    return () => {
      observer.disconnect();
      map.remove();
      mapInstanceRef.current = null;
      imageOverlayRef.current = null;
      offscreenCanvasRef.current = null;
    };
  }, [data, onSelectVillage]);

  // 2. Render Simulasi Genangan ke Offscreen Canvas
  useEffect(() => {
    const canvas = offscreenCanvasRef.current;
    const overlay = imageOverlayRef.current;
    if (!canvas || !overlay) return;

    if (!layers.cells || !data.cells || data.cells.length === 0) {
      overlay.setOpacity(0);
      return;
    }

    overlay.setOpacity(0.88);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { minCol, minRow } = gridGeomRef.current;
    const w = canvas.width;
    const h = canvas.height;

    const imgData = ctx.createImageData(w, h);
    const buf = new Uint32Array(imgData.data.buffer);

    const COL_RECEDED = 0x78fde6ba;
    const COL_D2 = 0xc8f8bd38;
    const COL_D3 = 0xd8c78402;
    const COL_D5 = 0xe6855907;
    const COL_DMAX = 0xf26b3008;

    const cells = data.cells;
    const isPMF = scenario === 'PMF';

    for (let i = 0; i < cells.length; i++) {
      const c = cells[i];
      const tArrive = isPMF ? c[3] : c[6];
      const tRecede = isPMF ? c[4] : c[7];
      const depth = isPMF ? c[5] : c[8];

      if (tArrive < 0 || depth <= 0 || currentHour < tArrive) continue;

      const px = c[0] - minCol;
      const py = c[1] - minRow;
      if (px < 0 || py < 0 || px >= w || py >= h) continue;

      let color = COL_D2;
      if (currentHour >= tRecede) color = COL_RECEDED;
      else if (depth <= 2) color = COL_D2;
      else if (depth <= 3) color = COL_D3;
      else if (depth <= 5) color = COL_D5;
      else color = COL_DMAX;

      buf[py * w + px] = color;
    }

    ctx.putImageData(imgData, 0, 0);
    overlay.setUrl(canvas.toDataURL());
  }, [data.cells, scenario, currentHour, layers.cells]);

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

      marker.bindTooltip(
        `<div style="font-family:system-ui,sans-serif;font-size:12px;line-height:1.4;">
          <strong>${code} — ${name}</strong><br/>
          Tiba: ${arriveHour} jam | Surut: ${recedeHour} jam<br/>
          Terdampak: ${totalPop.toLocaleString('id-ID')} jiwa
        </div>`,
        { direction: 'top' }
      );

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
      .bindTooltip('Lokasi perangkat Anda')
      .addTo(group);

    map.flyTo([deviceLocation[1], deviceLocation[0]], 14, { duration: 0.6 });
    deviceLayerRef.current = group;
  }, [deviceLocation]);

  return <div ref={mapContainerRef} className="w-full h-full z-0" />;
}