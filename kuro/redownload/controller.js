const core = require("./download");
const createPanel = require("./panel");
const binary = require("../../js/binary");
const { validateUrl } = require("../../js/net-guard");
const fields = require("./metadata");
const video = /^(?:mp4|m4v|mov|webm|mkv|avi|wmv|flv|mpg|mpeg|m2ts|mts|ts|3gp|ogv|vob|mxf|rmvb)$/i;
const source = item => core.sourceOf(item).replace(/^http:/i, "https:");

module.exports = function setupRedownload(eagle, root, storage, showRedownload) {
  let controller;
  const panel = createPanel(root, storage, download, () => controller?.abort());
  panel.theme(eagle.app.theme);
  eagle.onLibraryChanged(() => controller?.abort());
  eagle.onPluginBeforeExit(() => controller?.abort());
  return {
    busy: () => !!controller, theme: panel.theme,
    remember: (id, item) => fields.remember(storage, id, item),
    run() {
      eagle.window.show();
      if (controller) return showRedownload(true);
      return download(true);
    },
  };

  async function notify(description, duration = 5000) {
    try {
      await eagle.notification.show({ title: "ReDownload", body: description, mute: true, duration });
    } catch (error) {
      console.warn(description, error);
    }
  }

  async function download(automatic = false) {
    if (controller) return notify("ReDownload đang chạy.");
    controller = new AbortController();
    panel.busy(true);
    const { signal } = controller;
    try {
      const selected = await eagle.item.getSelected();
      signal.throwIfAborted();
      const items = automatic ? selected.filter(item => video.test(item.ext)) : selected;
      const jobs = items.map(item => ({ item, url: source(item) }))
        .filter(job => core.validUrl(job.url));
      if (automatic) {
        showRedownload(jobs.length > 0);
        if (!jobs.length) return;
      }
      if (!items.length) throw new Error("Hãy chọn item có URL trong Eagle.");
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
          let decision, approved;
          const metadata = await core.replaceVideo({
            item, url, downloader, ffmpeg, signal, onProgress,
            async beforeReplace(incoming) {
              const current = await eagle.item.getById(item.id);
              signal.throwIfAborted();
              if (!current || source(current) !== url) throw new Error("URL đã thay đổi, bỏ qua video.");
              approved = fields.fingerprint(current);
              decision = await fields.choose(eagle, storage, current, incoming);
              signal.throwIfAborted();
              if (decision === "skip") return null;
              const latest = await eagle.item.getById(item.id);
              if (!latest || source(latest) !== url || fields.fingerprint(latest) !== approved) {
                throw new Error("Thông tin vừa thay đổi, bỏ qua video.");
              }
              return latest;
            },
          });
          if (!metadata) {
            panel.record(item.name, "Đã bỏ qua, giữ nguyên file và thông tin", true);
            continue;
          }
          replaced++;
          fileChanged = true;
          signal.throwIfAborted();
          const current = await eagle.item.getById(item.id);
          signal.throwIfAborted();
          if (decision !== "update" || fields.fingerprint(current) !== approved) {
            panel.record(current.name, "Đã thay file · Giữ thông tin cũ", true);
            continue;
          }
          const changes = await core.updateMetadata(current, metadata);
          fields.remember(storage, current.id, current);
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
