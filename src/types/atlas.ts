/**
 * Vault Atlas · Universal Data Contract & Renderer Interfaces
 * -----------------------------------------------------------------------------
 * Clean, configuration-driven contract shared by core, shell, and renderers.
 */

export const VIEW_MODES = ['codecity', 'skilltree', 'topology', 'isoflow', 'flow', 'alerts'] as const;
export type ViewMode = (typeof VIEW_MODES)[number];

export function normalizeView(value: unknown): ViewMode {
  return VIEW_MODES.includes(value as ViewMode) ? (value as ViewMode) : 'codecity';
}

export type CodeCityTheme = 'codecity-night' | 'codecity-heat';
export type SkillTreeTheme = 'wukong' | 'diablo4' | 'gow' | 'poe';
export type AtlasTheme = CodeCityTheme | SkillTreeTheme;
export type LodLevel = 'far' | 'mid' | 'near';
export type LayoutBucketKey = 'codecity' | SkillTreeTheme;

export type NodeKind = 'hub' | 'project' | 'note';
export type NodeStatus = 'p0' | 'active' | 'evergreen' | 'dry_run' | 'paused';
export type TaskPriority = 'P0' | 'P1' | 'P2' | 'none';

export type RelatedFileRole =
  | 'overview'
  | 'status'
  | 'tasks'
  | 'troubleshooting'
  | 'changelog'
  | 'agents'
  | 'guide'
  | 'other';

export type NodeArchetype =
  | 'citadel'
  | 'forge'
  | 'tower'
  | 'hub'
  | 'library'
  | 'shrine'
  | 'relay'
  | 'workshop';

export interface AtlasRelatedFile {
  label: string;
  path: string;
  role: RelatedFileRole;
}

export interface AtlasTaskItem {
  inferred?: boolean;
  text: string;
  priority: TaskPriority;
  done: boolean;
  filePath: string;
  line?: number;
}

export interface AtlasWebLink {
  label: string;
  url: string;
  port?: number;
}

export interface AtlasZone {
  id: string;
  name: string;
  shortName: string;
  order: number;
  folderPath: string;
  color: string;
  accentColor: string;
  icon?: string;
  description?: string;
  nodeCount: number;
  p0Count: number;
  avgRiskScore: number;
  morphology: 'A' | 'B' | 'C';
}

export interface AtlasNode {
  id: string;
  zoneId: string;
  title: string;
  shortTitle: string;
  folderPath: string;
  entryFile: string;
  relatedFiles: AtlasRelatedFile[];
  nodeKind: NodeKind;
  status: NodeStatus;
  priority: TaskPriority;
  mastery?: string;
  skillKey?: string;
  skillLit?: boolean;
  skillName?: string;
  skillGroup?: string;
  briefIntro: string;
  quickUsage: string;
  nextAction: string;
  tasks: AtlasTaskItem[];
  openTaskCount: number;
  p0TaskCount: number;
  wordCount: number;
  fileSizeBytes: number;
  updatedAt: string;
  isNew: boolean;
  intents: string[];
  webLinks: AtlasWebLink[];
  obsidianLinks: string[];
  contentHash: string;
  aiEnriched: boolean;
  riskScore: number;
  tags?: string[];
  nodeArchetype?: NodeArchetype;
  parentHubId?: string;
}

export type AtlasEdgeKind = 'wikilink' | 'hierarchy' | 'ai' | 'manual' | 'flow' | 'live';

export interface AtlasEdge {
  id: string;
  source: string;
  target: string;
  kind: AtlasEdgeKind;
  label?: string;
  weight: number;
  bidirectional?: boolean;
}

export interface IntentDefinition {
  id: string;
  name: string;
  shortName: string;
  icon: string;
  color: string;
  description: string;
  keywords: string[];
}

export type OnlineStatus = 'up' | 'degraded' | 'down' | 'unknown';

