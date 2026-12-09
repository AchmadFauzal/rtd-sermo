"use client";

import type { ReactNode } from "react";
import { Layers3, X } from "lucide-react";
import { CartographicSymbol, type CartographicSymbolDefinition } from "./CartographicSymbol";
import { LEGEND_DEFINITIONS } from "./MapLegend";
import type { BasemapKey, MapLayerFlags } from "./RtdMapCanvas";

interface BasemapOption {
  value: BasemapKey;
  label: string;
  detail: string;
  preview: string;
}

interface LayerOption {
  key: keyof MapLayerFlags;
  label: string;
  note?: string;
}

interface LayerGroupDefinition {
  title: string;
  status: string;
  items: LayerOption[];
}

const BASEMAP_OPTIONS: BasemapOption[] = [
  { value: "osmfr", label: "OSM Prancis", detail: "Peta kontur & jalan · OSM France", preview: "bg-[#e8eee4]" },
  { value: "esri_topo", label: "Topografi (Esri)", detail: "Topografi & hidrografi · Esri", preview: "bg-[#e3e7d5]" },
  { value: "opentopo", label: "OpenTopoMap", detail: "Kontur elevasi & relief · OSM", preview: "bg-[#e3e7d5]" },
  { value: "esri_imagery", label: "Citra Satelit (Esri)", detail: "Citra satelit · Esri", preview: "bg-[#425b43]" },
];

const LAYER_GROUPS: LayerGroupDefinition[] = [
  {
    title: "Simulasi RTD",
    status: "SIMULASI",
    items: [
      { key: "cells", label: "Genangan simulasi (sel 100 m)" },
      { key: "villages", label: "Titik desa / dukuh terdampak" },
      { key: "batasAwas", label: "Batas Awas (simulasi)" },
      { key: "batasSiaga", label: "Batas Siaga (simulasi)" },
      { key: "batasWaspada", label: "Batas Waspada 2 (simulasi)" },
    ],
  },
  {
    title: "Evakuasi",
    status: "REFERENSI",
    items: [
      { key: "assemblyPoints", label: "Titik kumpul", note: "Belum terverifikasi." },
      { key: "shelters", label: "Lokasi pengungsian", note: "Data lokasi referensi." },
      {
        key: "evacuationRoutes",
        label: "Relasi evakuasi skematik",
        note: "Bukan rute jalan atau arahan evakuasi resmi.",
      },
    ],
  },
  {
    title: "Infrastruktur",
    status: "REFERENSI",
    items: [
      { key: "dam", label: "Bendungan Sermo" },
      { key: "weirs", label: "Bendung" },
      { key: "roads", label: "Jalan nasional" },
      { key: "bridges", label: "Jembatan" },
      { key: "infrastructure", label: "Infrastruktur lokal" },
    ],
  },
  {
    title: "Hidrografi",
    status: "REFERENSI",
    items: [
      { key: "reservoir", label: "Waduk Sermo" },
      { key: "rivers", label: "Sungai" },
    ],
  },
  {
    title: "Survei / referensi",
    status: "REFERENSI",
    items: [
      { key: "administrativeBoundary", label: "Batas administrasi" },
      {
        key: "reconstructedBoundary",
        label: "Batas banjir rekonstruksi",
        note: "Referensi rekonstruksi, bukan batas resmi.",
      },
      { key: "kontur", label: "Kontur (interval 30 m; tebal 150 m)" },
      { key: "roadOverlay", label: "Jalan (overlay peta dasar)" },
      { key: "labelOverlay", label: "Nama tempat (overlay peta dasar)" },
    ],
  },
];

const MENU_ONLY_SYMBOLS: Partial<Record<keyof MapLayerFlags, CartographicSymbolDefinition>> = {
  cells: {
    kind: "polygon",
    fillColor: "#297fa7",
    fillOpacity: 0.38,
    outlineColor: "#165b78",
    outlineWidth: 1.5,
    pattern: "diagonal",
  },
  villages: {
    kind: "point",
    path: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 3a6 6 0 1 1 0 12 6 6 0 0 1 0-12Zm-1.25 2.5h2.5v2.25h2.25v2.5h-2.25v2.25h-2.5v-2.25H8.5v-2.5h2.25V8.5Z",
    color: "#59646a",
    haloWidth: 1.2,
  },
  roadOverlay: {
    kind: "line",
    color: "#b46f00",
    casingColor: "rgba(255,255,255,0.92)",
    casingWidth: 2,
  },
  labelOverlay: {
    kind: "point",
    path: "M3 4h18v16H3V4Zm3 3v2h12V7H6Zm0 4v2h9v-2H6Zm0 4v2h7v-2H6Z",
    color: "#65716b",
    haloWidth: 1.5,
  },
};

function layerSymbol(key: keyof MapLayerFlags): CartographicSymbolDefinition {
  const symbol =
    LEGEND_DEFINITIONS.find((definition) => definition.key === key)?.symbol ??
    MENU_ONLY_SYMBOLS[key];
  if (!symbol) throw new Error(`Simbol kartografi tidak tersedia untuk layer ${key}`);
  return symbol;
}

