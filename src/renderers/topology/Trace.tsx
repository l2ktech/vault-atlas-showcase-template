import React from 'react';
import { ArrowRight, Compass } from 'lucide-react';
import { healthLabels, kindLabels, type IndexedTopology, type TopologyEntity } from './types';

export function TraceView({
  index,
  centerId,
  onSelect,
}: {
  index: IndexedTopology;
  centerId: string;
  onSelect: (id: string) => void;
}) {
  const center = index.byId.get(centerId);
  if (!center) {
    return <div className="nt-blank">请选择一个节点查看上下游依赖关系。</div>;
  }

  const upstream = (index.incoming.get(center.id) || [])
    .filter((l) => l.kind !== '接入' && l.kind !== '部署')
    .slice(0, 8);
  const downstream = (index.outgoing.get(center.id) || [])
    .filter((l) => l.kind !== '接入' && l.kind !== '部署')
    .slice(0, 8);

  const fallbackUp = upstream.length ? upstream : (index.incoming.get(center.id) || []).slice(0, 8);
  const fallbackDown = downstream.length ? downstream : (index.outgoing.get(center.id) || []).slice(0, 8);

  const renderPeer = (peer: TopologyEntity | undefined, label: string, key: string) => {
    if (!peer) return null;
    return (
      <button key={key} type="button" className="nt-trace-card" onClick={() => onSelect(peer.id)}>
        <b>{peer.name}</b>
        <small>
          {kindLabels[peer.kind]} · {label}
        </small>
      </button>
    );
  };

  return (
    <div className="nt-trace-stage">
      <div className="nt-trace-col">
        <h4>上游输入 / 来源（{fallbackUp.length}）</h4>
        {fallbackUp.length ? (
          fallbackUp.map((l, i) => renderPeer(index.byId.get(l.from), l.label, `up-${i}-${l.from}`))
        ) : (
          <div className="nt-blank">暂无上游依赖记录</div>
        )}
      </div>

      <div className="nt-trace-center">
        <div className="nt-trace-hub">
          <Compass size={26} />
          <h3>{center.name}</h3>
          <small>{kindLabels[center.kind]} · {healthLabels[center.state]}</small>
          <p>{center.info}</p>
        </div>
      </div>

      <div className="nt-trace-col">
        <h4>下游输出 / 去向（{fallbackDown.length}）</h4>
        {fallbackDown.length ? (
          fallbackDown.map((l, i) => (
            <div key={`down-${i}-${l.to}`} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <ArrowRight size={13} style={{ color: '#69dfc5', flex: 'none' }} />
              {renderPeer(index.byId.get(l.to), l.label, `dn-btn-${i}`)}
            </div>
          ))
        ) : (
          <div className="nt-blank">暂无下游依赖记录</div>
        )}
      </div>
    </div>
  );
}
