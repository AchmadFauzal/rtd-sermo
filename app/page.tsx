// app/page.tsx
"use client";

import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import dynamic from "next/dynamic";
import {
  ChevronDown,
  ChevronUp,
  FileText,
  Home,
  Info,
  Layers3,
  LocateFixed,
  MapPin,
  Pause,
  Phone,
  Play,
  RotateCcw,
  Search,
  Timer,
  Users,
  Waves,
  X,
} from "lucide-react";
import { RtdDataset, ScenarioType, VillageRawTuple } from "../types/rtd";
import type { BasemapKey, MapLayerFlags } from "../components/RtdMapCanvas";

const RtdMapCanvas = dynamic(() => import("../components/RtdMapCanvas"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex items-center justify-center bg-[#e9eee9] text-[#123e5c] text-sm font-semibold">
      Menyiapkan WebGIS Bendungan Sermo...
    </div>
  ),
});

type SidePanelMode =
  | { type: "affected" }
  | { type: "village"; village: VillageRawTuple }
  | { type: "guide" }
  | { type: "contacts" }
  | { type: "data" }
  | null;

const BASEMAP_OPTIONS: Array<{ value: BasemapKey; label: string; detail: string }> = [
  { value: "osmfr", label: "OSM Prancis", detail: "Peta kontur & jalan · OSM France" },
  { value: "esri_topo", label: "Topografi (Esri)", detail: "Topografi & hidrografi · Esri" },
  { value: "opentopo", label: "OpenTopoMap", detail: "Kontur elevasi & relief · OSM" },
  { value: "esri_imagery", label: "Citra Satelit (Esri)", detail: "Citra satelit · Esri" },
  { value: "esri_streets", label: "Peta Jalan (Esri)", detail: "Jalan & navigasi · Esri" },
  { value: "esri_gray", label: "Abu-abu Terang (Esri)", detail: "Tampilan operasional · Esri" },
  { value: "esri_dark", label: "Abu-abu Gelap (Esri)", detail: "Kanvas gelap · Esri" },
  { value: "esri_shaded", label: "Relief Bayangan (Esri)", detail: "Shaded relief · Esri" },
  { value: "esri_terrain", label: "Medan / Terrain (Esri)", detail: "Terrain base · Esri" },
  { value: "esri_natgeo", label: "National Geographic (Esri)", detail: "NatGeo world map · Esri" },
];

