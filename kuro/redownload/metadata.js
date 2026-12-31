const { createHash } = require("node:crypto");

const key = id => "kuro.metadata.v1." + id;
const clean = text => (text || "").trim().replace(/\r\n/g, "\n");
function fingerprint(item) {
  return createHash("sha256").update(JSON.stringify([clean(item.name), clean(item.annotation)])).digest("hex");
}

function remember(storage, id, item) {
  if (!id) return;
  try { storage.setItem(key(id), fingerprint(item)); }
  catch (error) { console.warn("Cannot save metadata fingerprint", error); }
}

async function choose(eagle, storage, item, metadata) {
  const changes = [["Title", item.name, metadata.title], ["Notes", item.annotation, metadata.description]]
    .filter(([, current, incoming]) => clean(incoming) && clean(current) !== clean(incoming));
  if (!changes.length) return "update";
  let previous;
  try { previous = storage.getItem(key(item.id)); } catch {}
  if (previous === fingerprint(item)) return "update";
  // Older items have no baseline. Ask before overwriting existing text.
  if (!previous && changes.every(([, current]) => !clean(current))) return "update";
  const preview = value => {
    const text = clean(value).replace(/\s+/g, " ");
    return text.length > 120 ? text.slice(0, 119) + "…" : text || "(trống)";
  };
  const result = await eagle.dialog.showMessageBox({
    type: "question",
    title: "Video Downloader Kuro · ReDownload",
    message: previous ? "Bạn đã chỉnh sửa thông tin video. Giữ lại hay cập nhật theo link?"
      : "Thông tin trong Eagle khác nguồn. Giữ lại hay cập nhật theo link?",
    detail: [preview(item.name), ...changes.map(([label, current, incoming]) =>
      label + " trong Eagle: " + preview(current) + "\n" + label + " từ link: " + preview(incoming)),
      "Hai lựa chọn đầu đều thay file video. Bỏ qua sẽ giữ nguyên cả file và thông tin."].join("\n\n"),
    buttons: ["Giữ thông tin cũ", "Cập nhật theo link", "Bỏ qua"],
    defaultId: 0, cancelId: 2, noLink: true,
  });
  return ["keep", "update", "skip"][result?.response ?? result] || "skip";
}

module.exports = { choose, remember, fingerprint };
