import { analyze, nodeLabel } from "./analyze";
import { signed } from "./format";
import { isSpaceModel } from "./space";
import type { Load, Model, Support, SupportType } from "./types";

export type Choice = { text: string; ok: boolean };

export type Ask =
  | { kind: "axial"; member: string }
  | { kind: "reaction"; nodeId: number; axis: "rx" | "ry" | "rz" }
  | { kind: "choice"; options: string[]; answer: number };

export const EXAM_BOOKS = [
  { id: "arch", title: "건축 절점법", file: "architecture.pdf" },
  { id: "civil", title: "토목·공무원", file: "civil.pdf" },
] as const;

export type ExamBookId = (typeof EXAM_BOOKS)[number]["id"];

export type Problem = {
  id: string;
  title: string;
  prompt: string;
  blurb: string;
  model: Model;
  ask: Ask;
  book?: ExamBookId;
  needles?: string[];
};

const tube = "tube";
const R3 = Math.sqrt(3);

function truss(
  nodes: [number, number, number][],
  pairs: [number, number][],
  supports: Support[],
  loads: Load[],
): Model {
  return {
    nodes: nodes.map(([id, x, y]) => ({ id, x, y })),
    members: pairs.map(([i, j], index) => ({ id: index + 1, i, j, materialId: tube })),
    supports,
    loads,
  };
}

const pin = (nodeId: number): Support => ({ nodeId, type: "pin" });
const roller = (nodeId: number): Support => ({ nodeId, type: "rollerY" });
const down = (nodeId: number, value: number, label: string): Load => ({ nodeId, fx: 0, fy: -value, label });

function choice(_name: string, options: string[], answer: number): Ask {
  return { kind: "choice", options, answer };
}

function axialText(value: number) {
  if (Math.abs(value) < 0.05) return "0";
  return `${signed(value)} ${value > 0 ? "인" : "압"}`;
}

function numericChoices(correct: number, textOf: (value: number) => string): Choice[] {
  const texts = new Map<string, boolean>();
  const add = (value: number, ok: boolean) => {
    const text = textOf(value);
    if (!texts.has(text)) texts.set(text, ok);
  };
  add(correct, true);
  const guesses = [0, -correct, Math.abs(correct) < 0.05 ? 16 : correct / 2, correct + (correct >= 0 ? 12 : -12)];
  for (const value of guesses) add(value, Math.abs(value - correct) < 0.2);
  let extra = 8;
  while (texts.size < 4) {
    add(correct + extra, false);
    extra += 6;
  }
  return [...texts.entries()].slice(0, 4).map(([text, ok]) => ({ text, ok }));
}

function mix(choices: Choice[], seed: string) {
  const weight = (text: string) => [...`${seed}:${text}`].reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return [...choices].sort((a, b) => weight(a.text) - weight(b.text) || a.text.localeCompare(b.text));
}

export function problemChoices(problem: Problem): Choice[] {
  if (problem.ask.kind === "choice") {
    const answer = problem.ask.answer;
    return problem.ask.options.map((text, index) => ({ text, ok: index === answer }));
  }
  const result = analyze(problem.model);
  const ask = problem.ask;
  if (ask.kind === "axial") {
    const found = result.forces.find((item) => item.name === ask.member);
    if (!found) return [{ text: "부재 없음", ok: false }];
    return mix(numericChoices(found.axial, axialText), problem.id);
  }
  const reaction = result.reactions.find((item) => item.nodeId === ask.nodeId);
  const value = reaction?.[ask.axis] ?? 0;
  return mix(numericChoices(value, signed), problem.id);
}

export function correctText(problem: Problem) {
  return problemChoices(problem).find((choice) => choice.ok)?.text ?? "";
}

/** 자유단, 30° 사재, 수평재, 수직하중. 사재 축력은 하중의 2배 인장. */
export function joint30Model(load: number): Model {
  return truss(
    [
      [1, 0, 0],
      [2, R3, 1],
      [3, 2, 0],
    ],
    [[1, 2], [1, 3]],
    [pin(2), pin(3)],
    [down(1, load, `${load}kN`)],
  );
}