export interface NodeTelemetry {
  onlineStatus: OnlineStatus;
  latencyMs?: number;
  lastEditedAt?: string;
  pulseIntensity: number;
  activeTrafficCount: number;
  riskReason?: string;
}

export interface LiveTelemetryEvent {
  id: string;
  timestamp: number;
  type: 'file-edited' | 'probe-result' | 'traffic-pulse' | 'edge-flow' | 'risk-alert';
  nodeId: string;
  targetNodeId?: string;
  edgeId?: string;
  onlineStatus?: OnlineStatus;
  latencyMs?: number;
  pulseIntensity?: number;
  message?: string;
}

export interface VaultMapIR {
  vaultName: string;
  generatedAt: string;
  schemaVersion?: string;
  pendingSkillFolders?: string[];
  morphologySummary?: { A: number; B: number; C: number };
  zones: AtlasZone[];
  nodes: AtlasNode[];
  edges: AtlasEdge[];
  intents: IntentDefinition[];
  telemetry: Record<string, NodeTelemetry>;
}

export interface Point2D {
  x: number;
  y: number;
}

export interface PointXZ {
  x: number;
  z: number;
}

export interface LayoutOverrides {
  version: number;
  updatedAt: string;
  layouts: {
    codecity: Record<string, PointXZ>;
    wukong: Record<string, Point2D>;
    diablo4: Record<string, Point2D>;
    gow: Record<string, Point2D>;
    poe: Record<string, Point2D>;
  };
}

export function createEmptyLayoutOverrides(): LayoutOverrides {
  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    layouts: {
      codecity: {},
      wukong: {},
      diablo4: {},
      gow: {},
      poe: {},
    },
  };
}

export interface CodeCityBuildingBox {
  nodeId: string;
  zoneId: string;
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  isNewPlot: boolean;
  isOverridden: boolean;
}

export interface CodeCityDistrictBox {
  zoneId: string;
  label: string;
  x: number;
  z: number;
  width: number;
  depth: number;
  color: string;
  accentColor: string;
  reservedPlot: {
    x: number;
    z: number;
    width: number;
    depth: number;
  };
}

export interface CodeCityLayoutResult {
  districts: CodeCityDistrictBox[];
  buildings: Record<string, CodeCityBuildingBox>;
  bounds: {
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
  };
}

export type SyncSourcePane = 'codecity' | 'skilltree' | 'shell' | 'telemetry';

export interface AtlasSyncEventMap {
  'select-node': { nodeId: string | null; source: SyncSourcePane };
  'hover-node': { nodeId: string | null; source: SyncSourcePane };
  'filter-intent': { intentId: string | null; source: SyncSourcePane };
  'filter-zone': { zoneId: string | null; source: SyncSourcePane };
  'focus-node': { nodeId: string; source: SyncSourcePane; zoom?: number };
  'live-pulse': { event: LiveTelemetryEvent; source: SyncSourcePane };
  'lod-change': { lod: LodLevel; source: SyncSourcePane };
  'theme-change': {
    codeCityTheme?: CodeCityTheme;
    skillTreeTheme?: SkillTreeTheme;
    source: SyncSourcePane;
  };
  'reset-camera': { source: SyncSourcePane };
}

export type AtlasSyncEventType = keyof AtlasSyncEventMap;

export interface AtlasSyncBusLike {
  emit<K extends AtlasSyncEventType>(type: K, payload: AtlasSyncEventMap[K]): void;
  on<K extends AtlasSyncEventType>(
    type: K,
    handler: (payload: AtlasSyncEventMap[K]) => void
  ): () => void;
  off<K extends AtlasSyncEventType>(
    type: K,
    handler: (payload: AtlasSyncEventMap[K]) => void
  ): void;
  clear(): void;
}

// =============================================================================
// 3D Floating-Island City & Layered Topology Snapshot Types
// =============================================================================

