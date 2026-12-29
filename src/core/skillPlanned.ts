import { useCallback, useMemo, useSyncExternalStore } from 'react';
import type { AtlasNode, VaultMapIR } from '../types/atlas';
import {
  buildDomainFrontiers,
  sanitizePlannedText,
  type FrontierNodeSpec,
  type FrontierTier,
} from './skillGrowth';

export const PLANNED_EVENT = 'vault-atlas:skill-planned';
export const QUEUE_EVENT = 'vault-atlas:skill-queue';
export const FOG_EVENT = 'vault-atlas:skill-revealed';

const PLANNED_KEY_PREFIX = 'vault-atlas:skill-planned:v1:';
const QUEUE_KEY_PREFIX = 'vault-atlas:skill-queue:v1:';
const REVEALED_KEY_PREFIX = 'vault-atlas:skill-revealed:v1:';
const SAFE_PLANNED_ID = /^(?:future|custom|branch|fusion|apex):[a-zA-Z0-9:_-]{1,80}$/;
const VALID_TIERS = new Set<FrontierTier>(['branch', 'fusion', 'apex']);

function slotKey(value: string): string {
  let a = 5381;
  let b = 1;
  for (let i = 0; i < value.length; i++) {
    a = Math.imul(a, 33) ^ value.charCodeAt(i);
    b = (Math.imul(b, 65599) + value.charCodeAt(i)) | 0;
  }
  return (a >>> 0).toString(36) + '-' + (b >>> 0).toString(36);
}

const memoryStorage = new Map<string, string>();
const memoryListeners = new Map<string, Set<() => void>>();

function getBrowserStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) return window.localStorage;
  } catch {
    /* ignore restricted storage */
  }
  return null;
}

function readRaw(key: string): string {
  if (memoryStorage.has(key)) return memoryStorage.get(key)!;
  try {
    return getBrowserStorage()?.getItem(key) || '';
  } catch {
    return '';
  }
}

function writeRaw(key: string, value: string, eventName: string): void {
  let wrote = false;
  try {
    const st = getBrowserStorage();
    if (st) {
      if (value) st.setItem(key, value);
      else st.removeItem(key);
      memoryStorage.delete(key);
      wrote = true;
    }
  } catch {
    /* fallback to memory */
  }
  if (!wrote) {
    if (value) memoryStorage.set(key, value);
    else memoryStorage.delete(key);
  }
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new CustomEvent(eventName));
  }
  memoryListeners.get(eventName)?.forEach((fn) => fn());
}

function subscribeStorageEvent(eventName: string, onChange: () => void): () => void {
  let set = memoryListeners.get(eventName);
  if (!set) {
    set = new Set();
    memoryListeners.set(eventName, set);
  }
  set.add(onChange);
  if (typeof window === 'undefined') return () => set?.delete(onChange);
  window.addEventListener(eventName, onChange);
  window.addEventListener('storage', onChange);
  return () => {
    set?.delete(onChange);
    window.removeEventListener(eventName, onChange);
    window.removeEventListener('storage', onChange);
  };
}

// =============================================================================
// 1. Custom Planned Nodes Hook
// =============================================================================

export interface CustomPlannedInput {
  id?: string;
  zoneId: string;
  zoneIds?: string[];
  groupName?: string;
  tier?: FrontierTier;
  label: string;
  title?: string;
  short?: string;
  gain?: string;
  unlockTags?: string[];
  nextStep?: string;
  prereqIds?: string[];
  defaultVeiled?: boolean;
  mysteryHint?: string;
  lifeRealm?: string;
}

function makeCustomId(): string {
  return 'custom:' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
}

