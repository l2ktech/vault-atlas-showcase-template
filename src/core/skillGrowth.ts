import type { AtlasNode, VaultMapIR } from '../types/atlas';
import { sanitizeSensitiveText } from './markdownParser';
import { buildSkillTree, type SkillDomain } from './skillIndex';

export interface SkillGrowth {
  gain: string;
  short: string;
  unlockTags: string[];
  directions: string[];
  partners: { id: string; label: string; reason: string; kind: 'linked' | 'suggested' }[];
  goal: string;
  steps: { id: string; label: string; lit: boolean }[];
}

export type FrontierTier = 'branch' | 'fusion' | 'apex';

export interface FrontierNodeSpec {
  id: string;
  zoneId: string;
  zoneIds?: string[];
  groupName?: string;
  tier: FrontierTier;
  label: string;
  title: string;
  short: string;
  gain: string;
  unlockTags: string[];
  nextStep: string;
  prereqIds: string[];
  source: 'preset' | 'custom';
  iconHint?: string;
  defaultVeiled?: boolean;
  mysteryHint?: string;
  lifeRealm?: string;
}

export interface LifePathMissingItem {
  id: string;
  label: string;
  title: string;
  zoneId: string;
  kind: 'leaf' | FrontierTier;
  groupName?: string;
}

export interface LifePathSummary {
  apexId: string;
  label: string;
  title: string;
  lifeRealm: string;
  zoneId: string;
  zoneIds: string[];
  allIds: string[];
  leafIds: string[];
  branchIds: string[];
  fusionIds: string[];
  litLeafIds: string[];
  missingLeafIds: string[];
  missingItems: LifePathMissingItem[];
  litCount: number;
  totalLeafCount: number;
  totalCount: number;
  progressPct: number;
}

export interface GoalPlanSummary {
  id: string;
  goal: string;
  steps: { id: string; label: string; lit: boolean; zoneId: string }[];
  missingCount: number;
  ownerId: string;
}

export function sanitizePlannedText(raw: string, maxLen = 64): string {
  return sanitizeSensitiveText(raw)
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen)
    .trim();
}

function labelOf(node: AtlasNode): string {
  return node.skillName || node.shortTitle || node.title;
}

function deriveUnlockTags(node: AtlasNode): string[] {
  const fromTags = (node.tags || [])
    .map((t) => sanitizePlannedText(t, 12))
    .filter(Boolean)
    .slice(0, 3);
  if (fromTags.length >= 2) return fromTags;
  return [node.priority !== 'none' ? `${node.priority} 核心` : '实践模块', '可复现', '已建档'].slice(0, 3);
}

/** Build growth summary, combo route, and cross-domain partners directly from any VaultMapIR. */
export function buildGrowth(ir: VaultMapIR, nodeId: string): SkillGrowth {
  const byId = new Map(ir.nodes.map((n) => [n.id, n]));
  const node = byId.get(nodeId);
  if (!node) {
    return {
      gain: '持续积累可复用的工程模块化能力。',
      short: '工程实践',
      unlockTags: ['工程实践'],
      directions: ['补齐项目文档与验证用例。'],
      partners: [],
      goal: '',
      steps: [],
    };
  }

  const partners: SkillGrowth['partners'] = [];
  const seen = new Set<string>([node.id]);

  for (const edge of ir.edges) {
    if (edge.source !== node.id && edge.target !== node.id) continue;
    const peerId = edge.source === node.id ? edge.target : edge.source;
    if (seen.has(peerId)) continue;
    const peer = byId.get(peerId);
    if (!peer) continue;
    seen.add(peerId);
    partners.push({
      id: peer.id,
      label: labelOf(peer),
      reason: edge.label || (edge.kind === 'flow' ? '数据流联动' : '文档双向引用'),
      kind: 'linked',
    });
    if (partners.length >= 6) break;
  }

  // Construct an ordered combo path: upstream -> current -> downstream
  const upstream = ir.edges
    .filter((e) => e.target === node.id && (e.kind === 'flow' || e.kind === 'manual'))
    .map((e) => byId.get(e.source))
    .filter((n): n is AtlasNode => Boolean(n))
    .slice(0, 2);
  const downstream = ir.edges
    .filter((e) => e.source === node.id && (e.kind === 'flow' || e.kind === 'manual'))
    .map((e) => byId.get(e.target))
    .filter((n): n is AtlasNode => Boolean(n))
    .slice(0, 2);

  const stepNodes: AtlasNode[] = [];
  const stepSeen = new Set<string>();
  for (const item of [...upstream, node, ...downstream]) {
    if (!stepSeen.has(item.id)) {
      stepSeen.add(item.id);
      stepNodes.push(item);
    }
  }
  if (stepNodes.length < 2 && partners.length > 0) {
    const firstPeer = byId.get(partners[0].id);
    if (firstPeer) stepNodes.push(firstPeer);
  }

  const zone = ir.zones.find((z) => z.id === node.zoneId);
  const goal =
    stepNodes.length >= 2
      ? `打通「${labelOf(stepNodes[0])} → ${labelOf(stepNodes[stepNodes.length - 1])}」闭环`
      : `深化 ${zone?.name || '本域'} 核心实践`;

  return {
    gain: node.briefIntro || node.title,
    short: sanitizePlannedText(node.briefIntro, 14) || labelOf(node),
    unlockTags: deriveUnlockTags(node),
    directions: [
      node.nextAction || '完善核心验收脚本并保持文档同步更新。',
      node.quickUsage || '整理清晰的一键启动入口，便于团队复现。',
    ].filter(Boolean),
    partners,
    goal,
    steps: stepNodes.map((n) => ({
      id: n.id,
      label: labelOf(n),
      lit: Boolean(n.skillLit),
    })),
  };
}

