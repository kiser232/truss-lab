import { hangingPairModel, joint30Model, matchExamText, type Problem } from "./exams";
import { pdfPlainText } from "./pdf-text";
import type { Model } from "./types";

function flatText(text: string) {
  return text.replace(/\s+/g, "");
}

function oneLoad(flat: string) {
  const match = flat.match(/(\d+(?:\.\d+)?)kN/);
  if (!match) return null;
  const value = Number(match[1]);
  if (!Number.isFinite(value) || value <= 0 || value > 500) return null;
  return value;
}

/** 그림 없이 글로만 형상이 정해지는 절점만 트러스로 만든다. */
export function trussFromProblemText(text: string): Model | null {
  const flat = flatText(text);
  if (flat.length < 20 || flat.length > 4000) return null;
  const angles = [...flat.matchAll(/연직선과(\d+)°/g)].map((item) => Number(item[1]));
  if (angles.length >= 2 && flat.includes("부재")) {
    const load = oneLoad(flat);
    if (load) return hangingPairModel(angles[0], angles[1], load);
  }
  if ((flat.includes("sin30") || flat.includes("30°")) && flat.includes("수평") && (flat.includes("자유단") || flat.includes("절점"))) {
    const load = oneLoad(flat);
    if (load) return joint30Model(load);
  }
  return null;
}

export async function readProblemPdf(data: ArrayBuffer): Promise<{ problems: Problem[]; built: Model | null; note: string }> {
  let text = "";
  try {
    text = await pdfPlainText(data);
  } catch {
    text = "";
  }
  const problems = matchExamText(text);
  if (problems.length > 0) {
    return {
      problems,
      built: null,
      note: `PDF 글에서 ${problems.length}문제를 찾아 그 트러스를 계산기에 그렸습니다.`,
    };
  }
  const built = trussFromProblemText(text);
  if (built) {
    return {
      problems: [],
      built,
      note: "글에 적힌 각도와 하중으로 트러스를 그렸습니다. 그림과 다르면 계산기에서 고치세요.",
    };
  }
  return {
    problems: [],
    built: null,
    note: "이 PDF에서는 부재 위치까지 읽지 못했습니다. 그림만 있는 문제는 계산기에 옮겨 그려 주세요.",
  };
}
