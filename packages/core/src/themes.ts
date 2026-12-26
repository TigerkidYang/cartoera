import type { ThemeId } from "./spec.js";

export interface CartoEraTheme {
  id: string;
  tokens: ReturnType<typeof tokens>;
  name: string;
  description: string;
  colors: {
    paper: string;
    heading: string;
    outline: string;
    ocean: string;
    land: string;
    backgroundPolity: string;
    border: string;
    river: string;
    accentPalette: string[];
    textPrimary: string;
    textSecondary: string;
    attribution: string;
  };
  typography: {
    titleFont: string;
    labelFont: string;
    monoFont: string;
  };
}

export const THEMES: Record<ThemeId, CartoEraTheme> = {
  "editorial-atlas": {
    id: "editorial-atlas",
    tokens: tokens(0),
    name: "Editorial Atlas (纸质地图册)",
    description:
      "Warm parchment land tones, muted maritime blues, and serif typography inspired by classic historical atlases.",
    colors: {
      paper: "#fcfaf4",
      heading: "#963f30",
      outline: "#695746",
      ocean: "#dce6ec",
      land: "#f3efe6",
      backgroundPolity: "#e7e1d3",
      border: "#9c9281",
      river: "#8fb1c4",
      accentPalette: [
        "#b83a2d",
        "#3c6e71",
        "#c68b3e",
        "#5b507a",
        "#577e9c",
        "#ac766c",
      ],
      textPrimary: "#231f1b",
      textSecondary: "#5e564c",
      attribution: "#787064",
    },
    typography: {
      titleFont: "Georgia, 'Noto Serif SC', serif",
      labelFont: "'Inter', 'Noto Sans SC', sans-serif",
      monoFont: "ui-monospace, SFMono-Regular, Menlo, monospace",
    },
  },
  "editorial-brief": {
    id: "editorial-brief",
    tokens: tokens(1),
    name: "Editorial Brief (专栏简报)",
    description:
      "Crisp neutral grey base with restrained high-contrast accents modeled after modern magazine infographics.",
    colors: {
      paper: "#ffffff",
      heading: "#204b69",
      outline: "#505962",
      ocean: "#e8eff3",
      land: "#f7f7f5",
      backgroundPolity: "#e4e4e0",
      border: "#a9a9a3",
      river: "#447da2",
      accentPalette: [
        "#c0392b",
        "#245c82",
        "#d08c2f",
        "#4d7c5f",
        "#8978ac",
        "#9d7356",
      ],
      textPrimary: "#18181b",
      textSecondary: "#52525b",
      attribution: "#71717a",
    },
    typography: {
      titleFont: "'Inter', 'Noto Sans SC', sans-serif",
      labelFont: "'Inter', 'Noto Sans SC', sans-serif",
      monoFont: "ui-monospace, SFMono-Regular, Menlo, monospace",
    },
  },
  "dark-presentation": {
    id: "dark-presentation",
    tokens: tokens(2),
    name: "Dark Presentation (暗色演示)",
    description:
      "Low-glare slate canvas with luminous muted accents for slides, talks, and video overlays.",
    colors: {
      paper: "#141e2a",
      heading: "#ff9984",
      outline: "#c0cedc",
      ocean: "#0f1722",
      land: "#1d2735",
      backgroundPolity: "#253142",
      border: "#46566d",
      river: "#457798",
      accentPalette: [
        "#e06c58",
        "#5ea8a7",
        "#e0b05c",
        "#9580c9",
        "#78abd4",
        "#b48395",
      ],
      textPrimary: "#f1f5f9",
      textSecondary: "#94a3b8",
      attribution: "#64748b",
    },
    typography: {
      titleFont: "'Inter', 'Noto Sans SC', sans-serif",
      labelFont: "'Inter', 'Noto Sans SC', sans-serif",
      monoFont: "ui-monospace, SFMono-Regular, Menlo, monospace",
    },
  },
};

export function getTheme(id: ThemeId = "editorial-atlas"): CartoEraTheme {
  return THEMES[id] ?? THEMES["editorial-atlas"];
}

function tokens(i: number) {
  const dark = i === 2;
  return {
    type: {
      title: [31, 30, 33][i],
      subtitle: 16,
      badge: 44,
      place: 16,
      route: 15,
      region: 16,
      polity: 20,
      legend: 15,
      note: 14,
      credit: 12,
    },
    halo: { width: dark ? 5 : 4, opacity: 0.9 },
    stroke: { border: 0.8, coast: 1.4, river: 1, grid: 0.85, pin: 2.5 },
    scale: {
      pin: dark ? 1.6 : 1.4,
      arrow: dark ? 1.25 : 1,
      pattern: 1,
      secondaryText: 0.8,
    },
    space: { gutter: 12, margin: 18, labelPad: 10 },
    relief: { gain: [1.6, 1, 0.87][i] },
    roleStart: {
      primary: 0,
      secondary: 2,
      ally: 1,
      rival: 3,
      vassal: 4,
      context: 5,
    },
    routes: dark
      ? [
          "#ffad97",
          "#ffcc87",
          "#abe4be",
          "#ffdc80",
          "#8adaff",
          "#ff9889",
          "#d6bdff",
          "#eaedf3",
        ]
      : [
          "#a43125",
          "#994c1f",
          "#236459",
          "#805412",
          "#195b85",
          "#b62933",
          "#653884",
          "#293440",
        ],
    zone: dark ? "#ffc48c" : "#794633",
    pin: dark ? "#fff4d7" : "#202a34",
  };
}
