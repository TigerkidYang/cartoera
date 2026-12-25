import type { ThemeId } from "./spec.js";

export interface CartoEraTheme {
  id: ThemeId;
  name: string;
  description: string;
  colors: {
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
    name: "Editorial Atlas (纸质地图册)",
    description: "Warm parchment land tones, muted maritime blues, and serif typography inspired by classic historical atlases.",
    colors: {
      ocean: "#dce6ec",
      land: "#f3efe6",
      backgroundPolity: "#e7e1d3",
      border: "#9c9281",
      river: "#8fb1c4",
      accentPalette: ["#b83a2d", "#3c6e71", "#c68b3e", "#5b507a"],
      textPrimary: "#231f1b",
      textSecondary: "#5e564c",
      attribution: "#787064"
    },
    typography: {
      titleFont: "Georgia, 'Noto Serif SC', serif",
      labelFont: "'Inter', 'Noto Sans SC', sans-serif",
      monoFont: "ui-monospace, SFMono-Regular, Menlo, monospace"
    }
  },
  "editorial-brief": {
    id: "editorial-brief",
    name: "Editorial Brief (专栏简报)",
    description: "Crisp neutral grey base with restrained high-contrast accents modeled after modern magazine infographics.",
    colors: {
      ocean: "#e8eff3",
      land: "#f7f7f5",
      backgroundPolity: "#e4e4e0",
      border: "#a9a9a3",
      river: "#9eb8c7",
      accentPalette: ["#c0392b", "#245c82", "#d08c2f", "#4d7c5f"],
      textPrimary: "#18181b",
      textSecondary: "#52525b",
      attribution: "#71717a"
    },
    typography: {
      titleFont: "'Inter', 'Noto Sans SC', sans-serif",
      labelFont: "'Inter', 'Noto Sans SC', sans-serif",
      monoFont: "ui-monospace, SFMono-Regular, Menlo, monospace"
    }
  },
  "dark-presentation": {
    id: "dark-presentation",
    name: "Dark Presentation (暗色演示)",
    description: "Low-glare slate canvas with luminous muted accents for slides, talks, and video overlays.",
    colors: {
      ocean: "#0f1722",
      land: "#1d2735",
      backgroundPolity: "#253142",
      border: "#46566d",
      river: "#2d4c66",
      accentPalette: ["#e06c58", "#5ea8a7", "#e0b05c", "#9580c9"],
      textPrimary: "#f1f5f9",
      textSecondary: "#94a3b8",
      attribution: "#64748b"
    },
    typography: {
      titleFont: "'Inter', 'Noto Sans SC', sans-serif",
      labelFont: "'Inter', 'Noto Sans SC', sans-serif",
      monoFont: "ui-monospace, SFMono-Regular, Menlo, monospace"
    }
  }
};

export function getTheme(id: ThemeId = "editorial-atlas"): CartoEraTheme {
  return THEMES[id] ?? THEMES["editorial-atlas"];
}
