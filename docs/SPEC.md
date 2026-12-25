# CartoEra Spec v0.1

CartoEra Spec 是一份人类和 LLM 都能轻松读写的声明式 YAML / JSON 配置，用于描述一张历史地图（或一组多年代对比图）。

## 顶层字段

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `title` | `string` | 否 | 地图主标题 |
| `subtitle` | `string` | 否 | 地图副标题 |
| `year` | `number` | 与 `years` 二选一 | 单个历史年份（公元前使用负数，如 `-221`） |
| `years` | `number[]` | 与 `year` 二选一 | 多时间点并排对比图（如 `[1830, 1878, 1913, 1919]`） |
| `region` | `RegionSpec` | 是 | 构图视野，支持 `fit` 自动包围盒或 `bbox` 手动经纬度窗口 |
| `theme` | `ThemeId` | 否 | 出版级主题，默认 `editorial-atlas`（可选 `editorial-brief`、`dark-presentation`） |
| `size` | `{ width: number; height: number }` | 否 | 输出画幅尺寸（像素），默认 `1200 x 800` |
| `layers` | `LayersSpec` | 否 | 地形、政权高亮、点位、箭头、自定义估算区 |

## `region`

```yaml
region:
  fit: ["Serbia", "Austria-Hungary", "Montenegro"]
  padding: "15%"
```

或使用显式经纬度范围 `[minLon, minLat, maxLon, maxLat]`：

```yaml
region:
  bbox: [15.0, 40.0, 26.0, 48.0]
```

## `layers`

- `terrain` (`boolean`)：是否叠加自然地形晕渲与主要河流（默认 `true`）。
- `highlight` (`HighlightPolity[]`)：主角/配角政权高亮，未提及的周边政权自动退居低饱和背景灰。
- `pins` (`MapPin[]`)：城市、战役、条约、宗教中心等点位，可传坐标或由地名库解析。
- `arrows` (`MapArrow[]`)：迁徙、行军、贸易路线，支持 `solid` / `dashed` 及沿线标注。
- `zones` (`ApproximateZone[]`)：估算势力范围或争议区（以虚线或斜线阴影呈现，与精确国界明确区分）。