function normalizeCustomNode(raw: Partial<FrontierNodeSpec>, fallbackId?: string): FrontierNodeSpec | null {
  if (!raw || typeof raw !== 'object') return null;
  const zoneId = typeof raw.zoneId === 'string' ? raw.zoneId.trim() : '';
  if (!zoneId) return null;
  const label = sanitizePlannedText(String(raw.label || raw.title || ''), 12);
  if (!label) return null;
  const tier: FrontierTier = raw.tier && VALID_TIERS.has(raw.tier) ? raw.tier : 'branch';
  const title = sanitizePlannedText(String(raw.title || label), 48) || label;
  const gain = sanitizePlannedText(String(raw.gain || raw.short || `推进「${label}」能力建设`), 96);
  const short = sanitizePlannedText(String(raw.short || gain), 16) || label;
  const nextStep = sanitizePlannedText(String(raw.nextStep || `明确「${label}」的首个可验证步骤`), 80);
  const unlockTags = Array.isArray(raw.unlockTags)
    ? raw.unlockTags.map((t) => sanitizePlannedText(String(t), 10)).filter(Boolean).slice(0, 4)
    : ['自定义规划'];
  const prereqIds = Array.isArray(raw.prereqIds)
    ? Array.from(new Set(raw.prereqIds.map((p) => String(p).trim()).filter(Boolean)))
    : [];
  const candidateId = typeof raw.id === 'string' ? raw.id.trim() : '';
  const id =
    candidateId.startsWith('custom:') && SAFE_PLANNED_ID.test(candidateId)
      ? candidateId
      : fallbackId || makeCustomId();

  return {
    id,
    zoneId,
    ...(raw.zoneIds ? { zoneIds: raw.zoneIds } : {}),
    ...(raw.groupName ? { groupName: sanitizePlannedText(raw.groupName, 20) } : {}),
    tier,
    label,
    title,
    short,
    gain,
    unlockTags: unlockTags.length ? unlockTags : ['自定义规划'],
    nextStep,
    prereqIds,
    source: 'custom',
    defaultVeiled: Boolean(raw.defaultVeiled),
    ...(raw.mysteryHint ? { mysteryHint: sanitizePlannedText(raw.mysteryHint, 60) } : {}),
    ...(raw.lifeRealm ? { lifeRealm: sanitizePlannedText(raw.lifeRealm, 12) } : {}),
  };
}

function parseCustomList(raw: string): FrontierNodeSpec[] {
  if (!raw) return [];
  try {
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    return arr.map((x) => normalizeCustomNode(x)).filter((x): x is FrontierNodeSpec => Boolean(x));
  } catch {
    return [];
  }
}

export function usePlannedNodes(ir: VaultMapIR) {
  const storageKey = PLANNED_KEY_PREFIX + slotKey(ir.vaultName || 'default');
  const raw = useSyncExternalStore(
    useCallback((cb) => subscribeStorageEvent(PLANNED_EVENT, cb), []),
    () => readRaw(storageKey),
    () => readRaw(storageKey),
  );
  const presets = useMemo(() => buildDomainFrontiers(ir), [ir]);
  const customNodes = useMemo(() => parseCustomList(raw), [raw]);
  const allFrontiers = useMemo(() => [...presets, ...customNodes], [presets, customNodes]);

  const addPlanned = useCallback(
    (draft: CustomPlannedInput): FrontierNodeSpec => {
      const existing = parseCustomList(readRaw(storageKey));
      const created = normalizeCustomNode({ ...draft, source: 'custom' }, makeCustomId());
      if (!created) throw new Error('Invalid planned node');
      writeRaw(storageKey, JSON.stringify([...existing, created]), PLANNED_EVENT);
      return created;
    },
    [storageKey],
  );

  const updatePlanned = useCallback(
    (id: string, patch: Partial<Omit<FrontierNodeSpec, 'id'>>): FrontierNodeSpec | null => {
      const existing = parseCustomList(readRaw(storageKey));
      const idx = existing.findIndex((i) => i.id === id);
      if (idx < 0) return null;
      const updated = normalizeCustomNode({ ...existing[idx], ...patch, id, source: 'custom' }, id);
      if (!updated) return null;
      const next = existing.slice();
      next[idx] = updated;
      writeRaw(storageKey, JSON.stringify(next), PLANNED_EVENT);
      return updated;
    },
    [storageKey],
  );

  const removePlanned = useCallback(
    (id: string) => {
      const existing = parseCustomList(readRaw(storageKey));
      const next = existing.filter((i) => i.id !== id);
      writeRaw(storageKey, next.length ? JSON.stringify(next) : '', PLANNED_EVENT);
    },
    [storageKey],
  );

  return { customNodes, allFrontiers, addPlanned, updatePlanned, removePlanned };
}