/** Generate domain branch frontiers, fusion milestones, and apex goals dynamically from VaultMapIR. */
export function buildDomainFrontiers(ir: VaultMapIR): FrontierNodeSpec[] {
  const tree: SkillDomain[] = buildSkillTree(ir);
  const frontiers: FrontierNodeSpec[] = [];
  const branchIdsByDomain = new Map<string, string[]>();

  // 1) Branch-level evolution frontiers (1 per domain)
  tree.forEach((domain) => {
    const primaryGroup = domain.groups[0];
    if (!primaryGroup) return;
    const prereqs = primaryGroup.leaves.map((l) => l.id).slice(0, 3);
    const id = `branch:${domain.id.replace(/^zone:/, '')}`;
    frontiers.push({
      id,
      zoneId: domain.id,
      groupName: primaryGroup.name,
      tier: 'branch',
      label: `${domain.short}演进`,
      title: `${domain.short} · 自动化与高阶沉淀`,
      short: `深化${domain.short}闭环`,
      gain: `将「${primaryGroup.leaves.map((l) => l.label).join('、')}」串联为标准化可复用蓝图。`,
      unlockTags: ['标准蓝图', '自动回归', '零人工兜底'],
      nextStep: `为 ${domain.short} 补齐端到端冒烟用例与变更基准。`,
      prereqIds: prereqs,
      source: 'preset',
      defaultVeiled: false,
    });
    branchIdsByDomain.set(domain.id, [id]);
  });

  // 2) Cross-branch fusion milestones (default veiled, discoverable on click)
  const fusionIds: string[] = [];
  tree.forEach((domain, idx) => {
    const allLeaves = domain.groups.flatMap((g) => g.leaves.map((l) => l.id));
    const branchIds = branchIdsByDomain.get(domain.id) || [];
    const peerDomain = tree[(idx + 1) % tree.length];
    const fusionId = `fusion:${domain.id.replace(/^zone:/, '')}`;
    fusionIds.push(fusionId);
    frontiers.push({
      id: fusionId,
      zoneId: domain.id,
      zoneIds: peerDomain && peerDomain.id !== domain.id ? [domain.id, peerDomain.id] : [domain.id],
      tier: 'fusion',
      label: `${domain.short}融合`,
      title: `${domain.short} × 跨域协同里程碑`,
      short: '跨模块端到端联动',
      gain: `打通 ${domain.short} 与下游服务/知识闭环，形成自验证工程飞轮。`,
      unlockTags: ['跨域协同', '指标闭环', '高可靠'],
      nextStep: '在真实任务中完成一次跨两个大区的完整联动演练。',
      prereqIds: [...branchIds, ...allLeaves.slice(0, 2)],
      source: 'preset',
      defaultVeiled: true,
      mysteryHint: `点击揭开 ${domain.short} 的高阶融合里程碑`,
    });
  });

  // 3) Outer-ring Apex Star Temples (2 generic engineering north-star goals)
  if (tree.length >= 2) {
    const firstHalf = tree.slice(0, Math.ceil(tree.length / 2));
    const secondHalf = tree.slice(Math.ceil(tree.length / 2));

    frontiers.push({
      id: 'apex:intelligent-systems',
      zoneId: firstHalf[0].id,
      zoneIds: firstHalf.map((d) => d.id),
      tier: 'apex',
      label: '智能工程底座',
      title: '可观测、可复现的智能工程体系',
      short: 'AI × 图形 × 平台闭环',
      gain: '将 AI 编排、三维可视化与稳定服务底座融为一体，实现高质量快速交付。',
      unlockTags: ['系统架构', '智能杠杆', '工程美学'],
      nextStep: '逐个点亮上游融合里程碑并完成全链路基准验证。',
      prereqIds: fusionIds.slice(0, Math.max(1, Math.ceil(fusionIds.length / 2))),
      source: 'preset',
      defaultVeiled: true,
      lifeRealm: '系统架构愿景',
      mysteryHint: '点亮前置融合节点后推演此星殿',
    });

    frontiers.push({
      id: 'apex:knowledge-flywheel',
      zoneId: (secondHalf[0] || tree[0]).id,
      zoneIds: (secondHalf.length ? secondHalf : tree).map((d) => d.id),
      tier: 'apex',
      label: '知识自驱飞轮',
      title: '零泄密、自动化复利的个人知识操作系统',
      short: '文档 × 工具 × 自动沉淀',
      gain: '让每一份工程笔记、架构图与自动化脚本持续复利，随时冷启动复现。',
      unlockTags: ['知识复利', '自动门禁', '开源模板'],
      nextStep: '打通文档规范、静态发布与零泄密质量门禁。',
      prereqIds: fusionIds.slice(Math.ceil(fusionIds.length / 2)),
      source: 'preset',
      defaultVeiled: true,
      lifeRealm: '知识资产愿景',
      mysteryHint: '点亮知识与效能分支以解锁飞轮星殿',
    });
  }

  return frontiers;
}