export default function DigitalRtdDashboard() {
  const [data, setData] = useState<RtdDataset | null>(null);
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [layersOpen, setLayersOpen] = useState(false);
  const [legendOpen, setLegendOpen] = useState(false);
  const [simBarOpen, setSimBarOpen] = useState(true);

  const [basemap, setBasemap] = useState<BasemapKey>("esri_imagery");
  const [rtdScenario, setRtdScenario] = useState<ScenarioType>("PMF");
  const [currentHour, setCurrentHour] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [speed, setSpeed] = useState<number>(1);
  const [resetZoomToken, setResetZoomToken] = useState<number>(0);

  const [panel, setPanel] = useState<SidePanelMode>(null);
  const [deviceLocation, setDeviceLocation] = useState<[number, number] | undefined>();

  const [layers, setLayers] = useState<MapLayerFlags>({
    roadOverlay: true,
    labelOverlay: true,
    batasAwas: true,
    batasSiaga: true,
    batasWaspada: true,
    kontur: true,
    cells: true,
    villages: true,
  });

  const searchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/data/rtd-sermo-data.json")
      .then((res) => res.json())
      .then((json: RtdDataset) => setData(json))
      .catch((err) => console.error("Gagal memuat rtd-sermo-data.json:", err));
  }, []);

  useEffect(() => {
    const handleOutside = (e: PointerEvent) => {
      if (!searchRef.current?.contains(e.target as Node)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener("pointerdown", handleOutside);
    return () => document.removeEventListener("pointerdown", handleOutside);
  }, []);

  const villages = useMemo(() => {
    if (!data) return [];
    return data.T[rtdScenario] || [];
  }, [data, rtdScenario]);

  const maxHour = useMemo(() => {
    if (!villages.length) return 140;
    return Math.ceil(Math.max(...villages.map((v) => v[8]), 48));
  }, [villages]);

  // Animasi 60 FPS menggunakan requestAnimationFrame
  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;

      setCurrentHour((prev) => {
        const next = prev + dt * 2.2 * speed;
        if (next >= maxHour) {
          setIsPlaying(false);
          return maxHour;
        }
        return Number(next.toFixed(2));
      });

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, speed, maxHour]);

  const affectedList = useMemo(() => {
    let totalJiwa = 0;
    let totalSurut = 0;
    const rows: Array<{
      raw: VillageRawTuple;
      status: "Tergenang" | "Surut";
    }> = [];

    for (let i = 0; i < villages.length; i++) {
      const v = villages[i];
      const arriveHour = v[6];
      const recedeHour = v[8];

      if (arriveHour >= 0 && currentHour >= arriveHour) {
        const isSurut = recedeHour > 0 && currentHour >= recedeHour;
        if (isSurut) totalSurut++;
        totalJiwa += v[12];
        rows.push({
          raw: v,
          status: isSurut ? "Surut" : "Tergenang",
        });
      }
    }

    rows.sort((a, b) => {
      if (a.status !== b.status) return a.status === "Tergenang" ? -1 : 1;
      return b.raw[6] - a.raw[6];
    });

    return { rows, totalJiwa, totalSurut };
  }, [villages, currentHour]);

  const searchResults = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return villages.slice(0, 8);
    return villages
      .filter(
        (v) =>
          v[0].toLowerCase().includes(term) ||
          v[1].toLowerCase().includes(term) ||
          v[2].toLowerCase().includes(term) ||
          v[14].toLowerCase().includes(term)
      )
      .slice(0, 10);
  }, [villages, query]);

  const selectedVillage = panel?.type === "village" ? panel.village : null;

  const handleSelectVillage = useCallback((v: VillageRawTuple | null) => {
    if (!v) {
      setPanel((prev) => (prev?.type === "village" ? null : prev));
      return;
    }
    setPanel({ type: "village", village: v });
  }, []);

  const handleTogglePlay = () => {
    setIsPlaying((prev) => {
      const next = !prev;
      if (next) {
        setPanel({ type: "affected" });
      }
      return next;
    });
  };

  const locateDevice = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      setDeviceLocation([coords.longitude, coords.latitude]);
    });
  };

  if (!data) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-[#e9eee9] text-[#123e5c] text-sm font-medium">
        Memuat dataset spasial RTD Bendungan Sermo...
      </div>
    );
  }

  return (
    <main className="relative h-screen w-screen flex flex-col overflow-hidden bg-[#e9eee9] text-[#17252e]">
      {/* APP HEADER DENGAN LOGO PU ASLI */}
      <header className="h-14 bg-white border-b border-slate-200 px-4 flex items-center justify-between z-30 shrink-0 shadow-xs">
        <div className="flex items-center gap-3">
          <img
            src="/images/Logo_Pu.png"
            alt="Logo Kementerian Pekerjaan Umum"
            className="w-9 h-9 object-contain shrink-0"
          />
          <div className="leading-tight">
            <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Kementerian Pekerjaan Umum
            </span>
            <div className="flex items-baseline gap-1.5">
              <strong className="text-sm font-extrabold text-[#123e5c]">Digital RTD</strong>
              <span className="text-sm font-medium text-slate-700">Bendungan Sermo</span>
            </div>
          </div>
        </div>

        <nav className="flex items-center gap-1.5" aria-label="Navigasi utama">
          <button
            type="button"
            onClick={() => setPanel({ type: "guide" })}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <Info size={16} className="text-[#075985]" />
            <span className="hidden sm:inline">Panduan</span>
          </button>
          <button
            type="button"
            onClick={() => setPanel({ type: "contacts" })}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <Phone size={16} className="text-[#075985]" />
            <span className="hidden sm:inline">Kontak</span>
          </button>
          <button
            type="button"
            onClick={() => setPanel({ type: "data" })}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <FileText size={16} className="text-[#075985]" />
            <span className="hidden sm:inline">Tentang data</span>
          </button>
        </nav>
      </header>

      {/* MAP WORKSPACE */}
      <section className="relative flex-1 w-full h-full overflow-hidden">
        {/* TOP-LEFT STACK */}
        <div className="absolute top-3 left-3 z-20 flex flex-col gap-2 max-w-[calc(100vw-24px)] sm:w-[340px]">
          <div ref={searchRef} className="relative">
            <div className="flex items-center bg-white border border-slate-200 rounded-xl px-3 h-10 shadow-md focus-within:border-[#075985]">
              <Search size={17} className="text-slate-400 shrink-0 mr-2" />
              <input
                value={query}
                onFocus={() => setSearchOpen(true)}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setSearchOpen(true);
                }}
                placeholder="Cari desa, titik kumpul, pengungsian…"
                className="w-full text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="text-slate-400 hover:text-slate-700"
                >
                  <X size={16} />
                </button>
              )}
            </div>

            {searchOpen && (
              <div className="mt-1.5 bg-white border border-slate-200 rounded-xl shadow-xl max-h-72 overflow-y-auto py-1.5">
                <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  {query ? `${searchResults.length} hasil ditemukan` : "Daftar wilayah terdampak RTD"}
                </div>
                {searchResults.map((v) => (
                  <button
                    key={v[0]}
                    type="button"
                    onClick={() => {
                      setQuery(`${v[0]} — ${v[1]}`);
                      setPanel({ type: "village", village: v });
                      setSearchOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-slate-50 flex items-center gap-2.5 border-b border-slate-50 last:border-0"
                  >
                    <span
                      className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                        v[13] === 1 ? "bg-[#eab308]" : "bg-[#f97316]"
                      }`}
                    />
                    <div className="min-w-0">
                      <strong className="block text-xs text-slate-900 truncate">
                        {v[0]} — {v[1]}
                      </strong>
                      <small className="block text-[11px] text-slate-500 truncate">
                        Kec. {v[2]} · Zona {v[13]} · {v[12].toLocaleString("id-ID")} jiwa
                      </small>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white/95 backdrop-blur-xs border border-slate-200 rounded-xl px-3.5 py-2 shadow-md flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-700">Skenario RTD</span>
            <div className="flex bg-slate-100 p-0.5 rounded-lg">
              {(["PMF", "TH"] as const).map((sc) => (
                <button
                  key={sc}
                  type="button"
                  onClick={() => {
                    setRtdScenario(sc);
                    setCurrentHour(0);
                    setIsPlaying(false);
                  }}
                  className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
                    rtdScenario === sc
                      ? "bg-[#075985] text-white shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {sc === "PMF" ? "PMF" : "Tanpa Hujan"}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* TOP-RIGHT STACK: Layer & Toggle Switch On/Off + Bar Vertikal Aksi Peta */}
        <div
          className={`absolute top-3 z-20 flex flex-col items-end gap-2 transition-all ${
            panel ? "right-3 md:right-[395px]" : "right-3"
          }`}
        >
          <div className="relative">
            <div className="flex items-center gap-2">
              {layersOpen && (
                <span className="px-3 py-1.5 rounded-lg bg-slate-900/90 text-white text-xs font-semibold shadow-md">
                  Layer & peta dasar
                </span>
              )}
              <button
                type="button"
                onClick={() => setLayersOpen(!layersOpen)}
                className="flex items-center gap-2 bg-white border border-slate-200 hover:bg-slate-50 text-[#123e5c] px-3.5 py-2 rounded-xl shadow-md text-xs font-bold"
              >
                <Layers3 size={17} />
                <span>Layer</span>
              </button>
            </div>

            {layersOpen && (
              <div className="mt-2 w-80 bg-white border border-slate-200 rounded-xl shadow-2xl p-3.5 text-xs max-h-[calc(100vh-140px)] overflow-y-auto">
                <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-slate-100">
                  <div>
                    <strong className="block text-[#123e5c]">Layer & peta dasar</strong>
                    <small className="text-[11px] text-slate-500">
                      Pilih peta dasar topografi & aktifkan layer batas
                    </small>
                  </div>
                  <button
                    type="button"
                    onClick={() => setLayersOpen(false)}
                    className="p-1 text-slate-400 hover:text-slate-700"
                  >
                    <X size={16} />
                  </button>
                </div>

                {/* BAGIAN 1: PILIHAN PETA DASAR TOPOGRAFI */}
                <div className="mb-3">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#123e5c] mb-1.5">
                    Peta Dasar
                  </div>
                  <div className="space-y-1 max-h-44 overflow-y-auto pr-1">
                    {BASEMAP_OPTIONS.map((bm) => (
                      <label
                        key={bm.value}
                        className={`flex items-center gap-2.5 p-1.5 rounded-lg cursor-pointer ${
                          basemap === bm.value ? "bg-slate-100" : "hover:bg-slate-50"
                        }`}
                      >
                        <input
                          type="radio"
                          name="basemap"
                          checked={basemap === bm.value}
                          onChange={() => setBasemap(bm.value)}
                          className="accent-[#075985]"
                        />
                        <div>
                          <strong className="block text-xs text-slate-800">{bm.label}</strong>
                          <small className="block text-[10px] text-slate-500">{bm.detail}</small>
                        </div>
                      </label>
                    ))}
                  </div>
                </div>

                {/* BAGIAN 2: LAYER & BATAS WILAYAH DENGAN TOGGLE SWITCH ON/OFF */}
                <div className="pt-2.5 border-t border-slate-200">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#123e5c] mb-2">
                    Layer & Batas Wilayah
                  </div>
                  <div className="space-y-1.5 font-sans text-xs text-slate-700">
                    {[
                      { key: "roadOverlay", label: "Jalan (overlay)" },
                      { key: "labelOverlay", label: "Nama tempat (overlay)" },
                      { key: "batasAwas", label: "Batas Awas (merah)" },
                      { key: "batasSiaga", label: "Batas Siaga (kuning)" },
                      { key: "batasWaspada", label: "Batas Waspada 2 (biru)" },
                      { key: "kontur", label: "Kontur (interval 30 m, tebal = 150 m)" },
                      { key: "cells", label: "Simulasi genangan (sel 100 m)" },
                      { key: "villages", label: "Titik desa / dukuh terdampak" },
                    ].map((item) => {
                      const active = layers[item.key as keyof MapLayerFlags];
                      return (
                        <div
                          key={item.key}
                          onClick={() =>
                            setLayers((prev) => ({ ...prev, [item.key]: !active }))
                          }
                          className="flex items-center justify-between gap-3 py-1.5 px-1.5 rounded-lg hover:bg-slate-50 cursor-pointer select-none"
                        >
                          <span className="font-medium text-xs text-slate-700 leading-snug">
                            {item.label}
                          </span>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={active}
                            onClick={(e) => {
                              e.stopPropagation();
                              setLayers((prev) => ({ ...prev, [item.key]: !active }));
                            }}
                            className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-200 focus:outline-none ${
                              active ? "bg-[#0284c7]" : "bg-slate-300"
                            }`}
                          >
                            <span
                              className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform duration-200 ${
                                active ? "translate-x-[18px]" : "translate-x-[3px]"
                              }`}
                            />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Bar Vertikal Aksi Peta */}
          <div className="flex flex-col bg-white border border-slate-200 rounded-xl shadow-md overflow-hidden divide-y divide-slate-100">
            <button
              type="button"
              onClick={locateDevice}
              title="Gunakan lokasi saya"
              className="p-2.5 text-[#123e5c] hover:bg-slate-50"
            >
              <LocateFixed size={18} />
            </button>
            <button
              type="button"
              onClick={() => {
                setResetZoomToken((t) => t + 1);
                setPanel(null);
              }}
              title="Zoom to Layer (Perbesar ke wilayah terdampak)"
              className="p-2.5 text-[#123e5c] hover:bg-slate-50"
            >
              <Home size={18} />
            </button>
            <button
              type="button"
              onClick={() => setSimBarOpen(!simBarOpen)}
              title="Panel Simulasi Waktu Dam-Break"
              className={`p-2.5 hover:bg-slate-50 ${
                simBarOpen ? "bg-sky-50 text-[#075985]" : "text-[#123e5c]"
              }`}
            >
              <Timer size={18} />
            </button>
          </div>
        </div>

        {/* LEAFLET MAP CANVAS */}
        <RtdMapCanvas
          data={data}
          scenario={rtdScenario}
          currentHour={currentHour}
          basemap={basemap}
          resetZoomToken={resetZoomToken}
          deviceLocation={deviceLocation}
          selectedVillageCode={selectedVillage ? selectedVillage[0] : null}
          onSelectVillage={handleSelectVillage}
          layers={layers}
        />

        {/* BOTTOM-LEFT: LEGENDA */}
        <div className="absolute bottom-8 left-3 z-20 bg-white/95 backdrop-blur-xs border border-slate-200 rounded-xl shadow-lg w-72 overflow-hidden text-xs">
          <button
            type="button"
            onClick={() => setLegendOpen(!legendOpen)}
            className="w-full px-3.5 py-2.5 flex items-center justify-between font-extrabold tracking-wide uppercase text-[11px] text-[#123e5c] bg-white hover:bg-slate-50"
          >
            <span>LEGENDA</span>
            {legendOpen ? <ChevronDown size={15} /> : <ChevronUp size={15} />}
          </button>

          {legendOpen && (
            <div className="px-3.5 pb-3 pt-1 border-t border-slate-100 space-y-2 text-[11px]">
              <div className="font-bold text-slate-700">Tinggi genangan maks</div>
              <div className="grid grid-cols-2 gap-1.5">
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-xs bg-[#94a3b8]/45 shrink-0" />
                  <span>Belum tergenang</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-xs bg-[#6baed6] shrink-0" />
                  <span>≤ 2 m</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-xs bg-[#3182bd] shrink-0" />
                  <span>&lt; 3 m</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-xs bg-[#08519c] shrink-0" />
                  <span>≤ 5 m</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-xs bg-[#08306b] shrink-0" />
                  <span>&gt; 5 m</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-xs bg-[#dbe9f5] border border-dashed border-[#6baed6] shrink-0" />
                  <span>Sudah surut</span>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 space-y-1 text-[10.5px] text-slate-600">
                <div className="flex items-center gap-2">
                  <span className="w-3.5 h-0.5 bg-[#854d0e] inline-block shrink-0" />
                  <span>Garis cokelat = kontur (30 m / 150 m)</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-[#1e293b] border-2 border-[#eab308] shrink-0" />
                  <span>Tepi kuning = Zona Bahaya 1</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-[#1e293b] border-2 border-[#f97316] shrink-0" />
                  <span>Tepi oranye = Zona Bahaya 2</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* BOTTOM-CENTER: Kontrol Pemutar Simulasi Banjir */}
        {simBarOpen && (
          <div
            className={`absolute bottom-8 z-20 bg-white/95 backdrop-blur-xs border border-slate-200 rounded-xl shadow-xl px-3.5 py-2 flex items-center gap-2.5 w-[90vw] max-w-[440px] transition-all ${
              panel ? "left-[315px]" : "left-1/2 -translate-x-1/2"
            }`}
          >
            <button
              type="button"
              onClick={handleTogglePlay}
              className="px-3 h-8 rounded-lg bg-[#075985] hover:bg-[#123e5c] text-white text-xs font-semibold flex items-center justify-center gap-1.5 shrink-0"
              aria-label={isPlaying ? "Jeda simulasi" : "Putar simulasi"}
            >
              {isPlaying ? <Pause size={14} /> : <Play size={14} />}
              <span>{isPlaying ? "Jeda" : "Putar"}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setCurrentHour(0);
              }}
              className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 shrink-0"
              title="Ulangi dari t = 0"
            >
              <RotateCcw size={14} />
            </button>

            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between text-[11px] mb-1">
                <span className="font-semibold text-slate-600">Pasca-Runtuh</span>
                <strong className="font-mono text-[#123e5c]">t = {currentHour.toFixed(1)} jam</strong>
              </div>
              <input
                type="range"
                min={0}
                max={maxHour}
                step={0.1}
                value={currentHour}
                onChange={(e) => {
                  setIsPlaying(false);
                  setCurrentHour(parseFloat(e.target.value));
                }}
                className="w-full accent-[#075985] h-1.5 bg-slate-200 rounded-lg cursor-pointer"
              />
            </div>

            <select
              value={speed}
              onChange={(e) => setSpeed(Number(e.target.value))}
              className="text-xs font-mono border border-slate-200 rounded-lg px-2 py-1 bg-slate-50 text-slate-700"
            >
              <option value={0.5}>0.5x</option>
              <option value={1}>1x</option>
              <option value={2}>2x</option>
            </select>
          </div>
        )}

        {/* RIGHT INSPECTOR PANEL */}
        {panel && (
          <aside className="absolute top-0 right-0 bottom-0 w-full md:w-[380px] bg-white border-l border-slate-200 shadow-2xl z-30 flex flex-col">
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/80 shrink-0">
              <div className="flex items-center gap-2">
                {panel.type === "village" && (
                  <button
                    type="button"
                    onClick={() => setPanel({ type: "affected" })}
                    className="px-2 py-0.5 rounded bg-slate-200/70 hover:bg-slate-200 text-[11px] font-semibold text-slate-700"
                  >
                    ← Daftar Desa
                  </button>
                )}
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#075985]">
                  {panel.type === "affected" && "Desa Terdampak Simulasi"}
                  {panel.type === "village" && "Informasi Area RTD"}
                  {panel.type === "guide" && "Panduan Penggunaan"}
                  {panel.type === "contacts" && "Kontak Darurat RTD"}
                  {panel.type === "data" && "Transparansi & Sumber Data"}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setPanel(null)}
                className="p-1 rounded-lg hover:bg-slate-200/70 text-slate-500"
                aria-label="Tutup panel"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3 text-xs">
              {panel.type === "affected" && (
                <>
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] uppercase tracking-wider font-bold text-slate-400 block">
                        Desa Terdampak ({rtdScenario})
                      </span>
                      <strong className="text-base font-extrabold text-[#123e5c]">
                        {affectedList.rows.length} / {villages.length} desa
                      </strong>
                    </div>
                    <div className="text-right">
                      <span className="text-[11px] font-mono font-bold text-slate-800 block">
                        {affectedList.totalJiwa.toLocaleString("id-ID")} jiwa
                      </span>
                      <span className="text-[11px] text-slate-500">
                        {affectedList.totalSurut} desa surut
                      </span>
                    </div>
                  </div>

                  {affectedList.rows.length === 0 ? (
                    <div className="p-6 rounded-xl border border-dashed border-slate-200 text-center text-slate-400">
                      Menunggu gelombang air mencapai pemukiman pada{" "}
                      <strong>t = {currentHour.toFixed(1)} jam</strong>...
                    </div>
                  ) : (
                    <div className="border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-100">
                      {affectedList.rows.map(({ raw, status }) => (
                        <button
                          key={raw[0]}
                          type="button"
                          onClick={() => setPanel({ type: "village", village: raw })}
                          className="w-full text-left px-3 py-2.5 hover:bg-amber-50/70 transition-colors flex items-center justify-between gap-2"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                                status === "Tergenang"
                                  ? "bg-[#08519c]"
                                  : "bg-[#dbe9f5] border border-[#3182bd]"
                              }`}
                            />
                            <div className="min-w-0">
                              <strong className="block text-xs text-slate-900 truncate">
                                {raw[1]}
                              </strong>
                              <span className="block text-[11px] text-slate-500 truncate">
                                Kec. {raw[2]} · Tiba {raw[6].toFixed(1)} jam
                              </span>
                            </div>
                          </div>

                          <div className="text-right shrink-0">
                            <span
                              className={`inline-block px-2 py-0.5 rounded text-[10.5px] font-semibold ${
                                status === "Tergenang"
                                  ? "bg-sky-100 text-sky-900"
                                  : "bg-slate-100 text-slate-600"
                              }`}
                            >
                              {status}
                            </span>
                            <span className="block text-[11px] font-mono text-slate-600 mt-0.5">
                              {raw[12].toLocaleString("id-ID")} jiwa
                            </span>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}

              {panel.type === "village" && (
                <>
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="px-2 py-0.5 rounded bg-[#123e5c] text-white font-mono font-bold text-[11px]">
                        {panel.village[0]}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded font-bold text-[11px] ${
                          panel.village[13] === 1
                            ? "bg-rose-100 text-rose-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        Zona Bahaya {panel.village[13]}
                      </span>
                    </div>
                    <h2 className="text-base font-extrabold text-slate-900">{panel.village[1]}</h2>
                    <p className="text-slate-500">
                      Kecamatan {panel.village[2]} · Jarak {panel.village[3].toFixed(2)} km dari
                      bendungan
                    </p>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80">
                      <span className="text-[10px] text-slate-500 block">Waktu Tiba</span>
                      <strong className="text-sm font-mono text-[#123e5c]">
                        {panel.village[6]} jam
                      </strong>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80">
                      <span className="text-[10px] text-slate-500 block">Waktu Surut</span>
                      <strong className="text-sm font-mono text-slate-800">
                        {panel.village[8]} jam
                      </strong>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80">
                      <span className="text-[10px] text-slate-500 block">Tinggi Maks</span>
                      <strong className="text-sm font-mono text-sky-800">
                        {panel.village[5]} m
                      </strong>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl border border-slate-200 space-y-2">
                    <div className="flex items-center gap-1.5 font-bold text-[#123e5c]">
                      <Users size={15} />
                      <span>Populasi Terdampak ({rtdScenario})</span>
                    </div>
                    <div className="text-xl font-extrabold font-mono text-slate-900">
                      {panel.village[12].toLocaleString("id-ID")}{" "}
                      <span className="text-xs font-normal text-slate-500">jiwa</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 text-[11px]">
                      <div>
                        <span className="text-slate-400 block">Rentan 1</span>
                        <strong>{panel.village[9].toLocaleString("id-ID")}</strong>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Rentan 2</span>
                        <strong>{panel.village[10].toLocaleString("id-ID")}</strong>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Dewasa</span>
                        <strong>{panel.village[11].toLocaleString("id-ID")}</strong>
                      </div>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-1.5">
                    <div className="flex items-center gap-1.5 font-bold text-emerald-900">
                      <MapPin size={15} />
                      <span>Rekomendasi Titik Evakuasi</span>
                    </div>
                    <strong className="block text-sm text-emerald-950">{panel.village[14]}</strong>
                    <p className="text-emerald-800">
                      Kec. {panel.village[15]} · Jarak tempuh {panel.village[16]} km (±
                      {panel.village[17]} menit)
                    </p>
                  </div>
                </>
              )}

              {panel.type === "guide" && (
                <ol className="space-y-3 text-slate-700">
                  <li>
                    <strong className="block text-[#123e5c]">1. Temukan lokasi</strong>
                    Cari desa, titik kumpul, atau pengungsian di kotak pencarian kiri atas untuk
                    menyorot lokasi di peta.
                  </li>
                  <li>
                    <strong className="block text-[#123e5c]">2. Putar simulasi banjir</strong>
                    Tekan tombol Putar di bagian bawah; daftar nama desa yang terdampak akan
                    otomatis muncul di panel samping kanan ini.
                  </li>
                  <li>
                    <strong className="block text-[#123e5c]">3. Baca informasi evakuasi</strong>
                    Klik nama desa di daftar atau lingkaran wilayah pada peta untuk melihat estimasi
                    waktu tiba air dan titik pengungsian.
                  </li>
                </ol>
              )}

              {panel.type === "contacts" && (
                <div className="space-y-2.5">
                  <p className="text-slate-600">
                    Koordinasi darurat mengacu pada Dokumen Rencana Tindak Darurat (RTD) Bendungan
                    Sermo — BBWS Serayu Opak.
                  </p>
                  <div className="p-3 rounded-xl border border-slate-200">
                    <strong className="block text-slate-900">UPB Bendungan Sermo</strong>
                    <span className="text-slate-500">BBWS Serayu Opak · Kulon Progo</span>
                  </div>
                  <div className="p-3 rounded-xl border border-slate-200">
                    <strong className="block text-slate-900">BPBD Kabupaten Kulon Progo</strong>
                    <span className="text-slate-500">Pusdalops Penanggulangan Bencana</span>
                  </div>
                </div>
              )}

              {panel.type === "data" && (
                <div className="space-y-2.5 text-slate-600">
                  <div className="flex items-center gap-2 font-bold text-[#123e5c]">
                    <Waves size={16} />
                    <span>Dataset RTD Bendungan Sermo (2021)</span>
                  </div>
                  <p>
                    Data spasial genangan, kontur topografi 30m/150m, batas siaga/awas, waktu tiba
                    banjir, dan populasi terdampak diekstrak dari Lampiran Dokumen RTD Bendungan
                    Sermo 2021.
                  </p>
                </div>
              )}
            </div>
          </aside>
        )}
      </section>
    </main>
  );
}