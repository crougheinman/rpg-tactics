// The contract of an isolated Soul Crush cinematic (Ruinous Grudge is the first): a pure timeline per leader that the scene plays on its own stage. No DOM, no Three.
// scene.ts reads ONLY this interface (no leader's name or number lives there); grim.ts fills it; main.ts picks by the leader's name. Frames are 1/30 s steps from 0 to `end`.
import type { Dot } from './arrow';
import { grim } from './grim';
import { luminous } from './luminous';
import { sanctified } from './sanctified';
import { arsenal } from './arsenal';
import { blackwing } from './blackwing';
import { elemental } from './elemental';
import type { Ix } from './pixel';

/** What the camera frames: its centre and the least stage pixels it must show. The scene turns w x h into the largest whole zoom that fits the screen. Stage pixels: x right, y up, ground y = 0, the target's start x = 0. */
export interface Shot { x: number; y: number; w: number; h: number }
/** The leader on one frame: where his soles are, which way he faces (his art faces right; -1 mirrors it), seen = drawn at all. All whole pixels. */
export interface Actor { x: number; y: number; dir: 1 | -1; seen: boolean }
/** The target on one frame: the middle of its soles, which frame of its own unit sheet (30 x 6 grid: row * 30 + column; hit = row 3, death = row 4, ko = row 5) and flash = the red hit flash. */
export interface Victim { x: number; y: number; frame: number; flash: boolean }
/** Which layer a piece of effect draws in: back (behind the target), mid (between the target and the leader), front (in front of both), screen (over everything, its coordinates from the view's centre, y up). */
export type StageLayer = 'back' | 'mid' | 'front' | 'screen';
export interface StagePiece { layer: StageLayer; dots: Dot[]; x: number; y: number }
/** Sounds a cinematic may ask for (audio.ts must know every one). */
export type CineSfx = 'charge' | 'swing' | 'zap' | 'sever' | 'hit' | 'chain';

export interface CrushCine {
  /** The banner and the title of the move. */
  title: string;
  /** Last frame + 1. */
  end: number;
  /** Colours of every Dot's `ink` (CSS hex). */
  inks: string[];
  /** The hits: frame, share, heavy. Their count is the number of damage numbers. */
  hits: { f: number; weight: number; heavy?: true }[];
  /** Frames where the camera CUTS (floating numbers are cleared there). */
  cuts: number[];
  /** Lines of text over the stage: shown from f to `to` (exclusive). */
  captions: { f: number; to: number; text: string }[];
  /** The banner stamp (the move's name) is shown from this frame to `bannerTo`. */
  banner: { f: number; to: number };
  /** Aldric-style eye strip: the leader's angry portrait, only a horizontal band across the eyes, slides in at f and out at `to`. */
  eyes: { f: number; to: number } | null;
  /** Sounds by frame. */
  cues: Partial<Record<number, CineSfx>>;
  /** The frame figures and loose sparks show on raw frame f (hit-stops hold a frame). */
  clock(f: number): number;
  /** Frame of the leader's clip (see crushSheet in art.ts) is `clock(f)`; his place is this. */
  leaderAt(f: number): Actor;
  /** slain: the target is already at 0 HP after the blow, so it ends lying, otherwise kneeling. */
  victimAt(f: number, slain: boolean): Victim;
  shotAt(f: number): Shot;
  /** Whole buffer pixels of screen quake on f (0 = none). */
  quakeAt(f: number): number;
  /** Full-screen flashes 0-1 on f. */
  veilAt(f: number): { white: number; black: number };
  /** The effects of frame f. view = the stage pixels the camera shows now (for the screen layer). Deterministic. */
  draw(f: number, view: { w: number; h: number }, bead: boolean): StagePiece[];
  /** The backdrop: one tileable 256x192 image in MASTER indices (flat colour continues past its edges). */
  backdrop(): Ix;
}

/** The leader's name -> his cinematic. A leader not listed here keeps the generic Soul Crush. */
export const CRUSH_CINE: Record<string, CrushCine> = { Aldric: grim, Ylva: luminous, Hild: sanctified, Bersi: arsenal, Svala: blackwing, Orm: elemental };