/** Collect curated multi-step goal routes for the top dropdown selector. */
export function listGoalPlans(ir: VaultMapIR): GoalPlanSummary[] {
  const byId = new Map(ir.nodes.map((n) => [n.id, n]));
  const plans: GoalPlanSummary[] = [];
  const seenGoals = new Set<string>();

  for (const node of ir.nodes) {
    const g = buildGrowth(ir, node.id);
    if (g.steps.length < 3) continue;
    if (seenGoals.has(g.goal)) continue;
    seenGoals.add(g.goal);
    const steps = g.steps.map((s) => ({
      ...s,
      zoneId: byId.get(s.id)?.zoneId || node.zoneId,
    }));
    plans.push({
      id: `plan:${node.id}`,
      goal: g.goal,
      steps,
      missingCount: steps.filter((s) => !s.lit).length,
      ownerId: node.id,
    });
    if (plans.length >= 8) break;
  }
  return plans;
}

/** Trace each apex temple recursively back to all upstream leaves and missing items. */
export function buildLifePaths(ir: VaultMapIR, allFrontiers: FrontierNodeSpec[]): LifePathSummary[] {
  const nodeById = new Map(ir.nodes.map((n) => [n.id, n]));
  const frontierById = new Map(allFrontiers.map((f) => [f.id, f]));
  const apexNodes = allFrontiers.filter((f) => f.tier === 'apex');

  return apexNodes.map((apex) => {
    const visited = new Set<string>();
    const allIds: string[] = [];
    const leafIds: string[] = [];
    const branchIds: string[] = [];
    const fusionIds: string[] = [];

    const visit = (id: string) => {
      if (visited.has(id)) return;
      visited.add(id);
      const f = frontierById.get(id);
      if (f) {
        for (const pid of f.prereqIds) visit(pid);
        allIds.push(id);
        if (f.tier === 'branch') branchIds.push(id);
        else if (f.tier === 'fusion') fusionIds.push(id);
        return;
      }
      if (nodeById.has(id)) {
        allIds.push(id);
        leafIds.push(id);
      }
    };

    visit(apex.id);

    const litLeafIds = leafIds.filter((id) => Boolean(nodeById.get(id)?.skillLit));
    const missingLeafIds = leafIds.filter((id) => !nodeById.get(id)?.skillLit);
    const missingItems: LifePathMissingItem[] = missingLeafIds.map((id) => {
      const n = nodeById.get(id)!;
      return {
        id,
        label: labelOf(n),
        title: n.title,
        zoneId: n.zoneId,
        kind: 'leaf',
        groupName: n.skillGroup,
      };
    });

    const totalLeafCount = leafIds.length;
    const progressPct = totalLeafCount ? Math.round((litLeafIds.length / totalLeafCount) * 100) : 0;

    return {
      apexId: apex.id,
      label: apex.label,
      title: apex.title,
      lifeRealm: apex.lifeRealm || '终极愿景',
      zoneId: apex.zoneId,
      zoneIds: apex.zoneIds || [apex.zoneId],
      allIds,
      leafIds,
      branchIds,
      fusionIds,
      litLeafIds,
      missingLeafIds,
      missingItems,
      litCount: litLeafIds.length,
      totalLeafCount,
      totalCount: allIds.length,
      progressPct,
    };
  });
}
