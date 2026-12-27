import { uIOhook, UiohookKey as Key } from "uiohook-napi";
import process from "process";
import type { HostClipboard } from "./HostClipboard";
import type { GameWindow } from "../windowing/GameWindow";
import type { OverlayWindow } from "../windowing/OverlayWindow";

const PLACEHOLDER_LAST = "@last";
const AUTO_CLEAR = [
  "#", // Global
  "%", // Party
  "@", // Whisper
  "$", // Trade
  "&", // Guild
  "/", // Command
];

export async function typeInChat(
  text: string,
  send: boolean,
  clipboard: HostClipboard,
  game: GameWindow,
) {
  const reply = text.startsWith(PLACEHOLDER_LAST);
  const targetLast = text.endsWith(PLACEHOLDER_LAST);
  if (reply) {
    text = text.slice(`${PLACEHOLDER_LAST} `.length);
  } else if (targetLast) {
    text = text.slice(0, -PLACEHOLDER_LAST.length);
  }

  return await clipboard.pasteText(text, () => {
    if (!game.isActive) return;
    const modifiers = process.platform === "darwin" ? [Key.Meta] : [Key.Ctrl];

    if (reply) {
      uIOhook.keyTap(Key.Enter, modifiers);
    } else if (targetLast) {
      uIOhook.keyTap(Key.Enter, modifiers);
      uIOhook.keyTap(Key.Home);
      // press twice to focus input when using controller
      uIOhook.keyTap(Key.Home);
      uIOhook.keyTap(Key.Delete);
    } else {
      uIOhook.keyTap(Key.Enter);
      if (!AUTO_CLEAR.includes(text[0])) {
        uIOhook.keyTap(Key.A, modifiers);
      }
    }

    uIOhook.keyTap(Key.V, modifiers);

    if (send) {
      uIOhook.keyTap(Key.Enter);
      // restore the last chat
      uIOhook.keyTap(Key.Enter);
      uIOhook.keyTap(Key.ArrowUp);
      uIOhook.keyTap(Key.ArrowUp);
      uIOhook.keyTap(Key.Escape);
    }
  });
}

export async function stashSearch(
  text: string,
  clipboard: HostClipboard,
  overlay: OverlayWindow,
) {
  return await clipboard.pasteText(text, () => {
    overlay.assertGameActive();
    uIOhook.keyTap(Key.F, [Key.Ctrl]);

    uIOhook.keyTap(Key.V, [
      process.platform === "darwin" ? Key.Meta : Key.Ctrl,
    ]);
    uIOhook.keyTap(Key.Enter);
  });
}
