const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { replaceVideo, sourceOf, updateMetadata } = require("./download");

test("only save changed, non-empty metadata", async () => {
  let saves = 0;
  const item = { name: "Old", annotation: "Notes", async save() { saves++; } };
  await updateMetadata(item, { title: "New", description: " " });
  assert.equal(item.name, "New");
  assert.equal(item.annotation, "Notes");
  await updateMetadata(item, { description: "A\nB" });
  assert.equal(item.annotation, "A\nB");
  await updateMetadata(item, { title: "New", description: "A\r\nB" });
  assert.equal(saves, 2);
});

test("run starts selected videos once, handles edited fields and falls back to new downloads", async () => {
  const events = {};
  const messages = [];
  let downloads = 0;
  let shown = false, start;
  const history = [];
  const item = { id: "a", ext: "mp4", filePath: "test.mp4", name: "Old", url: "https://example.org", save() {} };
  let selected = [item, { id: "b", ext: "mov" }, { ext: "jpg", url: item.url }];
  let choice = 1, prompts = 0, visible;
  const eagle = {
    item: { getSelected: async () => selected, getById: async () => item },
    dialog: { async showMessageBox() { prompts++; return { response: choice }; } },
    app: { theme: "DARK" },
    window: { show() { shown = true; } },
    extraModule: { ffmpeg: { paths: { ffmpeg: "mock" } } },
    notification: { show({ body }) { messages.push(body); } },
  };
  for (const event of ["PluginCreate", "PluginShow", "PluginRun", "PluginBeforeExit", "LibraryChanged"]) {
    eagle["on" + event] = callback => { events[event] = callback; };
  }
  const core = {
    ...require("./download"),
    async replaceVideo({ onProgress, beforeReplace }) {
      const metadata = { title: "New", description: "Notes" };
      if (!await beforeReplace(metadata)) return null;
      downloads++;
      onProgress("Đang tải video 10%");
      now += 4100;
      onProgress("Đang tải video 56%");
      return metadata;
    },
  };
  let now = 10000;
  const mocks = {
    "./download": core,
    "./metadata": require("./metadata"),
    "../../js/net-guard": { validateUrl: async () => {} },
    "../../js/binary": { isYtDlpInstalled: () => true, getYtDlpPath: () => "mock", getFfmpegPath: () => "mock" },
    "./panel": (_, storage, cb) => {
      start = cb;
      return { busy() {}, progress() {}, summary() {}, theme() {}, error() {}, record(name) { history.push(name); } };
    },
  };
  const module = {};
  require("node:vm").runInNewContext(fs.readFileSync(path.join(__dirname, "controller.js"), "utf8"), {
    Date: { now: () => now }, AbortController, console, module, require: id => mocks[id],
  });
  const store = new Map();
  const app = module.exports(eagle, {}, { getItem: k => store.get(k), setItem: (k,v) => store.set(k,v) }, v => visible = v);
  assert.equal(downloads, 0);
  selected = [{ ext: "jpg", url: item.url }, { ext: "mp4", url: "" }];
  await app.run();
  assert.equal(visible, false);
  assert.equal(downloads, 0);
  selected = [item, { ext: "mov" }, { ext: "jpg", url: item.url }];
  app.remember(item.id, item);
  await Promise.all([app.run(), app.run(), start()]);
  assert.equal(shown, true);
  assert.equal(visible, true);
  assert.equal(prompts, 0);
  assert.equal(downloads, 1);
  assert.ok(messages.some(body => body.includes("1/1 · Đang tải video 56% — Old")));
  assert.ok(!messages.some(body => body.includes("10%")));
  assert.equal(item.name, "New");
  assert.equal(item.annotation, "Notes");
  assert.match(messages.at(-1), /1\/2/);
  assert.deepEqual(history, ["New"]);
  item.annotation = "My edit";
  choice = 0;
  await app.run();
  assert.equal(item.annotation, "My edit");
  assert.equal(downloads, 2);
  choice = 2;
  await app.run();
  assert.equal(downloads, 2);
  choice = 1;
  await app.run();
  assert.equal(item.annotation, "Notes");
  assert.equal(prompts, 3);
  assert.equal(downloads, 3);
  selected = [];
  await app.run();
  assert.equal(visible, false);
});

