// components/SermoLeafletMap.tsx
"use client";

import React, { useEffect, useRef } from "react";
import L from "leaflet";
import { RtdDataset, ScenarioType, VillageRawTuple } from "../types/rtd";

export type BasemapKey = "osmfr" | "opentopo" | "topo" | "light" | "imagery" | "streets";

interface SermoLeafletMapProps {
  data: RtdDataset;
  scenario: ScenarioType;
  currentHour: number;
  activeBasemap: BasemapKey;
  selectedId: string | null;
  deviceLocation?: [number, number];
  resetToken: number;
  layers: {
    cells: boolean;
    contours: boolean;
    areas: boolean;
    labels: boolean;
    dam: boolean;
  };
  onSelectVillage: (village: VillageRawTuple | null) => void;
}

interface VillageMarkerItem {
  marker: L.CircleMarker;
  ring: L.CircleMarker;
  label: L.Tooltip;
  raw: VillageRawTuple;
  lastFill: string;
  lastSelected: boolean;
  lastLabelVisible: boolean;
}

const BASEMAP_URLS: Record<BasemapKey, { url: string; attribution: string }> = {
  osmfr: {
    url: "https://{s}.tile.openstreetmap.fr/osmfr/{z}/{x}/{y}.png",
    attribution: "© OpenStreetMap France | Topografi & Kontur",
  },
  opentopo: {
    url: "https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png",
    attribution: "© OpenTopoMap (CC-BY-SA) · Kontur Elevasi",
  },
  topo: {
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}",
    attribution: "Tiles © Esri — World Topographic Map",
  },
  light: {
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}",
    attribution: "Tiles © Esri — World Light Gray Canvas",
  },
  imagery: {
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    attribution: "Tiles © Esri — World Imagery",
  },
  streets: {
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}",
    attribution: "Tiles © Esri — World Street Map",
  },
};

const INITIAL_BOUNDS: L.LatLngBoundsExpression = [
  [-7.98, 110.02],
  [-7.78, 110.26],
];

// Parameter grid spasial 100m Bendungan Sermo
const GRID_ORIGIN_LAT = -7.815;
const GRID_ORIGIN_LNG = 110.035;
const GRID_STEP = 0.0009;

