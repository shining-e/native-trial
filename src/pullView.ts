import { playHaptic, PULL_PRESETS } from "./haptics";
import {
  HOLD_MS,
  holdStepOf,
  IDLE_PULL,
  pullCueOf,
  pullStateOf,
  stretchOf,
  type PullCue,
  type PullState,
} from "./pull";

type Session = {
  pointerId: number;
  startX: number;
  startY: number;
  isPulling: boolean;
  state: PullState;
};

const SIDE_LABELS = {
  right: "完了して始める",
  left: "中断して始める",
} as const;
const REST_LABEL = "長押ししてから左右へ引く（右へ大きく引けばすぐ）";

function requireElement<T extends HTMLElement>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Missing element: ${selector}`);
  return element;
}

export function setupPullView(
  log: (message: string) => void,
  describeError: (error: unknown) => string,
): void {
  const ball = requireElement<HTMLButtonElement>("#pull-ball");
  const guide = requireElement<HTMLElement>("#pull-guide");
  const presets = requireElement<HTMLElement>("#pull-presets");
  const note = requireElement<HTMLElement>("#pull-note");

  let preset = PULL_PRESETS[0];
  let session: Session | undefined;
  let holdTimer: ReturnType<typeof setTimeout> | undefined;

  /** 指の動きを待たせないよう、触覚の完了は待たない */
  function play(cue: PullCue): void {
    const name = preset?.haptics[cue];
    if (name === undefined) return;
    playHaptic(name).catch((error: unknown) =>
      log(`失敗（触覚 ${name}）: ${describeError(error)}`),
    );
  }

  function draw(dx: number, state: PullState): void {
    ball.style.transform = `translateX(${stretchOf(dx)}px)`;
    ball.classList.toggle("is-armed", state.side !== undefined);
    guide.textContent =
      state.side === undefined ? "そのまま引く" : SIDE_LABELS[state.side];
  }

  function reset(): void {
    clearTimeout(holdTimer);
    session = undefined;
    ball.style.transform = "";
    ball.classList.remove("is-pulling", "is-armed");
    guide.textContent = REST_LABEL;
  }

  function begin(current: Session): void {
    clearTimeout(holdTimer);
    session = { ...current, isPulling: true };
    ball.classList.add("is-pulling");
    draw(0, IDLE_PULL);
  }

  ball.addEventListener("pointerdown", (event) => {
    if (session !== undefined || !event.isPrimary) return;
    const started: Session = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      isPulling: false,
      state: IDLE_PULL,
    };
    session = started;
    ball.setPointerCapture(event.pointerId);
    holdTimer = setTimeout(() => {
      begin(started);
      play("begin");
    }, HOLD_MS);
  });

  ball.addEventListener("pointermove", (event) => {
    if (session?.pointerId !== event.pointerId) return;
    const dx = event.clientX - session.startX;
    if (!session.isPulling) {
      const step = holdStepOf(dx, event.clientY - session.startY);
      if (step === "cancel") reset();
      if (step !== "start") return;
      begin(session);
    }
    const next = pullStateOf(dx);
    const cue = pullCueOf(session.state, next);
    session = { ...session, state: next };
    draw(dx, next);
    if (cue !== undefined) play(cue);
  });

  ball.addEventListener("pointerup", (event) => {
    if (session?.pointerId !== event.pointerId) return;
    const { side } = session.state;
    reset();
    if (side === undefined) return;
    play("fire");
    log(`引っ張り（${preset?.label}）: ${SIDE_LABELS[side]}`);
  });

  ball.addEventListener("pointercancel", reset);
  ball.addEventListener("contextmenu", (event) => event.preventDefault());

  // iOS は touchstart の時点で受け口が無いと、後からスクロールを止められないことがある
  ball.addEventListener(
    "touchmove",
    (event) => {
      if (session?.isPulling && event.cancelable) event.preventDefault();
    },
    { passive: false },
  );

  const buttons = PULL_PRESETS.map((item) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = item.label;
    button.addEventListener("click", () => select(item));
    return button;
  });

  function select(item: (typeof PULL_PRESETS)[number]): void {
    preset = item;
    note.textContent = item.note;
    buttons.forEach((button, index) =>
      button.setAttribute("aria-pressed", String(PULL_PRESETS[index] === item)),
    );
  }

  presets.replaceChildren(...buttons);
  if (preset) select(preset);
  reset();
}
