import {
  playHaptic,
  PULL_PRESETS,
  TICK_SPACINGS,
  type PullPreset,
  type TickSpacing,
} from "./haptics";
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
  up: "直前の終了から始める",
  down: "次に入れる",
  right: "完了して始める",
  left: "中断して始める",
} as const;
const REST_LABEL = "長押ししてから上下左右へ引く（右へ大きく引けばすぐ）";

function requireElement<T extends HTMLElement>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Missing element: ${selector}`);
  return element;
}

/** 1 つだけ選べるボタンの並びを作り、最初の 1 つを選んでおく */
function setupChoices<T extends { label: string }>(
  container: HTMLElement,
  items: readonly T[],
  initial: T,
  onSelect: (item: T) => void,
): void {
  const buttons = items.map((item) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = item.label;
    button.addEventListener("click", () => select(item));
    return button;
  });

  function select(item: T): void {
    buttons.forEach((button, index) =>
      button.setAttribute("aria-pressed", String(items[index] === item)),
    );
    onSelect(item);
  }

  container.replaceChildren(...buttons);
  select(initial);
}

function requireItem<T>(items: readonly T[], index: number): T {
  const item = items[index];
  if (item === undefined) throw new Error(`Missing item: ${index}`);
  return item;
}

export function setupPullView(
  log: (message: string) => void,
  describeError: (error: unknown) => string,
): void {
  const ball = requireElement<HTMLButtonElement>("#pull-ball");
  const guide = requireElement<HTMLElement>("#pull-guide");
  const presets = requireElement<HTMLElement>("#pull-presets");
  const note = requireElement<HTMLElement>("#pull-note");

  const spacings = requireElement<HTMLElement>("#pull-spacings");

  let preset: PullPreset = requireItem(PULL_PRESETS, 2);
  let spacing: TickSpacing = requireItem(TICK_SPACINGS, 1);
  let session: Session | undefined;
  let holdTimer: ReturnType<typeof setTimeout> | undefined;

  /** 指の動きを待たせないよう、触覚の完了は待たない */
  function play(cue: PullCue): void {
    const name = preset.haptics[cue];
    if (name === undefined) return;
    playHaptic(name).catch((error: unknown) =>
      log(`失敗（触覚 ${name}）: ${describeError(error)}`),
    );
  }

  function draw(dx: number, dy: number, state: PullState): void {
    const { x, y } = stretchOf(dx, dy);
    ball.style.transform = `translate(${x}px, ${y}px)`;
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
    draw(0, 0, IDLE_PULL);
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
    const dy = event.clientY - session.startY;
    if (!session.isPulling) {
      const step = holdStepOf(dx, dy);
      if (step === "cancel") reset();
      if (step !== "start") return;
      begin(session);
    }
    const next = pullStateOf(dx, dy, spacing.px);
    const cue = pullCueOf(session.state, next);
    session = { ...session, state: next };
    draw(dx, dy, next);
    if (cue !== undefined) play(cue);
  });

  ball.addEventListener("pointerup", (event) => {
    if (session?.pointerId !== event.pointerId) return;
    const { side } = session.state;
    reset();
    if (side === undefined) return;
    play("fire");
    log(`引っ張り（${preset.label}・刻み ${spacing.label}）: ${SIDE_LABELS[side]}`);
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

  setupChoices(presets, PULL_PRESETS, preset, (item) => {
    preset = item;
    note.textContent = item.note;
  });
  setupChoices(spacings, TICK_SPACINGS, spacing, (item) => {
    spacing = item;
  });
  reset();
}