// =============================================================================
// 2. Study Queue Hook
// =============================================================================

export function useStudyQueue(ir: VaultMapIR) {
  const storageKey = QUEUE_KEY_PREFIX + slotKey(ir.vaultName || 'default');
  const raw = useSyncExternalStore(
    useCallback((cb) => subscribeStorageEvent(QUEUE_EVENT, cb), []),
    () => readRaw(storageKey),
    () => readRaw(storageKey),
  );

  const queueIds = useMemo<string[]>(() => {
    try {
      const parsed = JSON.parse(raw || '[]');
      if (!Array.isArray(parsed)) return [];
      const litIds = new Set(ir.nodes.filter((n) => n.skillLit).map((n) => n.id));
      return parsed.filter((id): id is string => typeof id === 'string' && !litIds.has(id));
    } catch {
      return [];
    }
  }, [raw, ir.nodes]);

  const isQueued = useCallback((id: string) => queueIds.includes(id), [queueIds]);
  const queueIndex = useCallback((id: string) => queueIds.indexOf(id), [queueIds]);

  const toggleQueue = useCallback(
    (id: string) => {
      const cur = queueIds.includes(id) ? queueIds.filter((x) => x !== id) : [...queueIds, id];
      writeRaw(storageKey, cur.length ? JSON.stringify(cur) : '', QUEUE_EVENT);
    },
    [queueIds, storageKey],
  );

  const clearQueue = useCallback(() => writeRaw(storageKey, '', QUEUE_EVENT), [storageKey]);

  return { queueIds, isQueued, queueIndex, toggleQueue, clearQueue };
}

// =============================================================================
// 3. In-Memory "Preview Lights" Mode (never mutates real source IR)
// =============================================================================

interface LitPreviewState {
  active: boolean;
  litIds: Set<string>;
}

const EMPTY_PREVIEW: LitPreviewState = { active: false, litIds: new Set<string>() };
const previewStore = new Map<string, LitPreviewState>();
const previewListeners = new Set<() => void>();

function getPreviewState(bucket: string): LitPreviewState {
  return previewStore.get(bucket) || EMPTY_PREVIEW;
}

function setPreviewState(bucket: string, next: LitPreviewState): void {
  if (!next.active && next.litIds.size === 0) previewStore.delete(bucket);
  else previewStore.set(bucket, next);
  previewListeners.forEach((fn) => fn());
}

function subscribePreview(cb: () => void): () => void {
  previewListeners.add(cb);
  return () => previewListeners.delete(cb);
}

export function computeDemoLitIds(ir: VaultMapIR): string[] {
  // Light up roughly half of unlit nodes across zones to preview starlight progress
  const unlit = ir.nodes.filter((n) => !n.skillLit);
  const picked = unlit.filter((_, idx) => idx % 2 === 0).map((n) => n.id);
  return picked.length ? picked : ir.nodes.slice(0, Math.ceil(ir.nodes.length / 2)).map((n) => n.id);
}

export function useLitPreview(ir: VaultMapIR) {
  const bucket = slotKey(ir.vaultName || 'default');
  const state = useSyncExternalStore(
    subscribePreview,
    () => getPreviewState(bucket),
    () => EMPTY_PREVIEW,
  );

  const togglePreviewMode = useCallback(
    (next?: boolean) => {
      const cur = getPreviewState(bucket);
      const active = typeof next === 'boolean' ? next : !cur.active;
      setPreviewState(bucket, { active, litIds: new Set(cur.litIds) });
    },
    [bucket],
  );

  const togglePreviewLit = useCallback(
    (id: string) => {
      const cur = getPreviewState(bucket);
      const litIds = new Set(cur.litIds);
      if (litIds.has(id)) litIds.delete(id);
      else litIds.add(id);
      setPreviewState(bucket, { active: cur.active, litIds });
    },
    [bucket],
  );

  const seedDemoLights = useCallback(() => {
    setPreviewState(bucket, { active: true, litIds: new Set(computeDemoLitIds(ir)) });
  }, [bucket, ir]);

  const clearPreview = useCallback(() => {
    setPreviewState(bucket, { active: false, litIds: new Set<string>() });
  }, [bucket]);

  const effectiveIr = useMemo<VaultMapIR>(() => {
    if (!state.active) return ir;
    return {
      ...ir,
      nodes: ir.nodes.map((n: AtlasNode) =>
        state.litIds.has(n.id) && !n.skillLit ? { ...n, skillLit: true } : n,
      ),
    };
  }, [ir, state.active, state.litIds]);

  return {
    previewActive: state.active,
    previewLitIds: state.litIds,
    togglePreviewMode,
    togglePreviewLit,
    seedDemoLights,
    clearPreview,
    effectiveIr,
  };
}

