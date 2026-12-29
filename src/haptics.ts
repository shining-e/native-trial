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
    label: "A 控えめ",
    note: "決まる位置だけ（中）",
    haptics: { arm: "medium" },
  },
  {
    label: "B 決まる・戻る",
    note: "引き始め（軽）・決まる（中）・戻る（軽）",
    haptics: { begin: "light", arm: "medium", disarm: "light" },
  },
  {
    label: "C 刻みつき",
    note: "刻み（カチッ）・決まる（強）・戻る（軽）",
    haptics: { tick: "selection", arm: "heavy", disarm: "light" },
  },
  {
    label: "D 全部",
    note: "C に、引き始め（軽）と離したとき（成功）を足す",
    haptics: {
      begin: "light",
      tick: "selection",
      arm: "heavy",
      disarm: "light",
      fire: "success",
    },
  },
];
