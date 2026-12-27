import type { Clipboard } from "electron";
import { setTimeout as delay } from "node:timers/promises";
import type { Logger } from "../RemoteLogger";

const POLL_DELAY = 48;
const POLL_LIMIT = 500;

// PoE must read clipboard within this timeframe,
// after that we restore clipboard.
// If game lagged for some reason, it will read
// wrong content (= restored clipboard, potentially containing password).
const RESTORE_AFTER = 120;

export class HostClipboard {
  private busy = false;
  private shouldRestore = false;
  private initialDelay = POLL_DELAY;

  constructor(
    private logger: Pick<Logger, "write">,
    private clipboard: Pick<Clipboard, "readText" | "writeText">,
  ) {}

  updateOptions(restoreClipboard: boolean) {
    this.shouldRestore = restoreClipboard;
  }

  // A second shortcut must not overwrite a pending copy, paste or restore.
  private async runExclusive<T>(operation: () => Promise<T>) {
    if (this.busy) return;
    this.busy = true;
    try {
      return await operation();
    } catch {
      this.logger.write("warn [Clipboard] Clipboard operation failed.");
    } finally {
      this.busy = false;
    }
  }

  async readItemText(copyItem: () => boolean) {
    return await this.runExclusive(async () => {
      const before = await this.clipboard.readText();
      const staleItem = isPoeItem(before);
      const restore = this.shouldRestore;
      if (process.platform === "linux") {
        // KDE and Proton may ignore empty clipboard writes.
        await this.clipboard.writeText(`__EE2_FORCE_EMPTY_${Date.now()}`);
      } else if (staleItem) {
        await this.clipboard.writeText("");
      }

      try {
        // Electron 44+ writes asynchronously. Clear stale data before Ctrl+C.
        if (!copyItem()) return;
        for (let elapsed = 0; elapsed < POLL_LIMIT; elapsed += POLL_DELAY) {
          await delay(elapsed === 0 ? this.initialDelay : POLL_DELAY);
          const text = await this.clipboard.readText();
          if (isPoeItem(text)) return text;
        }
        this.logger.write("warn [ClipboardPoller] No item text found.");
      } finally {
        if (restore) await this.clipboard.writeText(staleItem ? "" : before);
      }
    });
  }

  async pasteText(text: string, paste: () => void) {
    return await this.runExclusive(async () => {
      const saved = this.shouldRestore
        ? await this.clipboard.readText()
        : undefined;
      await this.clipboard.writeText(text);
      try {
        paste();
        // Keep throttling repeated chat commands even when restore is off.
        await delay(RESTORE_AFTER);
      } finally {
        if (saved !== undefined) await this.clipboard.writeText(saved);
      }
    });
  }

  updateDelay(delay: number) {
    this.initialDelay = delay;
  }
}

function isPoeItem(text: string) {
  return LANGUAGE_DETECTOR.find(
    ({ firstLine, uncutSkillGemLine }) =>
      text.startsWith(firstLine) || text.startsWith(uncutSkillGemLine),
  );
}

const LANGUAGE_DETECTOR = [
  {
    lang: "en",
    firstLine: "Item Class: ",
    uncutSkillGemLine: "Rarity: ",
  },
  {
    lang: "ru",
    firstLine: "Класс предмета: ",
    uncutSkillGemLine: "Редкость: ",
  },
  {
    lang: "fr",
    firstLine: "Classe d'objet: ",
    uncutSkillGemLine: "Rareté: ",
  },
  {
    lang: "de",
    firstLine: "Gegenstandsklasse: ",
    uncutSkillGemLine: "Seltenheit: ",
  },
  {
    lang: "pt",
    firstLine: "Classe do Item: ",
    uncutSkillGemLine: "Raridade: ",
  },
  {
    lang: "es",
    firstLine: "Clase de objeto: ",
    uncutSkillGemLine: "Rareza: ",
  },
  {
    lang: "th",
    firstLine: "ชนิดไอเทม: ",
    uncutSkillGemLine: "Rarity: ",
  },
  {
    lang: "ko",
    firstLine: "아이템 종류: ",
    uncutSkillGemLine: "아이템 희귀도: ",
  },
  {
    lang: "cmn-Hant",
    firstLine: "物品種類: ",
    uncutSkillGemLine: "稀有度: ",
  },
  {
    lang: "cmn-Hans",
    firstLine: "物品类别: ",
    uncutSkillGemLine: "Rarity: ",
  },
  {
    lang: "ja",
    firstLine: "アイテムクラス: ",
    uncutSkillGemLine: "レアリティ: ",
  },
];
