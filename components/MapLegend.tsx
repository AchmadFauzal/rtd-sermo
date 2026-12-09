import { ChevronDown, ChevronUp } from "lucide-react";
import { CartographicSymbol, type CartographicSymbolDefinition } from "./CartographicSymbol";
import type { MapLayerFlags } from "./RtdMapCanvas";

type LegendGroup =
  | "HAZARD"
  | "EVACUATION"
  | "INFRASTRUCTURE"
  | "HYDROGRAPHY"
  | "SURVEY / REFERENCE";

export interface LegendDefinition {
  key: keyof MapLayerFlags;
  group: LegendGroup;
  label: string;
  symbol: CartographicSymbolDefinition;
  note?: string;
}

const LEGEND_GROUP_ORDER: readonly LegendGroup[] = [
  "HAZARD",
  "EVACUATION",
  "INFRASTRUCTURE",
  "HYDROGRAPHY",
  "SURVEY / REFERENCE",
];

export const LEGEND_DEFINITIONS: readonly LegendDefinition[] = [
  {
    key: "batasAwas",
    group: "HAZARD",
    label: "Batas Awas",
    symbol: {
      kind: "polygon",
      fillColor: "#ef4444",
      fillOpacity: 0.1,
      outlineColor: "#dc2626",
      outlineWidth: 1.7,
    },
  },
  {
    key: "batasSiaga",
    group: "HAZARD",
    label: "Batas Siaga",
    symbol: {
      kind: "polygon",
      fillColor: "#facc15",
      fillOpacity: 0.08,
      outlineColor: "#eab308",
      outlineWidth: 1.5,
    },
  },
  {
    key: "batasWaspada",
    group: "HAZARD",
    label: "Batas Waspada 2",
    symbol: {
      kind: "polygon",
      fillColor: "#3b82f6",
      fillOpacity: 0.07,
      outlineColor: "#2563eb",
      outlineWidth: 1.4,
    },
  },
  {
    key: "assemblyPoints",
    group: "EVACUATION",
    label: "Titik kumpul",
    symbol: {
      kind: "point",
      path: "M12 1.5 16 5.5 14.2 7.3 13.4 6.5V10.6H17.5V9.4L16.7 10.2 14.9 8.4 18.9 4.4 22.9 8.4 21.1 10.2 20.3 9.4V13.4H13.4V17.5H14.6L13.8 16.7 15.6 14.9 19.6 18.9 15.6 22.9 13.8 21.1 14.6 20.3H10.6V13.4H6.5V14.6L7.3 13.8 9.1 15.6 5.1 19.6 1.1 15.6 2.9 13.8 3.7 14.6V10.6H10.6V6.5H9.4L10.2 7.3 8.4 9.1 4.4 5.1 8.4 1.1 10.2 2.9 9.4 3.7H13.4V6.5L12 5.1 10.6 6.5V3.7L12 2.3 13.4 3.7V6.5L12 7.9 10.6 6.5Z",
      color: "#00639a",
      haloWidth: 1.8,
    },
  },
  {
    key: "shelters",
    group: "EVACUATION",
    label: "Lokasi pengungsian",
    symbol: {
      kind: "point",
      path: "M2 10.4 12 2l10 8.4-1.8 2.1-1.7-1.4V22h-13V11.1l-1.7 1.4L2 10.4Zm6.7 1.3v7.1h2.1v-4.2h2.4v4.2h2.1v-7.1L12 8.9l-3.3 2.8Z",
      color: "#672d73",
      haloWidth: 1.8,
    },
  },
  {
    key: "evacuationRoutes",
    group: "EVACUATION",
    label: "Relasi evakuasi skematik",
    note: "Bukan rute jalan atau arahan evakuasi resmi.",
    symbol: {
      kind: "line",
      color: "#147d55",
      casingColor: "rgba(255,255,255,0.92)",
      casingWidth: 3,
      dasharray: "3 1.5",
    },
  },
  {
    key: "dam",
    group: "INFRASTRUCTURE",
    label: "Bendungan",
    symbol: {
      kind: "point",
      path: "M4 3h16l-2 14H6L4 3Zm-2 16h20v3H2v-3ZM8 6l1.1 8h5.8L16 6H8Z",
      color: "#593b12",
      haloWidth: 2,
    },
  },
  {
    key: "roads",
    group: "INFRASTRUCTURE",
    label: "Jalan nasional",
    symbol: {
      kind: "line",
      color: "#b46f00",
      casingColor: "rgba(255,255,255,0.92)",
      casingWidth: 2,
    },
  },
  {
    key: "bridges",
    group: "INFRASTRUCTURE",
    label: "Jembatan",
    symbol: {
      kind: "point",
      path: "M2 5h20v3H2V5Zm2 5h3v9H4v-9Zm13 0h3v9h-3v-9ZM2 20h20v2H2v-2Zm5-7h10v2H7v-2Z",
      color: "#705080",
      fillRule: "nonzero",
      haloWidth: 1.8,
    },
  },
  {
    key: "weirs",
    group: "INFRASTRUCTURE",
    label: "Bendung",
    symbol: {
      kind: "point",
      path: "M2 4h20v4H2V4Zm2 6h3v9H4v-9Zm13 0h3v9h-3v-9ZM7 11l2.5 3 2.5-3 2.5 3 2.5-3v5l-2.5 3-2.5-3-2.5 3L7 16v-5Z",
      color: "#28766d",
      haloWidth: 1.8,
    },
  },
  {
    key: "infrastructure",
    group: "INFRASTRUCTURE",
    label: "Infrastruktur lokal",
    symbol: {
      kind: "point",
      path: "M3 4h18v4H3V4Zm2 6h4v10H5V10Zm10 0h4v10h-4V10Zm-4 0h2v10h-2V10ZM2 21h20v2H2v-2Z",
      color: "#4b555a",
      fillRule: "nonzero",
      haloWidth: 1.6,
    },
  },
  {
    key: "rivers",
    group: "HYDROGRAPHY",
    label: "Sungai",
    symbol: {
      kind: "line",
      color: "#187ba8",
      casingColor: "rgba(255,255,255,0.92)",
      casingWidth: 2,
    },
  },
  {
    key: "reservoir",
    group: "HYDROGRAPHY",
    label: "Waduk Sermo",
    symbol: {
      kind: "polygon",
      fillColor: "#2f91b8",
      fillOpacity: 0.3,
      outlineColor: "#146487",
      outlineWidth: 1.6,
    },
  },
  {
    key: "administrativeBoundary",
    group: "SURVEY / REFERENCE",
    label: "Batas administrasi",
    symbol: {
      kind: "line",
      color: "#65716b",
      casingColor: "rgba(255,255,255,0.92)",
      casingWidth: 2,
      dasharray: "4 3",
    },
  },
  {
    key: "reconstructedBoundary",
    group: "SURVEY / REFERENCE",
    label: "Batas banjir rekonstruksi",
    note: "Referensi rekonstruksi, bukan batas resmi.",
    symbol: {
      kind: "polygon",
      fillColor: "#c23c83",
      fillOpacity: 0.12,
      outlineColor: "#a31e67",
      outlineWidth: 2.2,
      outlineDasharray: "5 2",
    },
  },
  {
    key: "kontur",
    group: "SURVEY / REFERENCE",
    label: "Kontur (30 m / 150 m)",
    symbol: {
      kind: "line",
      color: "#854d0e",
      casingColor: "rgba(255,255,255,0.75)",
      casingWidth: 1,
    },
  },
];

