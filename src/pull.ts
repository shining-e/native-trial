/** 引っ張りの距離から、手応えを出すきっかけを決める計算（画面にも端末にも触らない）。 */

export type PullSide = "left" | "right";

/** begin 引き始め / tick 途中の刻み / arm 離すと始まる位置に入った / disarm そこから戻った / fire 離して始まった */
export type PullCue = "begin" | "tick" | "arm" | "disarm" | "fire";

export type PullState = {
  /** 離すと始まる向き。まだなら undefined */
  side: PullSide | undefined;
  /** 決まる位置までに越えた刻みの数 */
  step: number;
};

/** ここまで引くと、離したときに始まる（px） */
export const ARM_PX = 24;
/** 刻みの間隔（px） */
export const TICK_PX = 8;
/** 長押しを待つ時間（ms）と、その間に許す揺れ（px） */
export const HOLD_MS = 250;
export const HOLD_SLOP_PX = 5;
/** 長押しを待たずに、右へ引いて始まる距離（px） */
export const QUICK_RIGHT_PX = 48;
/** 見た目の伸びの上限（px） */
const STRETCH_MAX_PX = 88;

export const IDLE_PULL: PullState = { side: undefined, step: 0 };

export function pullStateOf(dx: number): PullState {
  const distance = Math.abs(dx);
  if (distance >= ARM_PX) return { side: dx < 0 ? "left" : "right", step: 0 };
  return { side: undefined, step: Math.floor(distance / TICK_PX) };
}

/** 前の状態から変わったときの手応え。1 回の動きで出すのは 1 つだけ */
export function pullCueOf(
  prev: PullState,
  next: PullState,
): PullCue | undefined {
  if (next.side !== undefined) {
    return next.side === prev.side ? undefined : "arm";
  }
  if (prev.side !== undefined) return "disarm";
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

/** 遠くへ引いても上限に近づくだけの、見た目の伸び（px。左は負） */
export function stretchOf(dx: number): number {
  const length =
    STRETCH_MAX_PX * (1 - Math.exp(-Math.abs(dx) / STRETCH_MAX_PX));
  return dx < 0 ? -length : length;
}