/** 한 절점 아래에 모인 두 부재. angle은 연직선에서 잰 각. */
export function hangingPairModel(angleAB: number, angleBC: number, load: number): Model {
  const ab = (angleAB * Math.PI) / 180;
  const bc = (angleBC * Math.PI) / 180;
  return truss(
    [
      [1, -Math.sin(ab), 1 - Math.cos(ab)],
      [2, 0, 1],
      [3, -Math.sin(bc), 1 - Math.cos(bc)],
    ],
    [[1, 2], [2, 3]],
    [pin(1), pin(3)],
    [down(2, load, `${load}kN`)],
  );
}

const pratt = truss(
  [
    [1, 0, 0], [2, 3, 0], [3, 6, 0], [4, 9, 0], [5, 12, 0],
    [6, 3, 4], [7, 6, 4], [8, 9, 4],
  ],
  [[1, 2], [2, 3], [3, 4], [4, 5], [6, 7], [7, 8], [2, 6], [3, 7], [4, 8], [1, 6], [2, 7], [7, 4], [8, 5]],
  [pin(1), roller(5)],
  [down(6, 20, "20kN"), down(7, 40, "40kN"), down(8, 20, "20kN")],
);

const roof = truss(
  [[1, 0, 0], [2, 6, 0], [3, 3, 4]],
  [[1, 3], [2, 3], [1, 2]],
  [pin(1), roller(2)],
  [down(3, 160, "160kN")],
);

const vee = truss(
  [[1, 0, 0], [2, 4, 0], [3, 2, 2 / R3], [4, 2, 0]],
  [[1, 4], [4, 2], [1, 3], [3, 2], [4, 3]],
  [pin(1), roller(2)],
  [down(4, 5, "5kN")],
);

const triangle = truss(
  [[1, 0, 0], [2, 4, 0], [3, 2, 2 * R3]],
  [[1, 2], [2, 3], [3, 1]],
  [pin(1), roller(2)],
  [{ nodeId: 3, fx: 10, fy: 0, label: "10kN" }],
);

const loadedJoint = truss(
  [[1, R3 / 2, 0.5], [2, 0, 0], [3, 1, 0]],
  [[1, 2], [2, 3]],
  [pin(1), pin(3)],
  [down(2, 2, "2kN")],
);

const brace = truss(
  [[1, 0, 0], [2, 1, 0], [3, R3 / 2, -0.5]],
  [[1, 2], [1, 3]],
  [pin(2), pin(3)],
  [down(1, 20, "20kN")],
);

const king = truss(
  [[1, 0, 0], [2, 4, 0], [3, 2, 2], [4, 2, 0], [5, 1, 1], [6, 3, 1]],
  [[1, 5], [5, 3], [3, 6], [6, 2], [1, 4], [4, 2], [3, 4], [5, 4], [6, 4]],
  [pin(1), roller(2)],
  [down(3, 10, "P")],
);

const story = truss(
  [[1, 0, 0], [2, 2, 0], [3, 0, 2], [4, 2, 2]],
  [[1, 3], [3, 4], [4, 2], [4, 1]],
  [pin(1), pin(2)],
  [{ nodeId: 3, fx: 6, fy: 0, label: "6kN" }],
);

const span8 = truss(
  [[1, 0, 0], [2, 6, 0], [3, 3, 4]],
  [[1, 3], [1, 2], [2, 3]],
  [pin(1), roller(2)],
  [down(3, 8, "8kN")],
);

const span10 = truss(
  [[1, 0, 0], [2, 6, 0], [3, 3, 4]],
  [[1, 3], [1, 2], [2, 3]],
  [pin(1), roller(2)],
  [down(3, 10, "10kN")],
);

const wall = truss(
  [[1, 0, 0], [2, 4, 0], [3, 0, 4]],
  [[1, 2], [2, 3], [1, 3]],
  [pin(1), roller(2)],
  [{ nodeId: 3, fx: 10, fy: 0, label: "10kN" }],
);

const hanger = truss(
  [[1, 0, 0], [2, 4, 0], [3, 2, 2 / R3], [4, 2, 0]],
  [[1, 4], [4, 2], [1, 3], [3, 2], [3, 4]],
  [pin(1), roller(2)],
  [down(4, 10, "10t")],
);

