import type {
  AtlasSyncBusLike,
  AtlasSyncEventMap,
  AtlasSyncEventType,
  CodeCityTheme,
  LiveTelemetryEvent,
  LodLevel,
  SkillTreeTheme,
  SyncSourcePane,
} from '../types/atlas';

type Handler<K extends AtlasSyncEventType> = (payload: AtlasSyncEventMap[K]) => void;

/**
 * Lightweight cross-view event bus coordinating selection, hover, zone filters,
 * camera focus, and LOD updates across views.
 */
export class AtlasSyncBus implements AtlasSyncBusLike {
  private listeners: Map<AtlasSyncEventType, Set<Handler<AtlasSyncEventType>>> = new Map();
  private lastSelectedNodeId: string | null = null;
  private lastIntentId: string | null = null;

  emit<K extends AtlasSyncEventType>(type: K, payload: AtlasSyncEventMap[K]): void {
    if (type === 'select-node') {
      this.lastSelectedNodeId = (payload as AtlasSyncEventMap['select-node']).nodeId;
    } else if (type === 'filter-intent') {
      this.lastIntentId = (payload as AtlasSyncEventMap['filter-intent']).intentId;
    }

    const set = this.listeners.get(type);
    if (!set || set.size === 0) return;

    for (const handler of Array.from(set)) {
      try {
        (handler as Handler<K>)(payload);
      } catch (err) {
        console.error(`[VaultAtlas SyncBus] handler error for ${type}:`, err);
      }
    }
  }

  on<K extends AtlasSyncEventType>(type: K, handler: Handler<K>): () => void {
    let set = this.listeners.get(type);
    if (!set) {
      set = new Set();
      this.listeners.set(type, set);
    }
    set.add(handler as Handler<AtlasSyncEventType>);
    return () => this.off(type, handler);
  }

  off<K extends AtlasSyncEventType>(type: K, handler: Handler<K>): void {
    const set = this.listeners.get(type);
    if (!set) return;
    set.delete(handler as Handler<AtlasSyncEventType>);
    if (set.size === 0) this.listeners.delete(type);
  }

  clear(): void {
    this.listeners.clear();
  }

  getSnapshot(): { selectedNodeId: string | null; activeIntentId: string | null } {
    return {
      selectedNodeId: this.lastSelectedNodeId,
      activeIntentId: this.lastIntentId,
    };
  }

  selectNode(nodeId: string | null, source: SyncSourcePane): void {
    this.emit('select-node', { nodeId, source });
  }

  hoverNode(nodeId: string | null, source: SyncSourcePane): void {
    this.emit('hover-node', { nodeId, source });
  }

  focusNode(nodeId: string, source: SyncSourcePane, zoom?: number): void {
    this.emit('focus-node', { nodeId, source, zoom });
  }

  filterIntent(intentId: string | null, source: SyncSourcePane): void {
    this.emit('filter-intent', { intentId, source });
  }

  filterZone(zoneId: string | null, source: SyncSourcePane): void {
    this.emit('filter-zone', { zoneId, source });
  }

  emitLivePulse(event: LiveTelemetryEvent, source: SyncSourcePane = 'telemetry'): void {
    this.emit('live-pulse', { event, source });
  }

  changeLod(lod: LodLevel, source: SyncSourcePane): void {
    this.emit('lod-change', { lod, source });
  }

  changeTheme(
    themes: { codeCityTheme?: CodeCityTheme; skillTreeTheme?: SkillTreeTheme },
    source: SyncSourcePane,
  ): void {
    this.emit('theme-change', { ...themes, source });
  }

  resetCamera(source: SyncSourcePane): void {
    this.emit('reset-camera', { source });
  }
}

export function createAtlasSyncBus(): AtlasSyncBus {
  return new AtlasSyncBus();
}
