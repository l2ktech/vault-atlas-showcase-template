import type {
  CodeCityBuildingBox,
  CodeCityDistrictBox,
  CodeCityLayoutResult,
  LayoutOverrides,
  VaultMapIR,
} from '../types/atlas';

/**
 * Deterministic grid-district layout engine for generic VaultMapIR snapshots.
 * Used as a fallback and geometry helper when rendering district footprints.
 */
export function computeCodeCityLayout(
  ir: VaultMapIR,
  overrides?: LayoutOverrides,
): CodeCityLayoutResult {
  const districts: CodeCityDistrictBox[] = [];
  const buildings: Record<string, CodeCityBuildingBox> = {};

  const zoneCount = Math.max(1, ir.zones.length);
  const cols = Math.ceil(Math.sqrt(zoneCount));
  const pitchX = 36;
  const pitchZ = 30;

  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;

  ir.zones.forEach((zone, zIdx) => {
    const row = Math.floor(zIdx / cols);
    const col = zIdx % cols;
    const cx = (col - (cols - 1) / 2) * pitchX;
    const cz = (row - (Math.ceil(zoneCount / cols) - 1) / 2) * pitchZ;

    const zoneNodes = ir.nodes.filter((n) => n.zoneId === zone.id);
    const bCols = Math.max(2, Math.ceil(Math.sqrt(zoneNodes.length + 1)));
    const bRows = Math.max(1, Math.ceil((zoneNodes.length + 1) / bCols));
    const width = bCols * 6.4 + 4;
    const depth = bRows * 6.4 + 4;

    districts.push({
      zoneId: zone.id,
      label: zone.name,
      x: cx,
      z: cz,
      width,
      depth,
      color: zone.color,
      accentColor: zone.accentColor,
      reservedPlot: {
        x: cx + width / 2 - 4,
        z: cz + depth / 2 - 4,
        width: 4.5,
        depth: 4.5,
      },
    });

    minX = Math.min(minX, cx - width / 2);
    maxX = Math.max(maxX, cx + width / 2);
    minZ = Math.min(minZ, cz - depth / 2);
    maxZ = Math.max(maxZ, cz + depth / 2);

    zoneNodes.forEach((node, idx) => {
      const r = Math.floor(idx / bCols);
      const c = idx % bCols;
      const custom = overrides?.layouts.codecity[node.id];
      const bx = custom?.x ?? cx + (c - (bCols - 1) / 2) * 6.2;
      const bz = custom?.z ?? cz + (r - (bRows - 1) / 2) * 6.2;
      const height = Math.max(2.4, Math.min(18, 3.2 + node.openTaskCount * 1.4 + Math.log2(1 + node.wordCount) * 0.55));
      buildings[node.id] = {
        nodeId: node.id,
        zoneId: zone.id,
        x: bx,
        z: bz,
        width: 4.2,
        depth: 4.2,
        height,
        isNewPlot: node.isNew,
        isOverridden: Boolean(custom),
      };
    });
  });

  if (!Number.isFinite(minX)) {
    minX = -20;
    maxX = 20;
    minZ = -20;
    maxZ = 20;
  }

  return {
    districts,
    buildings,
    bounds: { minX, maxX, minZ, maxZ },
  };
}
