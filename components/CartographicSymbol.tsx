import { useId } from "react";

export type CartographicSymbolDefinition =
  | {
      kind: "point";
      path: string;
      color: string;
      haloColor?: string;
      haloWidth?: number;
      fillRule?: "nonzero" | "evenodd";
    }
  | {
      kind: "line";
      color: string;
      casingColor?: string;
      casingWidth?: number;
      dasharray?: string;
    }
  | {
      kind: "polygon";
      fillColor: string;
      fillOpacity: number;
      outlineColor: string;
      outlineWidth: number;
      outlineDasharray?: string;
      pattern?: "diagonal" | "crosshatch";
    };

export function CartographicSymbol({
  symbol,
  className = "",
}: {
  symbol: CartographicSymbolDefinition;
  className?: string;
}) {
  const patternId = useId().replace(/:/g, "");

  if (symbol.kind === "point") {
    return (
      <svg
        className={`block h-[19px] w-[19px] flex-none overflow-visible ${className}`}
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <path
          d={symbol.path}
          fill={symbol.color}
          fillRule={symbol.fillRule ?? "nonzero"}
          stroke={symbol.haloColor ?? "#ffffff"}
          strokeWidth={symbol.haloWidth ?? 1.5}
          paintOrder="stroke"
        />
      </svg>
    );
  }

  if (symbol.kind === "line") {
    return (
      <svg
        className={`block h-4 w-8 flex-none overflow-visible ${className}`}
        viewBox="0 0 40 18"
        aria-hidden="true"
      >
        {symbol.casingColor && (
          <path
            d="M2 9h36"
            fill="none"
            stroke={symbol.casingColor}
            strokeWidth={Math.min((symbol.casingWidth ?? 0) + 5, 9)}
          />
        )}
        <path
          d="M2 9h36"
          fill="none"
          stroke={symbol.color}
          strokeWidth="4"
          strokeDasharray={symbol.dasharray}
        />
      </svg>
    );
  }

  return (
    <svg
      className={`block h-5 w-8 flex-none overflow-visible ${className}`}
      viewBox="0 0 40 22"
      aria-hidden="true"
    >
      <defs>
        <pattern
          id={patternId}
          width="6"
          height="6"
          patternUnits="userSpaceOnUse"
          patternTransform={symbol.pattern === "diagonal" ? "rotate(35)" : undefined}
        >
          <rect
            width="6"
            height="6"
            fill={symbol.fillColor}
            fillOpacity={symbol.fillOpacity}
          />
          {symbol.pattern && (
            <path
              d={
                symbol.pattern === "crosshatch"
                  ? "M0 0h6M0 3h6M0 6h6M0 0v6M3 0v6M6 0v6"
                  : "M0 0v6"
              }
              stroke={symbol.outlineColor}
              strokeWidth="0.7"
              opacity="0.55"
            />
          )}
        </pattern>
      </defs>
      <rect
        x="1.5"
        y="1.5"
        width="37"
        height="19"
        rx="1"
        fill={symbol.pattern ? `url(#${patternId})` : symbol.fillColor}
        fillOpacity={symbol.pattern ? 1 : symbol.fillOpacity}
        stroke={symbol.outlineColor}
        strokeWidth={symbol.outlineWidth}
        strokeDasharray={symbol.outlineDasharray}
      />
    </svg>
  );
}