export const EXAMS: Problem[] = [
  {
    id: "2021-a",
    book: "arch",
    title: "a부재",
    blurb: "2010년 3월 7일 52번. a부재는 계산기의 FG. 패널 3m, 높이 4m.",
    prompt: "a부재의 부재력은 얼마인가? 계산기에서는 FG.",
    model: pratt,
    needles: ["a부재의 부재력은 얼마인가"],
    ask: choice("a", ["20kN(인장)", "30kN(압축)", "40kN(인장)", "60kN(압축)"], 1),
  },
  {
    id: "2024-n",
    book: "arch",
    title: "N1 · N2",
    blurb: "2012년 5월 20일 58번. N1은 30°인 AC, N2는 수평인 AB.",
    prompt: "N1, N2의 절댓값. N1은 AC, N2는 AB.",
    model: truss(
      [[1, 0, 0], [2, R3, 0], [3, R3, 1]],
      [[1, 3], [1, 2]],
      [pin(2), pin(3)],
      [down(1, 1, "1kN")],
    ),
    needles: ["2012년 5월 20일", "N1, N2 부재력"],
    ask: choice("n", ["N1 = 2kN, N2 = 1.73kN", "N1 = 1kN, N2 = 0.866kN", "N1 = 1.5kN, N2 = 1kN", "N1 = 1kN, N2 = 1.732kN"], 0),
  },
  {
    id: "arch-ac100",
    book: "arch",
    title: "AC −100kN",
    blurb: "2014년 8월 17일 47번. 대칭, 높이 4m, 밑변 6m, 꼭대기 160kN.",
    prompt: "AC부재의 부재력은?",
    model: roof,
    needles: ["2014년 8월 17일"],
    ask: choice("ac", ["+80kN", "−80kN", "+100kN", "−100kN"], 3),
  },
  {
    id: "arch-ab40",
    book: "arch",
    title: "AB +40kN",
    blurb: "2015년 5월 31일 42번. 자유단 A, AB는 30°, AC는 수평, 하중 20kN.",
    prompt: "AB부재 부재력의 크기는? AB는 30°, AC는 수평.",
    model: joint30Model(20),
    needles: ["2015년 5월 31일 42번", "자유단 A에는 하중 20kN"],
    ask: choice("ab", ["+20kN", "−20kN", "+40kN", "−40kN"], 2),
  },
  {
    id: "arch-ac5",
    book: "arch",
    title: "AC 5kN 압축",
    blurb: "2015년 8월 16일 45번. 하현재 중앙 5kN, 사재는 수평과 30°.",
    prompt: "AC의 부재력은? AC와 BC는 30° 사재.",
    model: vee,
    needles: ["하중 5kN이 걸린 하현 중앙"],
    ask: choice("ac5", ["5kN(인장)", "5kN(압축)", "10kN(인장)", "10kN(압축)"], 1),
  },
  {
    id: "arch-ab4",
    book: "arch",
    title: "AB +4kN",
    blurb: "2017년 3월 5일 48번. 절점 B의 하중 2kN, AB는 수평과 30°.",
    prompt: "AB 부재의 부재력은?",
    model: loadedJoint,
    needles: ["AB(수평과 30°)"],
    ask: choice("ab4", ["−2kN", "+2kN", "−4kN", "+4kN"], 3),
  },
  {
    id: "arch-c40",
    book: "arch",
    title: "부재 C 40kN",
    blurb: "2018년 3월 4일 47번. 하중 20kN, 부재 C는 연직선과 60°. 계산기에서는 AC.",
    prompt: "부재 C에 작용하는 압축력은? C는 AC.",
    model: brace,
    needles: ["부재 C에 작용하는 압축력"],
    ask: choice("c", ["10kN", "20kN", "30kN", "40kN"], 3),
  },
  {
    id: "arch-ab5",
    book: "arch",
    title: "정삼각형 AB",
    blurb: "2019년 4월 27일 55번. 한 변 4m. 꼭대기 하중 10kN은 수평.",
    prompt: "정삼각형 트러스에서 AB부재의 부재력은?",
    model: triangle,
    needles: ["정삼각형 트러스에서 AB부재"],
    ask: choice("tri", ["압축 10kN", "압축 5kN", "인장 10kN", "인장 5kN"], 3),
  },
  {
    id: "arch-king",
    book: "arch",
    title: "왕대공",
    blurb: "2005년 5월 29일 57번. C에 P. 영부재는 ED, FD, CD.",
    prompt: "왕대공 트러스에서 응력이 생기지 않는 부재는 몇 개인가?",
    model: king,
    needles: ["왕대공 트러스"],
    ask: choice("king", ["0", "1개", "2개", "3개"], 3),
  },
  {
    id: "arch-d",
    book: "arch",
    title: "D부재",
    blurb: "2018년 4월 28일 59번. 왼쪽 위 수평하중 6kN. D는 45° 사재 AD.",
    prompt: "D부재의 응력은? D는 AD.",
    model: story,
    needles: ["D부재의 응력"],
    ask: choice("d", ["3kN", "3√2kN", "6kN", "6√2kN"], 3),
  },
  {
    id: "civil-ab",
    book: "civil",
    title: "AB 3.75tf",
    blurb: "2015년 5월 31일 4번. 대칭, AC는 3:4:5, 꼭대기 하중 10.",
    prompt: "부재 AB의 부재력은?",
    model: span10,
    needles: ["3.75tf (인장)"],
    ask: choice("ab375", ["3.25tf (인장)", "3.75tf (인장)", "4.25tf (인장)", "4.75tf (인장)"], 1),
  },
  {
    id: "civil-ab5",
    book: "civil",
    title: "A 압축, B 인장",
    blurb: "2007년 4월 14일 14번. 대칭, 하중 8kN. A는 AC, B는 AB.",
    prompt: "부재 A, B의 부재력은? A는 AC, B는 AB.",
    model: span8,
    needles: ["부재 A, B의 부재력"],
    ask: choice("pair", ["5 (압축), 3 (인장)", "5 (인장), 3 (압축)", "3 (압축), 5 (인장)", "3 (인장), 5 (압축)"], 0),
  },
  {
    id: "civil-fab",
    book: "civil",
    title: "FAB, FBC",
    blurb: "2020년 7월 11일 13번. B의 30kN. AB는 연직선과 60°, BC는 30°.",
    prompt: "FAB와 FBC의 크기는?",
    model: hangingPairModel(60, 30, 30),
    needles: ["FAB와 FBC"],
    ask: choice("fab", ["30, 30√3", "30, 30", "60, 60√3", "60, 60"], 0),
  },
  {
    id: "civil-bc",
    book: "civil",
    title: "BC 압축",
    blurb: "2019년 2월 23일 9번. C의 수평 10kN, BC는 45°, 경간 4m.",
    prompt: "부재 BC에 걸리는 힘 FBC는?",
    model: wall,
    needles: ["부재 BC에 걸리는 힘"],
    ask: choice("bc", ["10√2 (인장력)", "10√2 (압축력)", "10/√2 (인장력)", "10/√2 (압축력)"], 1),
  },
  {
    id: "civil-cd",
    book: "civil",
    title: "CD 인장",
    blurb: "2017년 3월 5일 5번. 하현재 중앙에 10t, CD는 연직.",
    prompt: "CD 부재가 받는 부재응력은?",
    model: hanger,
    needles: ["CD 부재가 받는 부재응력"],
    ask: choice("cd", ["6.7t (인장)", "8.3t (압축)", "10t (인장)", "10t (압축)"], 2),
  },
];

