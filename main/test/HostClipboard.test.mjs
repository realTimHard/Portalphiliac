import assert from "node:assert/strict";
import { test } from "node:test";
import { HostClipboard } from "../src/shortcuts/HostClipboard.ts";

const item = "Item Class: Rings\nRarity: Rare\nTest Ring";

function setup(text = "") {
  const warnings = [];
  const io = {
    text,
    async readText() {
      return this.text;
    },
    async writeText(value) {
      await Promise.resolve();
      this.text = value;
    },
  };
  const host = new HostClipboard({ write: (msg) => warnings.push(msg) }, io);
  host.updateDelay(0);
  return { host, io, warnings };
}

test("item copy waits for stale item removal and ignores overlapping shortcuts", async () => {
  const { host, io, warnings } = setup(item);
  const events = [];
  const pending = host.readItemText(() => {
    events.push(io.text);
    io.text = item;
    return true;
  });
  await host.pasteText("other", () => events.push("paste"));
  assert.equal(await pending, item);
  assert.equal(events.length, 1);
  assert.notEqual(events[0], item);
  assert.deepEqual(warnings, []);
});

test("waits for a delayed item and restores the previous text", async () => {
  const { host, io } = setup("saved");
  host.updateOptions(true);
  const result = await host.readItemText(() => {
    let pending = true;
    io.readText = async () => {
      if (!pending) return item;
      pending = false;
      return "";
    };
    return true;
  });
  assert.equal(result, item);
  assert.equal(io.text, "saved");
});

test("a cancelled copy stops before polling", async () => {
  const { host, io, warnings } = setup("saved");
  host.updateOptions(true);
  const result = await host.readItemText(() => {
    io.readText = async () => item;
    return false;
  });
  assert.equal(result, undefined);
  assert.equal(io.text, "saved");
  assert.deepEqual(warnings, []);
});

test("paste waits for the write and restores even an empty clipboard", async () => {
  const { host, io } = setup();
  host.updateOptions(true);
  const pasted = [];
  await host.pasteText("search", () => pasted.push(io.text));
  assert.deepEqual(pasted, ["search"]);
  assert.equal(io.text, "");
});

test("a failed write never triggers paste and releases the shortcut lock", async () => {
  const { host, io, warnings } = setup("saved");
  const pasted = [];
  const write = io.writeText;
  io.writeText = async () => {
    throw new Error("clipboard unavailable");
  };
  await host.pasteText("first", () => pasted.push(io.text));
  io.writeText = write;
  await host.pasteText("second", () => pasted.push(io.text));
  assert.deepEqual(pasted, ["second"]);
  assert.equal(io.text, "second");
  assert.equal(warnings.length, 1);
});