// =============================================================================
// 4. Progressive Fog-of-War Discovery Hook
// =============================================================================

export type FogMode = 'progressive' | 'reveal-all';

interface FogState {
  mode: FogMode;
  revealed: string[];
}

const DEFAULT_FOG: FogState = { mode: 'progressive', revealed: [] };

export function useFogDiscovery(ir: VaultMapIR, allFrontiers: FrontierNodeSpec[]) {
  const storageKey = REVEALED_KEY_PREFIX + slotKey(ir.vaultName || 'default');
  const raw = useSyncExternalStore(
    useCallback((cb) => subscribeStorageEvent(FOG_EVENT, cb), []),
    () => readRaw(storageKey),
    () => readRaw(storageKey),
  );

  const state = useMemo<FogState>(() => {
    if (!raw) return DEFAULT_FOG;
    try {
      const parsed = JSON.parse(raw) as Partial<FogState>;
      return {
        mode: parsed.mode === 'reveal-all' ? 'reveal-all' : 'progressive',
        revealed: Array.isArray(parsed.revealed) ? parsed.revealed.filter((x) => typeof x === 'string') : [],
      };
    } catch {
      return DEFAULT_FOG;
    }
  }, [raw]);

  const revealedIds = useMemo(() => new Set(state.revealed), [state.revealed]);
  const litNodeIds = useMemo(() => new Set(ir.nodes.filter((n) => n.skillLit).map((n) => n.id)), [ir.nodes]);

  const isVeiled = useCallback(
    (spec: FrontierNodeSpec): boolean => {
      if (state.mode === 'reveal-all') return false;
      const defaultVeil = typeof spec.defaultVeiled === 'boolean' ? spec.defaultVeiled : spec.tier !== 'branch';
      if (!defaultVeil) return false;
      return !revealedIds.has(spec.id);
    },
    [state.mode, revealedIds],
  );

  const isDiscoverable = useCallback(
    (spec: FrontierNodeSpec): boolean => {
      if (!isVeiled(spec)) return false;
      if (!spec.prereqIds.length) return true;
      return spec.prereqIds.some((pid) => litNodeIds.has(pid) || revealedIds.has(pid) || pid.startsWith('branch:'));
    },
    [isVeiled, litNodeIds, revealedIds],
  );

  const revealNode = useCallback(
    (id: string) => {
      if (revealedIds.has(id)) return;
      const next: FogState = { mode: state.mode, revealed: [...state.revealed, id] };
      writeRaw(storageKey, JSON.stringify(next), FOG_EVENT);
    },
    [revealedIds, state, storageKey],
  );

  const revealDownstreamFrom = useCallback(
    (sourceId: string): string[] => {
      const targets = allFrontiers.filter((f) => f.prereqIds.includes(sourceId) && isVeiled(f)).map((f) => f.id);
      if (!targets.length) return [];
      const next: FogState = { mode: state.mode, revealed: Array.from(new Set([...state.revealed, ...targets])) };
      writeRaw(storageKey, JSON.stringify(next), FOG_EVENT);
      return targets;
    },
    [allFrontiers, isVeiled, state, storageKey],
  );

  const setFogMode = useCallback(
    (mode: FogMode) => {
      const next: FogState = { mode, revealed: state.revealed };
      writeRaw(storageKey, JSON.stringify(next), FOG_EVENT);
    },
    [state.revealed, storageKey],
  );

  const resetFog = useCallback(() => {
    writeRaw(storageKey, '', FOG_EVENT);
  }, [storageKey]);

  return {
    mode: state.mode,
    revealedIds,
    isVeiled,
    isDiscoverable,
    revealNode,
    revealDownstreamFrom,
    setFogMode,
    resetFog,
  };
}
