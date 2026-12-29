/** 引っ張りの距離から、手応えを出すきっかけを決める計算（画面にも端末にも触らない）。 */

export type PullSide = "up" | "down" | "left" | "right";

/** begin 引き始め / tick 途中の刻み / arm 離すと始まる位置に入った / disarm そこから戻った / fire 離して始まった */
export type PullCue = "begin" | "tick" | "arm" | "disarm" | "fire";

export type PullState = {
  /** 離すと始まる向き。まだなら undefined */
  side: PullSide | undefined;
  /** 越えた刻みの数（決まる位置の先でも数える） */
  step: number;
};

/** ここまで引くと、離したときに始まる（px） */
export const ARM_PX = 24;
/** 刻みを数えるのはここまで（px）。見た目の伸びが止まった後は刻まない */
export const TICK_END_PX = 96;
/** 長押しを待つ時間（ms）と、その間に許す揺れ（px） */
export const HOLD_MS = 250;
export const HOLD_SLOP_PX = 5;
/** 長押しを待たずに、右へ引いて始まる距離（px） */
export const QUICK_RIGHT_PX = 48;
/** 見た目の伸びの上限（px） */
const STRETCH_MAX_PX = 88;

export const IDLE_PULL: PullState = { side: undefined, step: 0 };

/** 大きく動いた軸の向き（同じなら縦） */
function sideOf(dx: number, dy: number): PullSide {
  if (Math.abs(dy) >= Math.abs(dx)) return dy < 0 ? "up" : "down";
  return dx < 0 ? "left" : "right";
}

export function pullStateOf(dx: number, dy: number, tickPx: number): PullState {
  const distance = Math.max(Math.abs(dx), Math.abs(dy));
  return {
    side: distance >= ARM_PX ? sideOf(dx, dy) : undefined,
    step: Math.floor(Math.min(distance, TICK_END_PX) / tickPx),
  };
}

/** 前の状態から変わったときの手応え。1 回の動きで出すのは 1 つだけで、決まる・戻るを刻みより優先する */
export function pullCueOf(
  prev: PullState,
  next: PullState,
): PullCue | undefined {
  if (next.side !== prev.side) {
    return next.side === undefined ? "disarm" : "arm";
  }
  return next.step === prev.step ? undefined : "tick";
}

/** 長押しが済む前の動き。start 引き始める / cancel スクロールに任せる / wait まだ待つ */
export function holdStepOf(
  dx: number,
  dy: number,
): "start" | "cancel" | "wait" {
  if (dx >= QUICK_RIGHT_PX && dx > Math.abs(dy)) return "start";
  const isRightward = dx > 0 && dx > Math.abs(dy);
  if (!isRightward && Math.hypot(dx, dy) > HOLD_SLOP_PX) return "cancel";
  return "wait";
}

/** 遠くへ引いても上限に近づくだけの、見た目の伸び（px） */
export function stretchOf(dx: number, dy: number): { x: number; y: number } {
  const distance = Math.hypot(dx, dy);
  if (distance === 0) return { x: 0, y: 0 };
  const length = STRETCH_MAX_PX * (1 - Math.exp(-distance / STRETCH_MAX_PX));
  return { x: (dx / distance) * length, y: (dy / distance) * length };
}
