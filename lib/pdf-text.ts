type Cmap = Map<string, string>;

function blocks(text: string, start: string, end: string) {
  const found: string[] = [];
  let cursor = 0;
  while (cursor < text.length) {
    const from = text.indexOf(start, cursor);
    if (from < 0) break;
    const to = text.indexOf(end, from + start.length);
    if (to < 0) break;
    found.push(text.slice(from + start.length, to));
    cursor = to + end.length;
  }
  return found;
}

function hexToText(hex: string) {
  const clean = hex.replace(/\s+/g, "");
  if (clean.length === 0 || clean.length % 2 !== 0) return "";
  const width = clean.length % 4 === 0 ? 4 : 2;
  let text = "";
  for (let index = 0; index < clean.length; index += width) {
    const code = Number.parseInt(clean.slice(index, index + width), 16);
    if (Number.isFinite(code)) text += String.fromCharCode(code);
  }
  return text;
}

function parseCmap(source: string): Cmap {
  const map: Cmap = new Map();
  const pair = /<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g;
  for (const block of blocks(source, "beginbfchar", "endbfchar")) {
    pair.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = pair.exec(block))) map.set(match[1].toUpperCase(), hexToText(match[2]));
  }
  const range = /<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g;
  for (const block of blocks(source, "beginbfrange", "endbfrange")) {
    range.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = range.exec(block))) {
      const start = Number.parseInt(match[1], 16);
      const end = Number.parseInt(match[2], 16);
      let dest = Number.parseInt(match[3], 16);
      const width = match[1].length;
      const span = Math.min(end - start, 512);
      for (let step = 0; step <= span; step += 1) {
        map.set((start + step).toString(16).toUpperCase().padStart(width, "0"), String.fromCharCode(dest));
        dest += 1;
      }
    }
  }
  return map;
}

function unescapePdf(body: string) {
  let text = "";
  for (let index = 0; index < body.length; index += 1) {
    const char = body[index];
    if (char !== "\\") {
      text += char;
      continue;
    }
    const next = body[index + 1];
    if (next === "n") text += "\n";
    else if (next === "r") text += "\r";
    else if (next === "t") text += "\t";
    else if (next === "(" || next === ")" || next === "\\") text += next;
    else if (next !== undefined && next >= "0" && next <= "7") {
      let octal = next;
      let used = 1;
      while (used < 3) {
        const digit = body[index + 1 + used];
        if (digit === undefined || digit < "0" || digit > "7") break;
        octal += digit;
        used += 1;
      }
      text += String.fromCharCode(Number.parseInt(octal, 8));
      index += used;
      continue;
    } else if (next) text += next;
    index += 1;
  }
  return text;
}

function decodeHex(hex: string, cmap: Cmap) {
  const clean = hex.replace(/\s+/g, "").toUpperCase();
  if (cmap.size === 0) return hexToText(clean);
  const width = [...cmap.keys()].reduce((best, key) => Math.max(best, key.length), 2);
  let text = "";
  for (let index = 0; index + width <= clean.length; index += width) {
    text += cmap.get(clean.slice(index, index + width)) ?? "";
  }
  return text || hexToText(clean);
}

function hangulCount(text: string) {
  return text.match(/[가-힣]/g)?.length ?? 0;
}

function stringsIn(content: string, cmap: Cmap) {
  let text = "";
  for (let index = 0; index < content.length; index += 1) {
    const char = content[index];
    if (char === "(") {
      let depth = 1;
      let body = "";
      index += 1;
      while (index < content.length && depth > 0) {
        const next = content[index];
        if (next === "\\" ) {
          body += next + (content[index + 1] ?? "");
          index += 2;
          continue;
        }
        if (next === "(") depth += 1;
        if (next === ")") {
          depth -= 1;
          if (depth === 0) break;
        }
        body += next;
        index += 1;
      }
      const plain = unescapePdf(body);
      text += hangulCount(plain) > 0 ? plain : decodeHex([...plain].map((item) => item.charCodeAt(0).toString(16).padStart(2, "0")).join(""), cmap) || plain;
      text += " ";
      continue;
    }
    if (char === "<" && content[index + 1] !== "<") {
      const end = content.indexOf(">", index + 1);
      if (end < 0) break;
      text += `${decodeHex(content.slice(index + 1, end), cmap)} `;
      index = end;
    }
  }
  return text;
}

async function inflate(data: Uint8Array) {
  const cuts = [0, 1, 2];
  for (const cut of cuts) {
    if (data.length - cut < 2) continue;
    const slice = cut === 0 ? data : data.subarray(0, data.length - cut);
    try {
      const stream = new Blob([slice as BlobPart]).stream().pipeThrough(new DecompressionStream("deflate"));
      return new Uint8Array(await new Response(stream).arrayBuffer());
    } catch {
      continue;
    }
  }
  return null;
}

export async function pdfPlainText(data: ArrayBuffer) {
  const bytes = new Uint8Array(data);
  const latin = new TextDecoder("latin1").decode(bytes);
  const decoded: string[] = [];
  let cursor = 0;
  while (cursor < latin.length) {
    const dictAt = latin.indexOf("FlateDecode", cursor);
    if (dictAt < 0) break;
    const streamAt = latin.indexOf("stream", dictAt);
    if (streamAt < 0 || streamAt - dictAt > 400) {
      cursor = dictAt + 11;
      continue;
    }
    let dataAt = streamAt + 6;
    if (latin[dataAt] === "\r") dataAt += 1;
    if (latin[dataAt] === "\n") dataAt += 1;
    const end = latin.indexOf("endstream", dataAt);
    if (end < 0) break;
    const inflated = await inflate(bytes.subarray(dataAt, end));
    if (inflated) decoded.push(new TextDecoder("latin1").decode(inflated));
    cursor = end + 9;
  }
  const cmaps = decoded.map(parseCmap).filter((map) => map.size > 0);
  const usable = cmaps.length > 0 ? cmaps : [new Map<string, string>()];
  let best = "";
  for (const source of decoded) {
    if (!source.includes("Tj") && !source.includes("TJ")) continue;
    let chosen = "";
    for (const cmap of usable) {
      const text = stringsIn(source, cmap);
      if (hangulCount(text) > hangulCount(chosen)) chosen = text;
    }
    best += `\n${chosen}`;
  }
  return best;
}
