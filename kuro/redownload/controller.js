const core = require("./download");
const createPanel = require("./panel");
const binary = require("../../js/binary");
const { validateUrl } = require("../../js/net-guard");

module.exports = function setupRedownload(eagle, root, storage) {
  let controller;
  const panel = createPanel(root, storage, download, () => controller?.abort());
  panel.theme(eagle.app.theme);
  eagle.onLibraryChanged(() => controller?.abort());
  eagle.onPluginBeforeExit(() => controller?.abort());
  eagle.onPluginRun(() => eagle.window.show());
  return { busy: () => !!controller, theme: panel.theme };

  async function notify(description, duration = 5000) {
    try {
      await eagle.notification.show({ title: "ReDownload", body: description, mute: true, duration });
    } catch (error) {
      console.warn(description, error);
    }
  }

  async function download() {
    if (controller) return notify("ReDownload đang chạy.");
    controller = new AbortController();
    panel.busy(true);
    const { signal } = controller;
    try {
      const items = await eagle.item.getSelected();
      if (!items.length) throw new Error("Hãy chọn item có URL trong Eagle.");
      const jobs = items.map(item => ({ item, url: core.sourceOf(item).replace(/^http:/i, "https:") }))
        .filter(job => core.validUrl(job.url));
      if (!jobs.length) throw new Error("Các item đã chọn không có URL HTTP hoặc HTTPS hợp lệ.");

      if (!binary.isYtDlpInstalled()) throw new Error("Hãy cài yt-dlp trong phần cài đặt Kuro.");
      const downloader = binary.getYtDlpPath();
      const ffmpeg = binary.getFfmpegPath();
      if (!ffmpeg) throw new Error("Hãy cài FFmpeg trong Eagle.");
      let replaced = 0;
      const errors = [];
      let nextNotice = 0;
      for (const [index, { item, url }] of jobs.entries()) {
        if (signal.aborted) break;
        // Eagle creates a new notification on every show(), so limit the whole batch.
        const onProgress = status => {
          panel.progress((index + 1) + "/" + jobs.length, item.name, status);
          const now = Date.now();
          if (signal.aborted || now < nextNotice) return;
          nextNotice = now + 4000;
          void notify((index + 1) + "/" + jobs.length + " · " + status + " — " + item.name, 3500);
        };
        onProgress("Đang tải");
        let fileChanged = false;
        try {
          await validateUrl(url);
          signal.throwIfAborted();
          const metadata = await core.replaceVideo({
            item, url, downloader, ffmpeg, signal, onProgress,
          });
          replaced++;
          fileChanged = true;
          signal.throwIfAborted();
          const current = await eagle.item.getById(item.id);
          signal.throwIfAborted();
          const changes = await core.updateMetadata(current, metadata);
          panel.record(current.name, changes.length ? "Đã thay file · Cập nhật " + changes.join(", ") : "Đã thay file", true);
        } catch (error) {
          if (signal.aborted) {
            panel.record(item.name, fileChanged ? "Đã thay file, dừng cập nhật" : "Đã dừng", false);
            break;
          }
          const reason = fileChanged ? "Đã thay file nhưng chưa lưu được Title và Notes" : error.message;
          panel.record(item.name, reason.replace(/https?:\/\/\S+/gi, "[URL]").slice(0, 300), false);
          errors.push(item.name + " — " + reason);
          console.error(item.name, error);
        }
      }
      const summary = [signal.aborted ? "Đã dừng." : "", "Đã thay " + replaced + "/" + items.length + " item."];
      if (jobs.length < items.length) summary.push("Bỏ qua " + (items.length - jobs.length) + " URL thiếu hoặc sai.");
      if (errors.length) summary.push(errors.length + " lỗi. " + errors[0]);
      const message = summary.filter(Boolean).join(" ");
      panel.summary(message);
      await notify(message);
    } catch (error) {
      panel.error(error.message);
      await notify(error.message);
    } finally {
      controller = null;
      panel.busy(false);
    }
  }

};