test("unknown older items ask before replacing text, closing the prompt skips", async () => {
  const fields = require("./metadata");
  const eagle = { dialog: { showMessageBox: async options => {
    assert.equal(options.cancelId, 2);
    assert.equal(options.defaultId, 0);
    return { response: 2 };
  } } };
  const item = { id: "old", name: "Personal" };
  assert.equal(await fields.choose(eagle, {getItem: () => null}, item, {title:"Source"}), "skip");
  assert.equal(await fields.choose(eagle, {getItem: () => null}, item, {title:"Personal"}), "update");
});

test("bookmark fallback and attached URL precedence", t => {
  const dir = fs.mkdtempSync(path.join(require("node:os").tmpdir(), "redownload-test-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const item = { ext: "URL", filePath: path.join(dir, "test.url") };
  assert.equal(sourceOf(item), "");
  for (const encoding of ["utf8", "utf16le"]) {
    fs.writeFileSync(item.filePath, "\uFEFF[InternetShortcut]\r\nURL=https://example.org/a?b=2&c=3\r\n", encoding);
    assert.equal(sourceOf(item), "https://example.org/a?b=2&c=3");
  }
  item.url = " https://example.org/b ";
  assert.equal(sourceOf(item), "https://example.org/b");
});

test("download locally and replace only after validation", async t => {
  const ffmpeg = process.env.FFMPEG || "ffmpeg";
  const downloader = process.env.YTDLP || "yt-dlp";
  const data = execFileSync(ffmpeg, [
    "-loglevel", "error", "-f", "lavfi", "-i", "color=size=64x64:duration=1",
    "-movflags", "frag_keyframe+empty_moov", "-f", "mp4", "pipe:1",
  ]);
  const server = http.createServer((req, res) => {
    const body = req.url === "/ok.mp4" ? data : Buffer.from("broken");
    res.writeHead(200, { "Content-Type": "video/mp4", "Content-Length": body.length });
    res.end(body);
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  t.after(() => server.close());
  const base = "http://127.0.0.1:" + server.address().port;
  const calls = [];
  const item = {
    url: base + "/ok.mp4",
    async replaceFile(file) {
      calls.push(file);
      assert.deepEqual(fs.readFileSync(file), data);
      // Eagle 4 resolves with undefined after refreshing the thumbnail.
    },
  };
  const progress = [];
  const options = { item, downloader, ffmpeg, signal: new AbortController().signal, onProgress: value => progress.push(value) };
  const metadata = await replaceVideo({ ...options, url: sourceOf(item) });
  assert.ok(metadata.title);
  assert.ok(progress.some(value => /100(?:\.0)?%/.test(value)), progress.join(", "));
  assert.deepEqual(progress.slice(-2), ["Đang kiểm tra video", "Đang thay file"]);
  assert.equal(calls.length, 1);
  assert.equal(fs.existsSync(path.dirname(calls[0])), false);
  assert.equal(await replaceVideo({ ...options, url: item.url, beforeReplace: async () => null }), null);
  assert.equal(calls.length, 1);
  for (const [replaceFile, expected] of [
    [async () => false, /Eagle không thể thay file/],
    [async () => { throw new Error("File locked"); }, /File locked/],
  ]) {
    await assert.rejects(replaceVideo({ ...options, item: { replaceFile }, url: item.url }), expected);
  }
  await assert.rejects(replaceVideo({ ...options, url: base + "/broken.mp4" }));
  await assert.rejects(replaceVideo({ ...options, url: "file:///example" }));
  await assert.rejects(replaceVideo({ ...options, url: item.url, signal: AbortSignal.abort() }));
  assert.equal(calls.length, 1);
});
