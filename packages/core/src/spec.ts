export type ThemeId = "editorial-atlas" | "editorial-brief" | "dark-presentation";

export type LonLat = [lon: number, lat: number];
export type BBox = [minLon: number, minLat: number, maxLon: number, maxLat: number];

export interface RegionSpec {
  /** Auto-fit viewport to the union bounding box of these polity names or IDs. */
  fit?: string[];
  /** Explicit bounding box [minLon, minLat, maxLon, maxLat]. */
  bbox?: BBox;
  /** Viewport padding (e.g. "15%" or 0.15). Defaults to 0.15. */
  padding?: string | number;
}

export interface HighlightPolity {
  polity: string;
  color?: string;
  label?: string;
  emphasis?: "primary" | "secondary";
}

export type PinRole = "capital" | "city" | "battle" | "treaty" | "religious" | "landmark";

export interface MapPin {
  name: string;
  coords?: LonLat;
  role?: PinRole;
  label?: string;
}

export interface MapArrow {
  from: string | LonLat;
  to: string | LonLat;
  label?: string;
  style?: "solid" | "dashed";
  color?: string;
  curvature?: number;
}

export interface ApproximateZone {
  label?: string;
  /** Polygon ring in [lon, lat] coordinates for estimated or disputed territories. */
  polygon: LonLat[];
  style?: "dashed" | "hatched";
  color?: string;
}

export interface LayersSpec {
  terrain?: boolean;
  rivers?: boolean;
  highlight?: HighlightPolity[];
  pins?: MapPin[];
  arrows?: MapArrow[];
  zones?: ApproximateZone[];
}

export interface CartoEraSpec {
  title?: string;
  subtitle?: string;
  /** Single target year (negative for BCE, e.g. -221). */
  year?: number;
  /** Multiple target years for side-by-side historical evolution grids. */
  years?: number[];
  region: RegionSpec;
  theme?: ThemeId;
  size?: {
    width: number;
    height: number;
  };
  layers?: LayersSpec;
}

export interface ValidationIssue {
  path: string;
  message: string;
}

export function validateSpec(spec: unknown): { valid: boolean; issues: ValidationIssue[] } {
  const issues: ValidationIssue[] = [];
  if (!spec || typeof spec !== "object") {
    return { valid: false, issues: [{ path: "", message: "Spec must be an object." }] };
  }

  const s = spec as Partial<CartoEraSpec>;
  const hasYear = typeof s.year === "number" && Number.isFinite(s.year);
  const hasYears = Array.isArray(s.years) && s.years.length > 0 && s.years.every((y) => typeof y === "number");

  if (!hasYear && !hasYears) {
    issues.push({ path: "year", message: "Either `year` or non-empty `years` must be specified." });
  }
  if (hasYear && hasYears) {
    issues.push({ path: "years", message: "Specify either `year` or `years`, not both." });
  }

  if (!s.region || typeof s.region !== "object") {
    issues.push({ path: "region", message: "`region` is required (provide `fit` or `bbox`)." });
  } else if (!s.region.fit?.length && !s.region.bbox) {
    issues.push({ path: "region", message: "`region` must define either `fit` or `bbox`." });
  }

  return { valid: issues.length === 0, issues };
}
