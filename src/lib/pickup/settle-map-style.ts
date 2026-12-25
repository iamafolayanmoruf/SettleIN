export const SETTLE_MAP_STYLE_URL = "https://basemaps.cartocdn.com/gl/voyager-gl-style/style.json";

type StyleLayer = {
  id: string;
  type: string;
  paint?: Record<string, unknown>;
  layout?: Record<string, unknown>;
};

export type SettleMapStyle = {
  layers: StyleLayer[];
  [key: string]: unknown;
};

export function customizeSettleMapStyle(style: SettleMapStyle): SettleMapStyle {
  return {
    ...style,
    layers: style.layers.map((layer) => {
      const next: StyleLayer = {
        ...layer,
        paint: { ...(layer.paint ?? {}) },
        layout: { ...(layer.layout ?? {}) },
      };
      if (next.id.startsWith("poi_")) next.layout = { ...next.layout, visibility: "none" };
      if (next.id === "background") next.paint = { ...next.paint, "background-color": "#eef3f8" };
      if (next.id === "water") next.paint = { ...next.paint, "fill-color": "#9ec9ea" };
      if (next.id === "water_shadow") next.paint = { ...next.paint, "fill-color": "#b7d8f0" };
      if (next.id === "waterway") next.paint = { ...next.paint, "line-color": "#8fbfdf" };
      if (["landcover", "landuse", "park_national_park", "park_nature_reserve"].includes(next.id)) {
        next.paint = { ...next.paint, "fill-color": "#cfe8d4" };
      }
      if (next.id === "landuse_residential") next.paint = { ...next.paint, "fill-color": "#e7eef6" };
      if (next.id === "building") next.paint = { ...next.paint, "fill-color": "#d9e4ef" };
      if (next.id === "building-top") next.paint = { ...next.paint, "fill-color": "#e8eef5" };
      if (isHighwayFill(next.id)) next.paint = { ...next.paint, "line-color": "#f4c56a" };
      if (isHighwayCase(next.id)) next.paint = { ...next.paint, "line-color": "#e0a93a" };
      if (isPrimaryFill(next.id)) next.paint = { ...next.paint, "line-color": "#fff4cc" };
      if (next.type === "symbol" && next.paint?.["text-color"]) {
        next.paint = { ...next.paint, "text-color": "#2c4660", "text-halo-color": "#f7fbff" };
      }
      return next;
    }),
  };
}

function isHighwayFill(id: string) {
  return /(mot|trunk)_fill/.test(id);
}

function isHighwayCase(id: string) {
  return /(mot|trunk)_case/.test(id);
}

function isPrimaryFill(id: string) {
  return /(pri|sec)_fill/.test(id);
}
