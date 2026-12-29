import { Haptics, ImpactStyle, NotificationType } from "@capacitor/haptics";
import type { PullCue } from "./pull";

export type HapticName =
  "light" | "medium" | "heavy" | "selection" | "success" | "warning";

const players: Record<HapticName, () => Promise<void>> = {
  light: () => Haptics.impact({ style: ImpactStyle.Light }),
  medium: () => Haptics.impact({ style: ImpactStyle.Medium }),
  heavy: () => Haptics.impact({ style: ImpactStyle.Heavy }),
  selection: async () => {
    await Haptics.selectionStart();
    await Haptics.selectionChanged();
    await Haptics.selectionEnd();
  },
  success: () => Haptics.notification({ type: NotificationType.Success }),
  warning: () => Haptics.notification({ type: NotificationType.Warning }),
};

export const playHaptic = (name: HapticName): Promise<void> => players[name]();

/** 引っ張りの手応えの組み合わせ。無いきっかけは何も出さない */
export type PullPreset = {
  label: string;
  note: string;
  haptics: Partial<Record<PullCue, HapticName>>;
};

export const PULL_PRESETS: readonly PullPreset[] = [
  {
    label: "H 始め強・成功",
    note: "引き始め（強）・決まる（中）・戻る（軽）・離す（成功）。刻みなし",
    haptics: {
      begin: "heavy",
      arm: "medium",
      disarm: "light",
      fire: "success",
    },
  },
  {
    label: "H2 始め中・成功",
    note: "引き始め（中）・決まる（中）・戻る（軽）・離す（成功）。刻みなし",
    haptics: {
      begin: "medium",
      arm: "medium",
      disarm: "light",
      fire: "success",
    },
  },
  {
    label: "B 刻みなし",
    note: "引き始め（軽）・決まる（中）・戻る（軽）",
    haptics: { begin: "light", arm: "medium", disarm: "light" },
  },
  {
    label: "D 決まるが強い",
    note: "引き始め（軽）・刻み（カチッ）・決まる（強）・戻る（軽）・離す（成功）",
    haptics: {
      begin: "light",
      tick: "selection",
      arm: "heavy",
      disarm: "light",
      fire: "success",
    },
  },
  {
    label: "E B＋刻み＋成功",
    note: "引き始め（軽）・刻み（カチッ）・決まる（中）・戻る（軽）・離す（成功）",
    haptics: {
      begin: "light",
      tick: "selection",
      arm: "medium",
      disarm: "light",
      fire: "success",
    },
  },
  {
    label: "F 3 つ同じ",
    note: "引き始め（強）・刻みと決まると戻る（どれも中）・離す（成功）",
    haptics: {
      begin: "heavy",
      tick: "medium",
      arm: "medium",
      disarm: "medium",
      fire: "success",
    },
  },
  {
    label: "G F＋カチッ",
    note: "引き始め（強）・刻み（カチッ）・決まると戻る（中）・離す（成功）",
    haptics: {
      begin: "heavy",
      tick: "selection",
      arm: "medium",
      disarm: "medium",
      fire: "success",
    },
  },
];

export type TickSpacing = { label: string; px: number };

export const TICK_SPACINGS: readonly TickSpacing[] = [
  { label: "細かい", px: 8 },
  { label: "普通", px: 12 },
  { label: "粗い", px: 16 },
];
