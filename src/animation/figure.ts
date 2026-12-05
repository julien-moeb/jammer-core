/**
 * Silhouette filaire animée (SVG).
 *
 * La pose est décrite par des ANGLES (cinématique directe) plutôt que par des points :
 * l'interpolation entre deux poses garde ainsi la longueur des membres, ce qui donne
 * un mouvement naturel. Angles en degrés, repère SVG : 0 = droite, 90 = bas, -90 = haut.
 */

export interface Pose {
  /** Position du bassin. */
  x: number;
  y: number;
  /** Angle bassin vers épaules. */
  torso: number;
  /** Courbure du dos : positif = dos arrondi, négatif = dos creusé. */
  spine?: number;
  /** Inclinaison de la tête par rapport au tronc. */
  head?: number;
  /** Bras proche et bras éloigné : [bras, avant-bras]. */
  aN: [number, number];
  aF: [number, number];
  /** Jambe proche et jambe éloignée : [cuisse, jambe]. */
  lN: [number, number];
  lF: [number, number];
}

export type Joint =
  | 'pelvis' | 'shoulder' | 'head' | 'mid'
  | 'elbowN' | 'handN' | 'elbowF' | 'handF'
  | 'kneeN' | 'footN' | 'kneeF' | 'footF';

export type Highlight = 'torso' | 'core' | 'pelvis' | 'thighN' | 'thighF' | 'shoulders';

export type Prop =
  | { type: 'band'; from: Joint; to: Joint }
  | { type: 'bandRing'; at: Joint }
  | { type: 'ball'; between: [Joint, Joint]; r?: number }
  | { type: 'chair'; x: number }
  | { type: 'post'; x: number; top: number }
  | { type: 'anchor'; x: number; to: Joint }
  | { type: 'stick' }
  | { type: 'cushion'; at: Joint }
  | { type: 'mat' };

export interface AnimationDef {
  from: Pose;
  to: Pose;
  /** Durée d'un aller-retour (ms). */
  period?: number;
  view?: 'side' | 'front';
  highlight: Highlight[];
  arrows: Joint[];
  props?: Prop[];
  /** Mouvement symétrique (marche) : pas de temps d'arrêt aux extrémités. */
  continuous?: boolean;
}

export const L = { torso: 34, head: 12, headR: 7.5, upper: 17, fore: 16, thigh: 22, shin: 21 };
export const GROUND = 104;

type Pt = { x: number; y: number };
const rad = (d: number) => (d * Math.PI) / 180;
const step = (p: Pt, angle: number, len: number): Pt => ({
  x: p.x + Math.cos(rad(angle)) * len,
  y: p.y + Math.sin(rad(angle)) * len,
});

export type Joints = Record<Joint, Pt>;

export function solve(p: Pose): Joints {
  const pelvis = { x: p.x, y: p.y };
  const shoulder = step(pelvis, p.torso, L.torso);
  const head = step(shoulder, p.torso + (p.head ?? 0), L.head);
  const elbowN = step(shoulder, p.aN[0], L.upper);
  const elbowF = step(shoulder, p.aF[0], L.upper);
  const kneeN = step(pelvis, p.lN[0], L.thigh);
  const kneeF = step(pelvis, p.lF[0], L.thigh);
  const mid = spineControl(p, pelvis, shoulder);
  return {
    pelvis, shoulder, head, mid,
    elbowN, handN: step(elbowN, p.aN[1], L.fore),
    elbowF, handF: step(elbowF, p.aF[1], L.fore),
    kneeN, footN: step(kneeN, p.lN[1], L.shin),
    kneeF, footF: step(kneeF, p.lF[1], L.shin),
  };
}

