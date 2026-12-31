const generated = /^(?:video|reel|post|photo|image|carousel) by @?([\w.]+)(?:\s*[-–—#( ]+\d+\)?)?$/i;

const graphemes = new Intl.Segmenter('vi', { granularity: 'grapheme' });
const sentences = new Intl.Segmenter('vi', { granularity: 'sentence' });

function shorten(text, limit = 80) {
  const parts = [];
  for (const { segment } of graphemes.segment(text)) {
    if (parts.length === limit) {
      const first = sentences.segment(text)[Symbol.iterator]().next().value.segment.trim();
      if (first.length >= 12 && first.length <= parts.join('').length) return first;
      const prefix = parts.slice(0, -1).join('');
      const boundary = prefix.lastIndexOf(' ');
      const cut = parts.at(-1) === ' ' || boundary < 1 ? prefix : prefix.slice(0, boundary);
      return cut.trimEnd() + '…';
    }
    parts.push(segment);
  }
  return text;
}

module.exports = function instagramMetadata(info, url) {
  const source = [url, info.webpage_url].find(value =>
    /^https?:\/\/(?:[\w-]+\.)*instagram\.com\//i.test(value));
  if (!source && !/^instagram(?:$|:)/i.test(info.extractor || info.extractor_key)) return null;

  const description = [info.description, info.playlist_description]
    .find(value => typeof value === 'string' && value.replace(/[\u200b\ufeff]/g, '').trim()) || '';
  const titles = [info.title, info.alt_title, info.playlist_title]
    .filter(value => typeof value === 'string').map(value => value.trim());
  const original = titles.find(value => value && value !== info.id && !generated.test(value)
    && !/^(?:untitled(?: video)?|instagram(?: (?:video|post|reel)(?: [\w-]+)?)?)$/i.test(value));
  if (original) return { title: original, description };

  const lines = description.normalize('NFC').split(/[\r\n]+/)
    .map(line => line.replace(/[\u200b\ufeff]/g, '').replace(/\s+/g, ' ').trim()).filter(Boolean);
  const content = line => line.replace(/(?:^|\s)(?:[#@]|https?:\/\/|www\.)\S+/giu, '').trim();
  const caption = lines.find(line => /[\p{L}\p{N}]/u.test(content(line)));
  if (caption) {
    const title = caption.replace(/(?:\s+(?:#|https?:\/\/|www\.)\S+)+$/iu, '');
    return { title: shorten(title), description };
  }

  const handle = titles.map(value => value.match(generated)?.[1]).find(Boolean) || info.channel
    || source?.match(/instagram\.com\/([\w.]+)\/(?:p|reels?|tv)\//i)?.[1];
  const author = handle ? '@' + handle.replace(/^@/, '') : info.uploader || 'Instagram';
  const date = /^(\d{4})(\d{2})(\d{2})$/.exec(info.upload_date);
  const code = info.id || source?.match(/\/(?:p|reels?|tv)\/([\w-]+)/i)?.[1];
  const emoji = lines.map(content).find(line => /\p{Extended_Pictographic}/u.test(line));
  const title = [emoji && shorten(emoji, 8), author, date && date.slice(1).join('-'), code]
    .filter(Boolean).join(' · ');
  return { title, description };
};
