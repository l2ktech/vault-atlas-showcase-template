import React from 'react';

const tones = ['#63ddfa', '#a0b7ff', '#61edcd', '#ab99ff', '#84c7ff', '#4bdada'];

function archetype(title: string) {
  if (/Cache|Storage|Queue|Database|Store|缓存|队列/i.test(title)) return 'disk';
  if (/Gateway|Router|Network|Mesh|Ingress|网关/i.test(title)) return 'router';
  if (/AI|Prompt|RAG|Agent|Eval|Model|智能/i.test(title)) return 'chip';
  if (/Obsidian|Knowledge|Template|Digest|Docs|知识|文档/i.test(title)) return 'docs';
  if (/Backend|Service|Observ|CI|Runner|服务|观测/i.test(title)) return 'rack';
  return 'terminal';
}

function Layer({ y, height, size, light }: { y: number; height: number; size: number; light?: boolean }) {
  const h = size / 2;
  return (
    <g transform={`translate(0,${y})`} stroke="#061524" strokeWidth={0.8} strokeLinejoin="round">
      <path d={`M${-size} 0 L0 ${h}v${height}L${-size} ${height}Z`} fill={light ? 'currentColor' : '#3a5772'} />
      <path d={`M${size} 0L0 ${h}v${height}L${size} ${height}Z`} fill={light ? 'currentColor' : '#1b304b'} />
      <path d={`M${size} 0L0 ${h}v${height}L${size} ${height}Z`} fill="#071829" opacity={0.32} />
      <path d={`M${-size} 0L0 ${-h}L${size} 0L0 ${h}Z`} fill={light ? '#e1fcff' : '#809fb8'} />
      <path d={`M${-size + 1} 0 L0 ${h - 0.5}L${size - 1} 0`} stroke="#dcf9ff" fill="none" />
    </g>
  );
}

function Glyph({ kind }: { kind: ReturnType<typeof archetype> }) {
  switch (kind) {
    case 'disk':
      return (
        <>
          {[0, 1, 2, 3].map((i) => (
            <g key={i} transform={`translate(0,${-13 - i * 13})`}>
              <path d="M-27 0v11a27 13 0 0 0 54 0V0" fill="#456687" stroke="#0b1825" />
              <ellipse rx="27" ry="13" fill={i === 3 ? '#9cc3d7' : '#315779'} stroke="#b5def4" />
              {i === 3 && <ellipse rx="14" ry="6.5" fill="currentColor" opacity=".82" />}
            </g>
          ))}
        </>
      );
    case 'router':
      return (
        <>
          {[-22, 22].map((x) => (
            <g key={x} transform={`translate(${x} -12)`}>
              <path d="M0 0v-32" stroke="#9fc5df" strokeWidth="4" strokeLinecap="round" />
              <path d="M0 -22v-10" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
            </g>
          ))}
          <Layer size={34} height={13} y={-15} />
          <path d="M-15 -47Q0 -62 15 -47M-9 -41Q0 -49 9 -41" stroke="currentColor" strokeWidth="3" fill="none" strokeLinecap="round" />
        </>
      );
    case 'chip':
      return (
        <>
          <Layer size={40} y={-7} height={6} light />
          <Layer size={30} y={-18} height={10} />
          <Layer size={19} y={-26} height={8} light />
          <Layer size={12} y={-52} height={10} light />
        </>
      );
    case 'docs':
      return (
        <>
          {[0, 1, 2, 3].map((i) => (
            <g key={i}>
              <Layer size={32} y={-10 - 11 * i} height={7} light={i === 2} />
              <path transform={`translate(0 ${-10 - 11 * i})`} d="M-24 0L0 12L24 0L0 -12Z" fill={i === 3 ? '#dcf5ff' : '#50759c'} />
            </g>
          ))}
        </>
      );
    case 'rack':
      return (
        <>
          {[0, 1, 2, 3].map((i) => (
            <g key={i} transform={`translate(0 ${-16 * i})`}>
              <Layer size={28} y={-15} height={14} />
              <circle cx="-20" cy="-4" r="1.8" fill="currentColor" />
            </g>
          ))}
        </>
      );
    default:
      return (
        <>
          <Layer y={-4} size={15} height={4} />
          <g transform="matrix(1 .5 0 .75 0 -16)">
            <rect x="-27" y="-63" width="58" height="60" rx="4" fill="#5a89ac" stroke="#cdeaff" />
            <rect x="-25" y="-55" width="49" height="47" rx="2" fill="#0e2336" stroke="currentColor" />
            <g stroke="currentColor" strokeWidth="3" fill="none" strokeLinecap="round">
              <path d="M-16 -45l9 7l-9 7M-2 -31h9M-15 -21h27" />
            </g>
          </g>
        </>
      );
  }
}

export function Device({
  title,
  number,
  focus,
  overview,
}: {
  title: string;
  number: number;
  focus: boolean;
  overview: boolean;
}) {
  const kind = archetype(title);
  const color = focus ? '#68fff2' : tones[(number - 1) % tones.length];
  return (
    <g color={color}>
      <ellipse cy="12" rx="83" ry="38" fill="#010714" opacity=".63" />
      <path d="M-91 0v9l91 46l91 -46V0Z" fill="#122c42" stroke="#274860" />
      <path d="M-91 0L0 -46L91 0L0 46Z" fill="#0f2236" stroke="currentColor" strokeWidth={focus ? 2.5 : 1.15} />
      <path d="M-90 0L0 -45L90 0L0 45Z" fill="currentColor" opacity={focus ? 0.29 : 0.11} />
      <path d="M-80 0L0 -40L80 0L0 40Z" fill="none" stroke="currentColor" strokeDasharray="3 3" opacity=".6" />
      {overview && (
        <g transform="translate(34 -4) scale(.65)">
          <Glyph kind={kind === 'rack' ? 'disk' : 'rack'} />
        </g>
      )}
      <g transform={overview ? 'translate(-15 -2)' : 'translate(0 -3) scale(1.06)'}>
        <Glyph kind={kind} />
      </g>
    </g>
  );
}