export function examModel(id: string): Model | null {
  const problem = EXAMS.find((item) => item.id === id);
  if (!problem || problem.model.nodes.length < 2) return null;
  return problem.model;
}

export function examsFor(book: ExamBookId) {
  return EXAMS.filter((problem) => problem.book === book);
}

export function matchExamText(text: string) {
  const flat = text.replace(/\s+/g, "");
  return EXAMS.filter((problem) => problem.needles?.some((needle) => flat.includes(needle.replace(/\s+/g, ""))));
}

export function memberOptions(model: Model) {
  const result = analyze(model);
  return result.forces.map((force) => force.name);
}

function reactionAxes(type: SupportType, space: boolean): Array<"rx" | "ry" | "rz"> {
  if (space) {
    if (type === "ball" || type === "pin") return ["rx", "ry", "rz"];
    if (type === "slot") return ["ry", "rz"];
    if (type === "rollerX") return ["rx"];
    return ["ry"];
  }
  if (type === "rollerX") return ["rx"];
  if (type === "rollerY") return ["ry"];
  return ["rx", "ry"];
}

export function reactionOptions(model: Model) {
  const space = isSpaceModel(model);
  return model.supports.flatMap((support) => {
    const letter = nodeLabel(model.nodes, support.nodeId);
    return reactionAxes(support.type, space).map((axis) => ({
      nodeId: support.nodeId,
      axis,
      label: `${letter}${axis === "rx" ? "x" : axis === "ry" ? "y" : "z"}`,
    }));
  });
}