export type CityStatus = 'idle' | 'ok' | 'warn' | 'bad' | 'unknown' | 'paused' | 'stale';
export type CityCategory = 'port' | 'project' | 'device' | 'service' | 'sync' | 'monitor';
export type CityLane = 'road' | 'rail' | 'sea' | 'air';
export type CityRouteBasis = 'live' | 'config' | 'catalog';

export type BuildingShape =
  | 'tower'
  | 'spire'
  | 'atrium'
  | 'villa'
  | 'warehouse'
  | 'station'
  | 'radar'
  | 'stack'
  | 'round'
  | 'beacon'
  | 'lab'
  | 'terminal'
  | 'arch'
  | 'compute'
  | 'library'
  | 'foundry';

export interface CityIslandConfig {
  key: string;
  name: string;
  subtitle?: string;
  role: string;
  x: number;
  z: number;
  a: number;
  size: number;
  color: string;
  region?: string;
}

export interface CitySite {
  id: string;
  name: string;
  town: string;
  category: CityCategory;
  shape: BuildingShape;
  topic: string;
  status: CityStatus;
  summary: string;
  source: string;
  details: [string, string][];
  projectNodeId?: string;
  rate?: number;
  active?: number;
  priority?: number;
  next?: string;
}

export interface CityRoute {
  from: string;
  to: string;
  lane: CityLane;
  topic: string;
  name: string;
  status: CityStatus;
  basis?: CityRouteBasis;
  detail: string;
  rate?: number;
  count?: number;
}

export interface CitySnapshot {
  schemaVersion: 1;
  generatedAt: string;
  title: string;
  islands: CityIslandConfig[];
  sites: CitySite[];
  routes: CityRoute[];
  issues: CitySite[];
}

export type TopologyKind = 'site' | 'router' | 'device' | 'app' | 'part' | 'unit' | 'entry';
export type TopologyHealth = 'ok' | 'running' | 'warn' | 'bad' | 'paused' | 'configured' | 'unknown';

export interface TopologyEntity {
  id: string;
  kind: TopologyKind;
  name: string;
  info: string;
  detail?: string;
  carrier?: string;
  ports?: string;
  owner?: string;
  state: TopologyHealth;
  projectNodeId?: string;
}

export interface TopologyLink {
  from: string;
  to: string;
  kind: string;
  label: string;
  detail: string;
  state: TopologyHealth;
}

export interface TopologyGraph {
  version: 1;
  generatedAt: string;
  title: string;
  nodes: TopologyEntity[];
  links: TopologyLink[];
}

export interface AtlasBundle {
  schemaVersion: 1;
  generatedAt: string;
  vaultName: string;
  atlasTitle: string;
  ir: VaultMapIR;
  city: CitySnapshot;
  topology: TopologyGraph;
}

export interface RendererProps {
  ir: VaultMapIR;
  theme: AtlasTheme;
  lodLevel?: LodLevel;
  selectedNodeId: string | null;
  hoveredNodeId?: string | null;
  activeIntentId: string | null;
  activeZoneId?: string | null;
  searchQuery?: string;
  showAllEdges?: boolean;
  layoutOverrides: LayoutOverrides;
  syncBus?: AtlasSyncBusLike;
  onSelectNode: (nodeId: string | null) => void;
  onHoverNode?: (nodeId: string | null) => void;
  onOpenFile: (filePath: string, line?: number) => void;
  onOpenExternal?: (url: string) => void;
  onLodChange?: (lod: LodLevel) => void;
  onNodeDragEnd?: (bucket: LayoutBucketKey, nodeId: string, pos: Point2D | PointXZ) => void;
  className?: string;
}

export interface SkillTreeRendererProps extends Omit<RendererProps, 'theme'> {
  theme: SkillTreeTheme;
}

export interface VaultFileEntry {
  path: string;
  name: string;
  isFolder: boolean;
  sizeBytes?: number;
  mtimeMs?: number;
}

export interface VaultFsAdapter {
  vaultName: string;
  listEntries(): Promise<VaultFileEntry[]>;
  readText(relativePath: string): Promise<string>;
}