/** Point de contrôle de la courbe du dos (perpendiculaire au tronc, côté dos). */
function spineControl(p: Pose, a: Pt, b: Pt): Pt {
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  const bend = p.spine ?? 0;
  // Normale « dos » : rotation de -90° de la direction du tronc.
  const dx = Math.cos(rad(p.torso));
  const dy = Math.sin(rad(p.torso));
  return { x: mx + dy * bend * 1.6, y: my - dx * bend * 1.6 };
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerp2 = (a: [number, number], b: [number, number], t: number): [number, number] => [
  lerp(a[0], b[0], t),
  lerp(a[1], b[1], t),
];

export function interpolate(a: Pose, b: Pose, t: number): Pose {
  return {
    x: lerp(a.x, b.x, t),
    y: lerp(a.y, b.y, t),
    torso: lerp(a.torso, b.torso, t),
    spine: lerp(a.spine ?? 0, b.spine ?? 0, t),
    head: lerp(a.head ?? 0, b.head ?? 0, t),
    aN: lerp2(a.aN, b.aN, t),
    aF: lerp2(a.aF, b.aF, t),
    lN: lerp2(a.lN, b.lN, t),
    lF: lerp2(a.lF, b.lF, t),
  };
}

/**
 * Progression dans la boucle : temps d'arrêt en position de départ, aller,
 * temps d'arrêt en position d'arrivée, retour. Courbe sinusoïdale douce.
 */
export function phase(elapsedMs: number, period: number, continuous = false): number {
  const u = (elapsedMs % period) / period;
  const ease = (x: number) => 0.5 - 0.5 * Math.cos(Math.PI * x);
  if (continuous) return ease(u < 0.5 ? u * 2 : 2 - u * 2);
  if (u < 0.1) return 0;
  if (u < 0.45) return ease((u - 0.1) / 0.35);
  if (u < 0.6) return 1;
  if (u < 0.95) return 1 - ease((u - 0.6) / 0.35);
  return 0;
}

// ─────────────────────────── Formes à dessiner ───────────────────────────

export type Shape =
  | { kind: 'line'; x1: number; y1: number; x2: number; y2: number; w: number; role: Role; dash?: string }
  | { kind: 'path'; d: string; w: number; role: Role; fill?: boolean; dash?: string; marker?: boolean }
  | { kind: 'circle'; cx: number; cy: number; r: number; role: Role; fill?: boolean; w?: number }
  | { kind: 'rect'; x: number; y: number; w: number; h: number; rx: number; role: Role }
  | { kind: 'ellipse'; cx: number; cy: number; rx: number; ry: number; role: Role };

export type Role = 'body' | 'far' | 'glow' | 'accent' | 'arrow' | 'prop' | 'band' | 'ground' | 'ball';

const seg = (a: Pt, b: Pt, w: number, role: Role): Shape => ({
  kind: 'line', x1: a.x, y1: a.y, x2: b.x, y2: b.y, w, role,
});

function along(a: Pt, b: Pt, t: number): Pt {
  return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) };
}

function quadPoint(a: Pt, c: Pt, b: Pt, t: number): Pt {
  const u = 1 - t;
  return { x: u * u * a.x + 2 * u * t * c.x + t * t * b.x, y: u * u * a.y + 2 * u * t * c.y + t * t * b.y };
}

function torsoPath(j: Joints, from = 0, to = 1): string {
  const pts: Pt[] = [];
  for (let i = 0; i <= 8; i++) pts.push(quadPoint(j.pelvis, j.mid, j.shoulder, lerp(from, to, i / 8)));
  return `M${pts.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' L')}`;
}

function highlightShapes(h: Highlight, j: Joints, w: number, role: Role): Shape[] {
  switch (h) {
    case 'torso':
      return [{ kind: 'path', d: torsoPath(j, 0.05, 0.95), w, role }];
    case 'core':
      return [{ kind: 'path', d: torsoPath(j, 0.05, 0.6), w, role }];
    case 'shoulders':
      return [{ kind: 'path', d: torsoPath(j, 0.75, 1), w, role }];
    case 'pelvis':
      return [{ kind: 'circle', cx: j.pelvis.x, cy: j.pelvis.y, r: w * 0.62, role, fill: true }];
    case 'thighN':
      return [seg(along(j.pelvis, j.kneeN, 0.08), along(j.pelvis, j.kneeN, 0.85), w * 0.85, role)];
    case 'thighF':
      return [seg(along(j.pelvis, j.kneeF, 0.08), along(j.pelvis, j.kneeF, 0.85), w * 0.85, role)];
  }
}

function arrowShape(a: Pt, b: Pt): Shape | null {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  if (len < 6) return null;
  // Flèche décalée sur le côté du trajet, légèrement courbée.
  const nx = -dy / len;
  const ny = dx / len;
  const off = 9;
  const s = { x: a.x + nx * off + (dx / len) * 3, y: a.y + ny * off + (dy / len) * 3 };
  const e = { x: b.x + nx * off - (dx / len) * 3, y: b.y + ny * off - (dy / len) * 3 };
  const c = { x: (s.x + e.x) / 2 + nx * len * 0.18, y: (s.y + e.y) / 2 + ny * len * 0.18 };
  return {
    kind: 'path',
    d: `M${s.x.toFixed(1)} ${s.y.toFixed(1)} Q${c.x.toFixed(1)} ${c.y.toFixed(1)} ${e.x.toFixed(1)} ${e.y.toFixed(1)}`,
    w: 2.2,
    role: 'arrow',
    marker: true,
    dash: '4 3',
  };
}