export function LayerManager({
  open,
  onOpenChange,
  basemap,
  onBasemapChange,
  layers,
  onToggleLayer,
  onResetLayers,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  basemap: BasemapKey;
  onBasemapChange: (basemap: BasemapKey) => void;
  layers: MapLayerFlags;
  onToggleLayer: (key: keyof MapLayerFlags) => void;
  onResetLayers: () => void;
}) {
  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        aria-label={open ? "Tutup pengelola layer" : "Buka pengelola layer"}
        onClick={() => onOpenChange(!open)}
        className={`flex h-11 min-w-24 items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 shadow-md transition-colors ${
          open ? "bg-slate-100" : "bg-white hover:bg-slate-50"
        } text-xs font-bold text-[#123e5c]`}
      >
        <Layers3 size={18} />
        <span>Layer</span>
      </button>
      {open && (
        <section
          className="absolute right-0 top-[calc(100%+0.5rem)] z-30 w-[min(22.5rem,calc(100vw-1rem))] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl"
          aria-label="Pengelola layer"
        >
          <div className="flex min-h-16 items-center justify-between gap-3 border-b border-slate-200 p-3">
            <span className="flex min-w-0 flex-col">
              <strong className="text-[13px] text-[#123e5c]">Layer & peta dasar</strong>
              <small className="mt-0.5 text-[10px] text-slate-500">
                Atur konteks yang terlihat di peta
              </small>
            </span>
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              aria-label="Tutup pengelola layer"
              className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-slate-500 hover:bg-slate-100"
            >
              <X size={18} />
            </button>
          </div>
          <div className="max-h-[min(42rem,calc(100dvh-8rem))] overflow-y-auto overscroll-contain">
            <LayerGroup title="Peta dasar" status="Pilih satu" className="pt-2">
              <div className="grid gap-1">
                {BASEMAP_OPTIONS.map((option) => (
                  <label
                    key={option.value}
                    className={`flex min-h-11 min-w-0 cursor-pointer items-center gap-2 rounded-md px-2 py-1 transition-colors hover:bg-slate-100 ${
                      basemap === option.value
                        ? "bg-slate-100 shadow-[inset_3px_0_0_#075985]"
                        : ""
                    }`}
                  >
                    <input
                      type="radio"
                      name="basemap"
                      checked={basemap === option.value}
                      onChange={() => onBasemapChange(option.value)}
                      className="m-0 h-4 w-4 shrink-0 accent-[#075985]"
                    />
                    <span
                      className={`h-10 w-10 shrink-0 rounded-md border border-slate-300 ${option.preview}`}
                      aria-hidden="true"
                    />
                    <span className="flex min-w-0 flex-col">
                      <strong className="text-[11px] text-slate-800">{option.label}</strong>
                      <small className="mt-0.5 text-[9px] text-slate-500">{option.detail}</small>
                    </span>
                  </label>
                ))}
              </div>
            </LayerGroup>

            <div className="flex min-h-9 items-center justify-between bg-slate-100 px-3 text-[10px] font-extrabold uppercase tracking-[.07em] text-[#123e5c]">
              <span>Layer data</span>
              <button
                type="button"
                onClick={onResetLayers}
                className="min-h-8 px-2 text-[10px] font-bold normal-case tracking-normal text-[#075985] hover:underline"
              >
                Atur ulang
              </button>
            </div>
            {LAYER_GROUPS.map((group) => (
              <LayerGroup key={group.title} title={group.title} status={group.status}>
                {group.items.map((item) => (
                  <LayerToggle
                    key={item.key}
                    item={item}
                    symbol={layerSymbol(item.key)}
                    checked={layers[item.key]}
                    onChange={() => onToggleLayer(item.key)}
                  />
                ))}
              </LayerGroup>
            ))}
          </div>
        </section>
      )}
    </>
  );
}

function LayerGroup({
  title,
  status,
  children,
  className = "",
}: {
  title: string;
  status: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <fieldset className={`m-0 min-w-0 border-0 border-b border-slate-200 px-3 pb-3 ${className}`}>
      <legend className="flex w-full items-center justify-between gap-2 pt-2.5 text-[10px] font-extrabold uppercase tracking-[.06em] text-[#123e5c]">
        <span>{title}</span>
        <small className="whitespace-nowrap text-[8px] font-semibold tracking-[.06em] text-slate-500">
          {status}
        </small>
      </legend>
      {children}
    </fieldset>
  );
}

function LayerToggle({
  item,
  symbol,
  checked,
  onChange,
}: {
  item: LayerOption;
  symbol: CartographicSymbolDefinition;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <label className="flex min-h-11 min-w-0 cursor-pointer items-center gap-2 rounded-md px-2 py-1 transition-colors hover:bg-slate-100">
      <input
        type="checkbox"
        checked={checked}
        onChange={onChange}
        className="m-0 h-4 w-4 shrink-0 accent-[#075985]"
      />
      <CartographicSymbol symbol={symbol} />
      <span className="min-w-0 text-[11px] text-slate-800">
        {item.label}
        {item.note && <small className="mt-0.5 text-[9px] text-slate-500">{item.note}</small>}
      </span>
    </label>
  );
}