export default function SermoLeafletMap({
  data,
  scenario,
  currentHour,
  activeBasemap,
  selectedId,
  deviceLocation,
  resetToken,
  layers,
  onSelectVillage,
}: SermoLeafletMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileRef = useRef<L.TileLayer | null>(null);
  const geoRef = useRef<L.GeoJSON | null>(null);
  const damRef = useRef<L.LayerGroup | null>(null);
  const deviceRef = useRef<L.LayerGroup | null>(null);

  // Referensi Canvas Overlay Ultra-Ringan (Single Canvas untuk seluruh sel)
  const canvasOverlayRef = useRef<HTMLCanvasElement | null>(null);
  const simStateRef = useRef({
    cells: data.cells,
    scenario,
    currentHour,
    visible: layers.cells,
  });

  const areasGroupRef = useRef<L.LayerGroup | null>(null);
  const areaItemsRef = useRef<VillageMarkerItem[]>([]);

  // Fungsi gambar ulang seluruh sel genangan dalam 1 sapuan canvas (< 2 ms)
  const redrawFloodCanvas = useRef(() => {
    const map = mapRef.current;
    const canvas = canvasOverlayRef.current;
    if (!map || !canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const size = map.getSize();
    const dpr = window.devicePixelRatio || 1;
    if (canvas.width !== size.x * dpr || canvas.height !== size.y * dpr) {
      canvas.width = size.x * dpr;
      canvas.height = size.y * dpr;
      canvas.style.width = `${size.x}px`;
      canvas.style.height = `${size.y}px`;
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size.x, size.y);

    const { cells, scenario: sc, currentHour: hr, visible } = simStateRef.current;
    if (!visible || !cells || cells.length === 0) return;

    // Hitung ukuran piksel 1 sel grid pada level zoom saat ini
    const p0 = map.latLngToContainerPoint([GRID_ORIGIN_LAT, GRID_ORIGIN_LNG]);
    const p1 = map.latLngToContainerPoint([
      GRID_ORIGIN_LAT - GRID_STEP,
      GRID_ORIGIN_LNG + GRID_STEP,
    ]);
    const cellW = Math.max(1.5, p1.x - p0.x + 0.4);
    const cellH = Math.max(1.5, p1.y - p0.y + 0.4);

    // Kelompokkan gambar berdasarkan warna agar minimize state change ctx.fillStyle
    const buckets: Record<string, Array<[number, number]>> = {
      pending: [],
      d2: [],
      d3: [],
      d5: [],
      dmax: [],
      receded: [],
    };

    for (let i = 0; i < cells.length; i++) {
      const c = cells[i];
      const tArrive = sc === "PMF" ? c[3] : c[6];
      const tRecede = sc === "PMF" ? c[4] : c[7];
      const depth = sc === "PMF" ? c[5] : c[8];

      if (tArrive < 0 || depth <= 0) continue;

      const x = p0.x + c[0] * (p1.x - p0.x);
      const y = p0.y + c[1] * (p1.y - p0.y);

      // Frustum culling: lewati sel di luar layar
      if (x + cellW < 0 || y + cellH < 0 || x > size.x || y > size.y) continue;

      if (hr < tArrive) {
        buckets.pending.push([x, y]);
      } else if (hr >= tRecede) {
        buckets.receded.push([x, y]);
      } else if (depth <= 2) {
        buckets.d2.push([x, y]);
      } else if (depth <= 3) {
        buckets.d3.push([x, y]);
      } else if (depth <= 5) {
        buckets.d5.push([x, y]);
      } else {
        buckets.dmax.push([x, y]);
      }
    }

    const paintBucket = (pts: Array<[number, number]>, color: string) => {
      if (!pts.length) return;
      ctx.fillStyle = color;
      for (let i = 0; i < pts.length; i++) {
        ctx.fillRect(pts[i][0], pts[i][1], cellW, cellH);
      }
    };

    paintBucket(buckets.pending, "rgba(148, 163, 184, 0.22)");
    paintBucket(buckets.receded, "rgba(219, 233, 245, 0.48)");
    paintBucket(buckets.d2, "rgba(107, 174, 214, 0.78)");
    paintBucket(buckets.d3, "rgba(49, 130, 189, 0.82)");
    paintBucket(buckets.d5, "rgba(8, 81, 156, 0.85)");
    paintBucket(buckets.dmax, "rgba(8, 48, 107, 0.90)");
  });

  // Sinkronkan ref state simulasi & gambar ulang segera
  useEffect(() => {
    simStateRef.current = {
      cells: data.cells,
      scenario,
      currentHour,
      visible: layers.cells,
    };
    redrawFloodCanvas.current();
  }, [data.cells, scenario, currentHour, layers.cells]);

  // 1. Inisialisasi Peta Leaflet + Custom Canvas Pane
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      zoomControl: false,
      attributionControl: true,
      preferCanvas: true,
    });

    map.fitBounds(INITIAL_BOUNDS, { padding: [48, 48] });
    L.control.zoom({ position: "bottomright" }).addTo(map);
    L.control.scale({ position: "bottomleft", metric: true, imperial: false }).addTo(map);

    // Buat elemen <canvas> terpasang di atas tilePane namun di bawah markerPane
    const overlayPane = map.getPane("overlayPane");
    if (overlayPane) {
      const canvas = document.createElement("canvas");
      canvas.style.position = "absolute";
      canvas.style.top = "0";
      canvas.style.left = "0";
      canvas.style.pointerEvents = "none";
      canvas.style.zIndex = "350";
      overlayPane.appendChild(canvas);
      canvasOverlayRef.current = canvas;

      // Sinkronkan posisi canvas saat peta digeser/di-zoom
      const syncCanvasPosition = () => {
        const topLeft = map.containerPointToLayerPoint([0, 0]);
        L.DomUtil.setPosition(canvas, topLeft);
        redrawFloodCanvas.current();
      };

      map.on("move zoom resize viewreset", syncCanvasPosition);
      syncCanvasPosition();
    }

    map.on("click", () => {
      onSelectVillage(null);
    });

    mapRef.current = map;

    const observer = new ResizeObserver(() => {
      map.invalidateSize();
      redrawFloodCanvas.current();
    });
    observer.observe(containerRef.current);

    return () => {
      observer.disconnect();
      if (canvasOverlayRef.current) {
        canvasOverlayRef.current.remove();
        canvasOverlayRef.current = null;
      }
      map.remove();
      mapRef.current = null;
    };
  }, [onSelectVillage]);

  // 2. Ganti Basemap (OSM Prancis, OpenTopoMap, Esri Topo, dll)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (tileRef.current) {
      map.removeLayer(tileRef.current);
    }

    const cfg = BASEMAP_URLS[activeBasemap];
    tileRef.current = L.tileLayer(cfg.url, {
      maxZoom: 18,
      attribution: cfg.attribution,
    }).addTo(map);
  }, [activeBasemap]);

  // 3. Reset Cakupan Awal
  useEffect(() => {
    const map = mapRef.current;
    if (!map || resetToken === 0) return;
    map.fitBounds(INITIAL_BOUNDS, { padding: [48, 48], animate: true });
  }, [resetToken]);

  // 4. Marker Bendungan Sermo
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (damRef.current) {
      map.removeLayer(damRef.current);
      damRef.current = null;
    }

    if (!layers.dam || !data.dam) return;

    const group = L.layerGroup().addTo(map);
    const damIcon = L.divIcon({
      className: "sermo-dam-icon",
      html: `<div style="width:16px;height:16px;background:#ea580c;border:2.5px solid #ffffff;border-radius:3px;transform:rotate(45deg);box-shadow:0 2px 8px rgba(0,0,0,0.4);"></div>`,
      iconSize: [16, 16],
      iconAnchor: [8, 8],
    });

    L.marker(data.dam, { icon: damIcon })
      .bindTooltip("Bendungan Sermo", { direction: "top", offset: [0, -8] })
      .addTo(group);

    damRef.current = group;
  }, [data.dam, layers.dam]);

  // 5. Layer Garis Kontur (30 m) & Poligon Topografi/Zona dari data.geo
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (geoRef.current) {
      map.removeLayer(geoRef.current);
      geoRef.current = null;
    }

    if (!layers.contours || !data.geo) return;

    geoRef.current = L.geoJSON(data.geo, {
      style: (feature) => {
        const geomType = feature?.geometry?.type;
        const level = feature?.properties?.level;

        // Garis kontur topografi 30m (garis cokelat tipis seperti legenda HTML asli)
        if (geomType === "LineString" || geomType === "MultiLineString") {
          return {
            color: "#92400e",
            weight: 1.1,
            opacity: 0.65,
          };
        }

        if (level === "Awas") {
          return { color: "#b85b47", weight: 1.4, fillColor: "#b85b47", fillOpacity: 0.1 };
        }
        if (level === "Siaga") {
          return { color: "#c48200", weight: 1.2, fillColor: "#c48200", fillOpacity: 0.08 };
        }
        return { color: "#92400e", weight: 1, fillColor: "#2787b8", fillOpacity: 0.05 };
      },
    }).addTo(map);
  }, [data.geo, layers.contours]);

  // 6A. Buat Marker Desa + Label Nama Desa Permanen (1x per skenario)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (areasGroupRef.current) {
      areasGroupRef.current.remove();
      areasGroupRef.current = null;
      areaItemsRef.current = [];
    }

    const group = L.layerGroup();
    const villages = data.T[scenario] || [];
    const created: VillageMarkerItem[] = [];

    villages.forEach((v) => {
      const code = v[0];
      const name = v[1];
      const totalPop = v[12];
      const zone = v[13];
      const coords = v[19];
      const baseRadius = Math.max(5.5, Math.min(15, Math.sqrt(totalPop) * 0.2));

      const ring = L.circleMarker(coords, {
        radius: baseRadius + 5,
        color: "#e7b900",
        weight: 3.5,
        fillColor: "transparent",
        opacity: 0,
        interactive: false,
      }).addTo(group);

      const initialFill = "#1e293b";

      const marker = L.circleMarker(coords, {
        radius: baseRadius,
        color: zone === 1 ? "#facc15" : "#fb923c", // Tepi kuning = Z1, Tepi oranye = Z2
        weight: 2,
        fillColor: initialFill,
        fillOpacity: 0.88,
      });

      // Label nama desa permanen (seperti Kranggan, Banaran, dll di HTML asli)
      const label = L.tooltip({
        permanent: true,
        direction: "right",
        offset: [baseRadius + 3, 0],
        className: "village-map-label",
      }).setContent(name);

      marker.on("click", (e) => {
        L.DomEvent.stopPropagation(e);
        onSelectVillage(v);
        map.flyTo(coords, Math.max(map.getZoom(), 14), { duration: 0.5 });
      });

      marker.addTo(group);
      created.push({
        marker,
        ring,
        label,
        raw: v,
        lastFill: initialFill,
        lastSelected: false,
        lastLabelVisible: false,
      });
    });

    areasGroupRef.current = group;
    areaItemsRef.current = created;

    if (layers.areas) {
      group.addTo(map);
    }

    return () => {
      group.remove();
      areaItemsRef.current = [];
      areasGroupRef.current = null;
    };
  }, [data.T, scenario, onSelectVillage]);

  // 6B. Toggle Visibilitas Titik Desa
  useEffect(() => {
    const map = mapRef.current;
    const group = areasGroupRef.current;
    if (!map || !group) return;

    if (layers.areas) {
      if (!map.hasLayer(group)) group.addTo(map);
    } else {
      if (map.hasLayer(group)) map.removeLayer(group);
    }
  }, [layers.areas]);

  // 6C. Update Status Banjir & Munculkan Nama Desa Saat Banjir Tiba / Terpilih
  useEffect(() => {
    if (!layers.areas || areaItemsRef.current.length === 0) return;

    for (let i = 0; i < areaItemsRef.current.length; i++) {
      const item = areaItemsRef.current[i];
      const v = item.raw;
      const arriveHour = v[6];
      const recedeHour = v[8];

      const isSelected = selectedId === v[0];
      const hasArrived = currentHour >= arriveHour && arriveHour >= 0;
      const isFlooded = currentHour >= arriveHour && currentHour < recedeHour;
      const isReceded = currentHour >= recedeHour && recedeHour > 0;

      const nextFill = isFlooded
        ? "#08306b"
        : isReceded
        ? "#6baed6"
        : "#334155";

      if (item.lastFill !== nextFill) {
        item.marker.setStyle({ fillColor: nextFill });
        item.lastFill = nextFill;
      }

      if (item.lastSelected !== isSelected) {
        item.ring.setStyle({ opacity: isSelected ? 1 : 0 });
        item.lastSelected = isSelected;
      }

      // Munculkan nama desa otomatis ketika air sudah tiba di desa tersebut atau desa dipilih
      const shouldShowLabel = layers.labels && (hasArrived || isSelected);
      if (item.lastLabelVisible !== shouldShowLabel) {
        if (shouldShowLabel) {
          item.marker.bindTooltip(item.label);
        } else {
          item.marker.unbindTooltip();
        }
        item.lastLabelVisible = shouldShowLabel;
      }
    }
  }, [currentHour, selectedId, layers.areas, layers.labels]);

  // 7. Lokasi Perangkat GPS
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (deviceRef.current) {
      map.removeLayer(deviceRef.current);
      deviceRef.current = null;
    }

    if (!deviceLocation) return;

    const group = L.layerGroup().addTo(map);
    L.circleMarker([deviceLocation[1], deviceLocation[0]], {
      radius: 7,
      color: "#ffffff",
      weight: 3,
      fillColor: "#0076ad",
      fillOpacity: 1,
    })
      .bindTooltip("Lokasi perangkat Anda")
      .addTo(group);

    map.flyTo([deviceLocation[1], deviceLocation[0]], 14, { duration: 0.6 });
    deviceRef.current = group;
  }, [deviceLocation]);

  return <div ref={containerRef} className="w-full h-full" />;
}