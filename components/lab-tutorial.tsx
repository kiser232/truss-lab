"use client";

import { useEffect, useRef, useState } from "react";
import { coachLine } from "@/lib/failure-copy";
import type { Analysis, Model } from "@/lib/types";

const SEEN_KEY = "truss-lab-tutorial-seen";

type Step = {
  title: string;
  body: (verb: "클릭" | "터치") => string;
  targets: string[];
  done: (before: Model, after: Model) => boolean;
};

const STEPS: Step[] = [
  {
    title: "화면 둘러보기",
    body: () => "위쪽은 도구, 가운데는 그리는 판, 오른쪽은 부재력과 반력이 나오는 결과입니다. 휠이나 두 손가락으로 확대하고, 빈 곳을 끌면 판이 이동합니다.",
    targets: ["tools", "canvas", "results"],
    done: () => false,
  },
  {
    title: "절점 만들기",
    body: (verb) => `절점 버튼을 누른 뒤, 판의 빈 칸을 ${verb}하면 점이 생깁니다. 두 개 이상 찍어 주세요.`,
    targets: ["tool-node", "canvas"],
    done: (before, after) => after.nodes.length > before.nodes.length && after.nodes.length >= 2,
  },
  {
    title: "부재로 잇기",
    body: (verb) => `부재 버튼을 누르고, 이을 절점을 하나씩 ${verb}하세요. 세 점을 모두 이으면 삼각형이 됩니다.`,
    targets: ["tool-member", "canvas"],
    done: (before, after) => after.members.length > before.members.length && after.members.length >= 3,
  },
  {
    title: "지점 놓기",
    body: (verb) => `핀은 한 절점을 고정하고, 롤러는 한 방향으로 미끄러지게 합니다. 각 버튼을 누른 뒤 서로 다른 절점을 ${verb}하세요.`,
    targets: ["tool-pin", "tool-rollerY"],
    done: (before, after) => supportKey(after) !== supportKey(before) && hasPin(after) && hasRoller(after),
  },
  {
    title: "하중 넣기",
    body: (verb) => `하중 버튼을 누르면 가로·아래 칸이 나옵니다. 숫자를 확인한 뒤, 힘을 줄 절점을 ${verb}하세요. 아래 칸의 양수는 아래로 향합니다.`,
    targets: ["tool-load", "load-fields"],
    done: (before, after) => loadKey(after) !== loadKey(before) && after.loads.some((load) => Math.hypot(load.fx, load.fy, load.fz ?? 0) > 0.05),
  },
  {
    title: "결과 읽기",
    body: () => "오른쪽 숫자에서 양수는 인장, 부재가 당겨지는 힘입니다. 음수는 압축, 부재가 눌리는 힘입니다. 반력은 지점이 트러스를 받아 주는 힘입니다. 풀이 항목을 누르면 화살표가 나옵니다.",
    targets: ["results"],
    done: () => false,
  },
  {
    title: "만들었습니다",
    body: () => "삼각형 하나에 지점과 하중이 있으면 부재력을 읽을 수 있습니다. 재료를 바꾸거나 부재를 더 넣어 힘이 어떻게 나뉘는지 보세요.",
    targets: [],
    done: () => false,
  },
];

function supportKey(model: Model) {
  return model.supports.map((support) => `${support.nodeId}:${support.type}`).join("|");
}

function hasPin(model: Model) {
  return model.supports.some((support) => support.type === "pin" || support.type === "ball");
}

function hasRoller(model: Model) {
  return model.supports.some((support) => support.type === "rollerY" || support.type === "rollerX" || support.type === "slot");
}

function loadKey(model: Model) {
  return model.loads.map((load) => `${load.nodeId}:${load.fx}:${load.fy}`).join("|");
}