function propShapes(prop: Prop, j: Joints, pose: Pose): Shape[] {
  switch (prop.type) {
    case 'mat':
      return [{ kind: 'rect', x: 30, y: GROUND - 1, w: 150, h: 4, rx: 2, role: 'prop' }];
    case 'band':
      return [seg(j[prop.from], j[prop.to], 2.4, 'band')];
    case 'bandRing':
      return [{ kind: 'ellipse', cx: j[prop.at].x, cy: j[prop.at].y, rx: 5.5, ry: 3.2, role: 'band' }];
    case 'ball': {
      const c = along(j[prop.between[0]], j[prop.between[1]], 0.5);
      return [{ kind: 'circle', cx: c.x, cy: c.y, r: prop.r ?? 7, role: 'ball', fill: true }];
    }
    case 'chair':
      return [
        { kind: 'rect', x: prop.x, y: 85, w: 24, h: 4, rx: 2, role: 'prop' },
        { kind: 'rect', x: prop.x, y: 52, w: 4, h: 52, rx: 2, role: 'prop' },
        { kind: 'rect', x: prop.x + 20, y: 87, w: 3.5, h: 17, rx: 1.5, role: 'prop' },
      ];
    case 'post':
      return [
        { kind: 'rect', x: prop.x - 2, y: prop.top, w: 4, h: GROUND - prop.top, rx: 2, role: 'prop' },
        { kind: 'rect', x: prop.x - 7, y: prop.top - 2, w: 14, h: 4, rx: 2, role: 'prop' },
      ];
    case 'anchor': {
      const top = 26;
      return [
        { kind: 'rect', x: prop.x - 2, y: top, w: 4, h: GROUND - top, rx: 2, role: 'prop' },
        seg({ x: prop.x, y: j[prop.to].y }, j[prop.to], 2.2, 'band'),
      ];
    }
    case 'stick': {
      const dx = Math.cos(rad(pose.torso));
      const dy = Math.sin(rad(pose.torso));
      const bx = dy; // normale côté dos
      const by = -dx;
      const a = { x: j.pelvis.x + bx * 6 - dx * 10, y: j.pelvis.y + by * 6 - dy * 10 };
      const b = { x: j.head.x + bx * 8 + dx * 8, y: j.head.y + by * 8 + dy * 8 };
      return [seg(a, b, 3, 'prop')];
    }
    case 'cushion':
      return [{ kind: 'ellipse', cx: j[prop.at].x, cy: GROUND - 2.5, rx: 11, ry: 3.5, role: 'prop' }];
  }
}

export function shapesFor(def: AnimationDef, pose: Pose): Shape[] {
  const j = solve(pose);
  const front = def.view === 'front';
  const farRole: Role = front ? 'body' : 'far';
  const out: Shape[] = [];
  out.push({ kind: 'line', x1: 18, y1: GROUND + 2.5, x2: 182, y2: GROUND + 2.5, w: 1.5, role: 'ground' });

  const behind = new Set<Prop['type']>(['chair', 'post', 'mat', 'anchor', 'cushion']);
  const before: Prop[] = (def.props ?? []).filter((p) => behind.has(p.type));
  const after: Prop[] = (def.props ?? []).filter((p) => !behind.has(p.type));
  before.forEach((p) => out.push(...propShapes(p, j, pose)));

  // Membres éloignés (estompés en vue de profil).
  out.push(seg(j.pelvis, j.kneeF, 7, farRole), seg(j.kneeF, j.footF, 6.5, farRole));
  out.push(seg(j.shoulder, j.elbowF, 6, farRole), seg(j.elbowF, j.handF, 5.5, farRole));

  // Halo de la zone musculaire ciblée (sous le corps).
  def.highlight.forEach((h) => out.push(...highlightShapes(h, j, 16, 'glow')));

  // Tronc, tête, membres proches.
  out.push({ kind: 'path', d: torsoPath(j), w: 9, role: 'body' });
  out.push({ kind: 'circle', cx: j.head.x, cy: j.head.y, r: L.headR, role: 'body', fill: true });
  out.push(seg(j.pelvis, j.kneeN, 7.5, 'body'), seg(j.kneeN, j.footN, 7, 'body'));

  // Zone ciblée par-dessus le corps.
  def.highlight.forEach((h) => out.push(...highlightShapes(h, j, 7, 'accent')));

  out.push(seg(j.shoulder, j.elbowN, 6.5, 'body'), seg(j.elbowN, j.handN, 6, 'body'));
  after.forEach((p) => out.push(...propShapes(p, j, pose)));
  return out;
}

export function arrowsFor(def: AnimationDef): Shape[] {
  const a = solve(def.from);
  const b = solve(def.to);
  return def.arrows.map((k) => arrowShape(a[k], b[k])).filter((s): s is Shape => s !== null);
}