const FLOOD_DEPTHS = [
  { color: "bg-[#94a3b8]/45", label: "Belum tergenang" },
  { color: "bg-[#6baed6]", label: "≤ 2 m" },
  { color: "bg-[#3182bd]", label: "< 3 m" },
  { color: "bg-[#08519c]", label: "≤ 5 m" },
  { color: "bg-[#08306b]", label: "> 5 m" },
  { color: "bg-[#dbe9f5] border border-dashed border-[#6baed6]", label: "Sudah surut" },
];

export function MapLegend({
  layers,
  open,
  simulationBarOpen,
  onToggle,
}: {
  layers: MapLayerFlags;
  open: boolean;
  simulationBarOpen: boolean;
  onToggle: () => void;
}) {
  const items = LEGEND_DEFINITIONS.filter((item) => layers[item.key]);
  const groups = LEGEND_GROUP_ORDER.map((group) => ({
    group,
    items: items.filter((item) => item.group === group),
  })).filter(({ group, items: groupItems }) => groupItems.length > 0 || (group === "HAZARD" && layers.cells));
  const bottomPosition = simulationBarOpen
    ? "bottom-24 min-[1320px]:bottom-4 max-[560px]:bottom-[5.5rem]"
    : "bottom-4 max-[560px]:bottom-2";

  return (
    <section
      className={`absolute ${bottomPosition} left-4 z-20 w-[min(26rem,calc(100vw-2rem))] max-h-[min(40dvh,24rem)] overflow-auto rounded-lg border border-slate-200 bg-white/[0.96] shadow-xl backdrop-blur-xs max-[560px]:left-2 max-[560px]:max-w-[calc(100vw-4.75rem)]`}
      aria-label="Legenda peta"
    >
      <header
        className={`flex min-h-10 items-center justify-between gap-3 px-3 ${
          open ? "border-b border-slate-200" : ""
        }`}
      >
        <strong className="text-[10px] font-extrabold tracking-[.07em] text-[#123e5c]">
          LEGENDA
        </strong>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          aria-label={open ? "Tutup legenda" : "Buka legenda"}
          className="grid h-8 w-8 place-items-center rounded-md text-[#075985] hover:bg-slate-100"
        >
          {open ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
        </button>
      </header>
      {open && (
        <div className="grid grid-cols-2 gap-x-5 gap-y-3 p-3 max-[560px]:grid-cols-1">
          {layers.villages && (
            <section className="col-span-full min-w-0 border-b border-slate-100 pb-2">
              <h3 className="mb-2 text-[8px] font-extrabold tracking-[.08em] text-slate-500">
                ZONA BAHAYA RTD · TITIK REFERENSI
              </h3>
              <div className="grid grid-cols-2 gap-2">
                <span className="flex items-center gap-2 text-[10px] text-slate-600">
                  <i className="h-[18px] w-[18px] shrink-0 rounded-full border-[3px] border-[#eab308] bg-[#1e293b]" />
                  Zona 1 (Z1)
                </span>
                <span className="flex items-center gap-2 text-[10px] text-slate-600">
                  <i className="h-[18px] w-[18px] shrink-0 rounded-full border-[3px] border-[#f97316] bg-[#1e293b]" />
                  Zona 2 (Z2)
                </span>
                <small className="col-span-full text-[8px] leading-[1.35] text-slate-500">
                  Klasifikasi titik desa, bukan batas poligon zona.
                </small>
              </div>
            </section>
          )}
          {groups.map(({ group, items: groupItems }) => (
            <section className="min-w-0" key={group}>
              <h3 className="mb-2 text-[8px] font-extrabold tracking-[.08em] text-slate-500">
                {group}
              </h3>
              <div className="grid gap-2">
                {group === "HAZARD" && layers.cells && (
                  <>
                    <strong className="text-[10px] font-semibold text-slate-600">
                      Tinggi genangan maks
                    </strong>
                    <div className="grid grid-cols-2 gap-x-3 gap-y-2">
                      {FLOOD_DEPTHS.map((depth) => (
                        <span
                          key={depth.label}
                          className="flex min-w-0 items-center gap-2 text-[10px] text-slate-600"
                        >
                          <i className={`h-3 w-3 shrink-0 rounded-[2px] ${depth.color}`} />
                          {depth.label}
                        </span>
                      ))}
                    </div>
                  </>
                )}
                {groupItems.map((item) => (
                  <div className="min-w-0" key={item.key}>
                    <span className="flex min-w-0 items-center gap-2 text-[10px] text-slate-600">
                      <CartographicSymbol symbol={item.symbol} />
                      {item.label}
                    </span>
                    {item.note && (
                      <small className="mt-1 block pl-8 text-[8px] leading-[1.35] text-slate-500">
                        {item.note}
                      </small>
                    )}
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </section>
  );
}
