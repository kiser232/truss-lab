"use client";

import { useState } from "react";
import Link from "next/link";

type SymbolLine = { mark: string; text: string };

type Step = {
  n: string;
  title: string;
  body: string;
  symbols?: SymbolLine[];
  more: string[];
  action?: boolean;
};

const STEPS: Step[] = [
  {
    n: "1",
    title: "축력만",
    body: "핀 절점. 휨 없음. 당기면 +, 누르면 −.",
    symbols: [
      { mark: "핀", text: "부재 끝이 자유롭게 회전하는 연결입니다. 모멘트를 다음 부재로 넘기지 않습니다." },
      { mark: "휨", text: "하중이 절점에만 있으면 부재는 휘지 않습니다. 길이 방향으로만 힘을 받고, 그 힘이 축력입니다." },
      { mark: "+", text: "인장입니다. 부재가 절점을 끌어당기고, 절점은 부재를 밖으로 당깁니다." },
      { mark: "−", text: "압축입니다. 부재가 절점을 밀어내고, 절점은 부재를 안으로 밉니다." },
    ],
    more: ["계산기의 양수가 인장, 음수가 압축입니다. 0이면 그 절점의 힘으로는 부재가 불리지 않습니다."],
  },
  {
    n: "2",
    title: "정정",
    body: "m + r = 2j 이면 절점법으로 하나가 정해집니다.",
    symbols: [
      { mark: "m", text: "부재의 수입니다. 부재마다 축력이 하나씩이라, 구하려는 값에 부재 수만큼 들어갑니다." },
      { mark: "r", text: "지점이 막는 방향의 수입니다. 핀은 가로와 세로를 막아 2, 롤러는 한 방향만 막아 1입니다. 핀 하나와 롤러 하나면 r = 3입니다." },
      { mark: "j", text: "절점의 수입니다." },
      { mark: "2j", text: "평면에서는 절점마다 가로 힘의 합 ΣFx = 0, 세로 힘의 합 ΣFy = 0, 두 식을 세웁니다. 식의 수는 절점 수의 두 배입니다." },
    ],
    more: [
      "왼쪽 m + r은 미지수의 수이고, 오른쪽 2j는 식의 수입니다. 둘이 같으면 정정입니다. 절점법만으로 답이 하나로 정해집니다.",
      "미지수가 더 많으면 부정정입니다. 재료가 늘어나는 정도 EA로 힘을 나눕니다. 식이 더 많으면 불안정입니다. 형태가 유지되지 않습니다.",
      "개수가 맞아도 부재가 삼각형을 이루지 않거나 한 직선 위에만 모이면, 계산기는 불안정으로 봅니다.",
    ],
  },
  {
    n: "3",
    title: "순서",
    body: "전체 ΣF, ΣM으로 반력. 그다음 미지 부재가 2개 이하인 절점.",
    symbols: [
      { mark: "ΣF", text: "힘의 합입니다. 가로 ΣFx = 0, 세로 ΣFy = 0이면 구조 전체가 옆으로도 위아래로도 움직이지 않습니다." },
      { mark: "ΣM", text: "한 점을 기준으로 한 돌림힘의 합입니다. 0이면 그 점을 중심으로 돌지 않습니다. 한 지점의 반력만 남기고 싶을 때 그 지점을 기준으로 잡습니다." },
      { mark: "반력", text: "지점이 구조물을 밀어 올리는 힘입니다. 핀은 가로·세로, 롤러는 막힌 방향 하나입니다." },
    ],
    more: [
      "반력을 먼저 구한 뒤 절점으로 갑니다. 절점의 식은 가로·세로 두 개라, 아직 모르는 부재가 두 개 이하면 그 절점에서 축력이 풀립니다.",
      "계산기에서 풀이 단계를 누르면 그 절점만 켜집니다.",
    ],
  },
  {
    n: "4",
    title: "자재",
    body: "케이블은 압 0. 부호가 바뀌면 양쪽 허용이 있는 재료.",
    symbols: [
      { mark: "압 0", text: "케이블의 압축 허용이 0입니다. 당기는 힘만 받고, 누르면 파괴로 봅니다." },
      { mark: "허용", text: "그 재료가 버티는 축력의 한계입니다. 인장 허용과 압축 허용이 따로 있습니다." },
      { mark: "부호", text: "같은 트러스 안에서 부재마다 인장과 압축이 갈립니다. 부호가 바뀌는 자리에는 양쪽 허용이 있는 재료를 씁니다." },
    ],
    more: ["비용은 부재 길이(m)에 미터당 비용을 곱한 값입니다. 길고 비싼 재료일수록 커집니다."],
  },
  {
    n: "5",
    title: "숫자",
    body: "한 칸 1m. 힘의 단위는 N. 허용을 넘으면 파괴.",
    symbols: [
      { mark: "1m", text: "계산기 격자 한 칸이 1미터입니다. 부재 길이와 모멘트의 팔 길이가 이 칸으로 정해집니다." },
      { mark: "N", text: "뉴턴, 힘의 단위입니다. 기출의 kN을 그 숫자 그대로 넣으면 축력도 같은 단위로 나옵니다." },
      { mark: "파괴", text: "축력의 크기가 그 재료의 허용보다 크면 부재가 끊긴 것으로 표시합니다. 인장을 넘었는지, 압축을 넘었는지는 부호로 갈립니다." },
    ],
    more: ["허용 대비 몇 배인지는 결과의 막대로 볼 수 있습니다. 1을 넘으면 파괴입니다."],
  },
  {
    n: "우클릭",
    title: "자재 고르기",
    body: "부재를 잇는 도중 우클릭. 비용은 길이 × /m.",
    symbols: [
      { mark: "우클릭", text: "부재 도구로 두 절점을 잇는 도중, 그 부재 위에서 오른쪽 단추를 누르면 재료 목록이 열립니다." },
      { mark: "/m", text: "미터당 비용입니다. 부재 길이에 이 값을 곱하면 그 부재의 비용이 됩니다." },
    ],
    more: ["재료를 바꾸면 허용이 바뀌고, 같은 축력이라도 파괴인지 아닌지가 달라집니다."],
    action: true,
  },
];

export function GuideSteps() {
  const [open, setOpen] = useState<Record<string, boolean>>({});

  return (
    <div className="doc-grid">
      {STEPS.map((step) => {
        const shown = open[step.n] === true;
        return (
          <article key={step.n} className="doc-card">
            <span className="badge">{step.n}</span>
            <h3>{step.title}</h3>
            <p>{step.body}</p>
            <button
              type="button"
              className="quiet-btn"
              style={{ marginTop: 12 }}
              aria-expanded={shown}
              onClick={() => setOpen((prev) => ({ ...prev, [step.n]: !shown }))}
            >
              {shown ? "접기" : "자세히 보기"}
            </button>
            {shown ? (
              <div className="guide-more">
                {step.symbols ? (
                  <dl className="guide-symbol">
                    {step.symbols.map((line) => (
                      <div key={line.mark}>
                        <dt>{line.mark}</dt>
                        <dd>{line.text}</dd>
                      </div>
                    ))}
                  </dl>
                ) : null}
                {step.more.map((line) => (
                  <p key={line}>{line}</p>
                ))}
              </div>
            ) : null}
            {step.action ? (
              <p style={{ marginTop: 10 }}>
                <Link href="/lab" className="cta primary" style={{ display: "inline-flex", width: "auto" }}>
                  계산기로
                </Link>
              </p>
            ) : null}
          </article>
        );
      })}
    </div>
  );
}