function useVerb() {
  const [verb, setVerb] = useState<"클릭" | "터치">("클릭");
  useEffect(() => {
    const media = window.matchMedia("(pointer: coarse)");
    const update = () => setVerb(media.matches || navigator.maxTouchPoints > 0 ? "터치" : "클릭");
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  return verb;
}

export function tutorialSeen() {
  return window.localStorage.getItem(SEEN_KEY) === "1";
}

export function markTutorialSeen() {
  window.localStorage.setItem(SEEN_KEY, "1");
}

export function EmptyCanvasHint() {
  const verb = useVerb();
  return (
    <>
      <p className="empty-canvas-hint">여기를 {verb}해 절점을 찍으세요. 먼저 위쪽 절점 버튼을 누르세요.</p>
      <style>{`
        .empty-canvas-hint {
          position: absolute;
          left: 50%;
          top: 46%;
          transform: translate(-50%, -50%);
          margin: 0;
          padding: 10px 14px;
          border-radius: 999px;
          background: rgba(255, 255, 255, 0.92);
          color: #5d6b80;
          font-weight: 800;
          pointer-events: none;
          text-align: center;
          z-index: 2;
        }
      `}</style>
    </>
  );
}

export function CoachNote({ model, analysis }: { model: Model; analysis: Analysis }) {
  const verb = useVerb();
  const text = coachLine(model, analysis, verb);
  if (!text) return null;
  return (
    <>
      <p className="coach-note">{text}</p>
      <style>{`
        .coach-note {
          margin: 8px 0 12px;
          padding: 10px 12px;
          border-radius: 12px;
          background: #fff7d6;
          color: #6b4e00;
          font-weight: 700;
          line-height: 1.5;
        }
      `}</style>
    </>
  );
}

export function LabTutorial({
  model,
  open,
  looked,
  onOpenChange,
  onExample,
}: {
  model: Model;
  open: boolean;
  looked: boolean;
  onOpenChange: (open: boolean) => void;
  onExample: () => void;
}) {
  const verb = useVerb();
  const [index, setIndex] = useState(0);
  const [marks, setMarks] = useState<{ index: number; rects: Array<{ left: number; top: number; width: number; height: number }> }>({ index: -1, rects: [] });
  const lookedAtStep = useRef(looked);
  const indexRef = useRef(index);
  const snap = useRef<{ index: number; model: Model }>({ index: -1, model });
  if (snap.current.index !== index) snap.current = { index, model };
  indexRef.current = index;
  const step = STEPS[index];

  useEffect(() => {
    lookedAtStep.current = looked;
  }, [index, open]);

  useEffect(() => {
    if (!open || index >= STEPS.length - 1) return;
    if (!STEPS[index].done(snap.current.model, model)) return;
    setIndex(index + 1);
  }, [model, open, index]);

  useEffect(() => {
    if (!open || index !== 5 || !looked || lookedAtStep.current) return;
    setIndex(6);
  }, [looked, open, index]);

  useEffect(() => {
    if (!open) return;
    const stepIndex = index;
    let frame = 0;
    function measure() {
      if (indexRef.current !== stepIndex) return;
      const next = STEPS[stepIndex].targets.flatMap((name) => Array.from(document.querySelectorAll(`[data-tour="${name}"]`))).map((node) => {
        const rect = node.getBoundingClientRect();
        return { left: rect.left - 6, top: rect.top - 6, width: rect.width + 12, height: rect.height + 12 };
      });
      setMarks({ index: stepIndex, rects: next });
    }
    measure();
    const onLayout = () => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(measure);
    };
    window.addEventListener("resize", onLayout);
    window.addEventListener("scroll", onLayout, true);
    const timer = window.setInterval(measure, 400);
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearInterval(timer);
      window.removeEventListener("resize", onLayout);
      window.removeEventListener("scroll", onLayout, true);
    };
  }, [open, index]);

  function close(remember: boolean) {
    if (remember) markTutorialSeen();
    onOpenChange(false);
  }

  if (!open) return null;
  const shown = marks.index === index ? marks.rects : [];
  const viewW = window.innerWidth;
  const viewH = window.innerHeight;
  return (
    <div className="tutorial-layer" role="dialog" aria-modal="false" aria-label="사용법">
      <svg className="tutorial-shade" width={viewW} height={viewH} aria-hidden>
        <defs>
          <mask id="tutorial-holes">
            <rect width={viewW} height={viewH} fill="white" />
            {shown.map((mark, markIndex) => (
              <rect key={markIndex} x={mark.left} y={mark.top} width={mark.width} height={mark.height} rx="14" fill="black" />
            ))}
          </mask>
        </defs>
        <rect width={viewW} height={viewH} fill="rgba(23,32,51,0.55)" mask="url(#tutorial-holes)" />
      </svg>
      {shown.map((mark, markIndex) => (
        <div key={`${index}-${markIndex}`} className="tutorial-ring" style={{ left: mark.left, top: mark.top, width: mark.width, height: mark.height }} />
      ))}
      <section className="tutorial-card">
        <p className="kicker">{index + 1}/{STEPS.length}</p>
        <h2>{step.title}</h2>
        <p>{step.body(verb)}</p>
        <div className="row-tools">
          <button type="button" className="ghost" onClick={() => setIndex((current) => Math.max(0, current - 1))} disabled={index === 0}>
            이전
          </button>
          <button type="button" className="ghost" onClick={() => setIndex((current) => Math.min(STEPS.length - 1, current + 1))}>
            다음
          </button>
          <button type="button" className="quiet-btn" onClick={() => close(true)}>
            건너뛰기
          </button>
          <button type="button" className="primary-btn" onClick={onExample}>
            연습용 예제
          </button>
          {index === STEPS.length - 1 ? (
            <button type="button" className="primary-btn" onClick={() => close(true)}>
              시작하기
            </button>
          ) : null}
        </div>
        {looked && index === 5 ? <p className="note">풀이 항목을 눌러 화살표도 확인해 보세요.</p> : null}
      </section>
      <style>{`
        .tutorial-layer { position: fixed; inset: 0; z-index: 60; pointer-events: none; }
        .tutorial-shade { position: fixed; inset: 0; pointer-events: none; }
        .tutorial-ring {
          position: fixed;
          border: 3px solid #ffe14a;
          border-radius: 16px;
          box-shadow: 0 0 18px #ffe14a;
          pointer-events: none;
          z-index: 61;
        }
        .tutorial-card {
          pointer-events: auto;
          z-index: 62;
          position: fixed;
          left: 16px;
          right: 16px;
          bottom: 16px;
          max-width: 720px;
          margin: 0 auto;
          background: white;
          border-radius: 18px;
          padding: 16px 18px;
          box-shadow: 0 18px 50px rgba(23, 32, 51, 0.18);
        }
        .tutorial-card h2 { margin: 4px 0 8px; font-size: 22px; letter-spacing: -0.04em; }
        .tutorial-card p { margin: 0 0 12px; line-height: 1.55; }
      `}</style>
    </div>
  );
}
