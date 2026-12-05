import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ANIMATIONS } from '../animation/library';
import { arrowsFor, interpolate, phase, shapesFor, type AnimationDef, type Shape } from '../animation/figure';
import { usePrefersReducedMotion } from '../state/hooks';

interface Props {
  animation: string;
  /** Couleur de la zone ciblée (rose travail, turquoise pause, bleu côté). */
  accent?: string;
  videoUrl?: string;
  /** Vignette fixe (liste) : pas d'animation. */
  still?: boolean;
  className?: string;
  /** Inverse la silhouette (côté gauche). */
  mirror?: boolean;
  paused?: boolean;
}

/** Cadre ajusté aux deux positions, pour que la silhouette occupe l'espace. */
function viewBoxFor(def: AnimationDef): string {
  const xs: number[] = [];
  const ys: number[] = [];
  for (const pose of [def.from, def.to]) {
    for (const s of shapesFor(def, pose)) {
      if (s.role === 'ground') continue;
      if (s.kind === 'line') xs.push(s.x1, s.x2), ys.push(s.y1, s.y2);
      else if (s.kind === 'circle') xs.push(s.cx - s.r, s.cx + s.r), ys.push(s.cy - s.r, s.cy + s.r);
      else if (s.kind === 'rect') xs.push(s.x, s.x + s.w), ys.push(s.y, s.y + s.h);
      else if (s.kind === 'ellipse') xs.push(s.cx - s.rx, s.cx + s.rx), ys.push(s.cy - s.ry, s.cy + s.ry);
    }
  }
  const pad = 12;
  let minX = Math.min(...xs) - pad;
  let maxX = Math.max(...xs) + pad;
  let minY = Math.min(...ys) - pad;
  const maxY = 110;
  // Rapport largeur / hauteur proche de 16:10.
  const ratio = 1.6;
  let w = maxX - minX;
  let h = maxY - minY;
  if (w / h < ratio) {
    const nw = h * ratio;
    minX -= (nw - w) / 2;
    maxX += (nw - w) / 2;
    w = nw;
  } else {
    const nh = w / ratio;
    minY = maxY - nh;
    h = nh;
  }
  return `${minX.toFixed(1)} ${minY.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)}`;
}

function mirrorAxis(viewBox: string): number {
  const [x, , w] = viewBox.split(' ').map(Number);
  return 2 * x + w;
}

function color(role: Shape['role'], accent: string): string {
  switch (role) {
    case 'body': return 'var(--figure)';
    case 'far': return 'var(--figure-far)';
    case 'glow': return accent;
    case 'accent': return accent;
    case 'arrow': return 'var(--rest)';
    case 'band': return 'var(--side)';
    case 'ball': return 'var(--side)';
    case 'prop': return 'var(--prop)';
    case 'ground': return 'var(--ground)';
  }
}

function renderShape(s: Shape, i: number, accent: string, markerId: string, glowId: string) {
  const c = color(s.role, accent);
  const glow = s.role === 'glow' ? { filter: `url(#${glowId})`, opacity: 0.55 } : {};
  switch (s.kind) {
    case 'line':
      return <line key={i} x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2} stroke={c} strokeWidth={s.w} strokeLinecap="round" strokeDasharray={s.dash} {...glow} />;
    case 'path':
      return (
        <path key={i} d={s.d} fill="none" stroke={c} strokeWidth={s.w} strokeLinecap="round" strokeLinejoin="round"
          strokeDasharray={s.dash} markerEnd={s.marker ? `url(#${markerId})` : undefined}
          className={s.role === 'arrow' ? 'arrow-pulse' : undefined} {...glow} />
      );
    case 'circle':
      return <circle key={i} cx={s.cx} cy={s.cy} r={s.r} fill={s.fill ? c : 'none'} stroke={s.fill ? 'none' : c} strokeWidth={s.w} {...glow} />;
    case 'rect':
      return <rect key={i} x={s.x} y={s.y} width={s.w} height={s.h} rx={s.rx} fill={c} opacity={0.8} />;
    case 'ellipse':
      return <ellipse key={i} cx={s.cx} cy={s.cy} rx={s.rx} ry={s.ry} fill="none" stroke={c} strokeWidth={2.4} />;
  }
}

export function ExerciseAnimation({ animation, accent = '#FF2D55', videoUrl, still, className, mirror, paused }: Props) {
  const def = ANIMATIONS[animation] ?? ANIMATIONS.march;
  const reduced = usePrefersReducedMotion();
  const [t, setT] = useState(still || reduced ? 1 : 0);
  const raf = useRef(0);
  const uid = useId().replace(/:/g, '');
  const viewBox = useMemo(() => viewBoxFor(def), [def]);
  const arrows = useMemo(() => arrowsFor(def), [def]);
  const [videoFailed, setVideoFailed] = useState(false);

  useEffect(() => {
    if (still || reduced || paused) {
      if (still || reduced) setT(1);
      return;
    }
    const start = performance.now();
    const loop = (now: number) => {
      setT(phase(now - start, def.period ?? 4000, def.continuous));
      raf.current = requestAnimationFrame(loop);
    };
    raf.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf.current);
  }, [def, still, reduced, paused]);

  if (videoUrl && !videoFailed && !still) {
    return (
      <video
        className={className}
        src={videoUrl}
        autoPlay
        loop
        muted
        playsInline
        onError={() => setVideoFailed(true)}
        style={{ objectFit: 'cover', borderRadius: 16 }}
      />
    );
  }

  const pose = interpolate(def.from, def.to, t);
  const shapes = shapesFor(def, pose);
  const markerId = `m${uid}`;
  const glowId = `g${uid}`;

  return (
    <svg viewBox={viewBox} className={className} role="img" aria-label="Démonstration du mouvement">
      <defs>
        <marker id={markerId} viewBox="0 0 10 10" refX="6" refY="5" markerWidth="4" markerHeight="4" orient="auto">
          <path d="M0 0 L10 5 L0 10 z" fill="var(--rest)" />
        </marker>
        <filter id={glowId} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="4" />
        </filter>
      </defs>
      <g transform={mirror ? `translate(${mirrorAxis(viewBox)} 0) scale(-1 1)` : undefined}>
        {shapes.map((s, i) => renderShape(s, i, accent, markerId, glowId))}
        {!still && arrows.map((s, i) => renderShape(s, 1000 + i, accent, markerId, glowId))}
        {still && arrows.map((s, i) => renderShape(s.kind === 'path' ? { ...s, dash: undefined } : s, 1000 + i, accent, markerId, glowId))}
      </g>
    </svg>
  );
}
