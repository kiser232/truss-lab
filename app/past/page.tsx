"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ExamDesk } from "@/components/exam-desk";
import { SpaceBoard } from "@/components/space-board";
import { TrussBoard } from "@/components/truss-board";
import { Workspace } from "@/components/workspace";
import { analyze } from "@/lib/analyze";
import { EXAM_BOOKS, examsFor, type ExamBookId, type Problem } from "@/lib/exams";
import { LAB_MATERIALS } from "@/lib/materials";
import type { Model } from "@/lib/types";
import { asset } from "@/lib/asset";
import { loadFile, removeFile, removeMade, saveFile, saveMade, useMade, type MadeProblem } from "@/lib/memory";
import { readProblemPdf } from "@/lib/pdf-truss";
import { isSpaceModel } from "@/lib/space";

function asProblem(made: MadeProblem): Problem {
  return {
    id: made.id,
    title: "내가 낸 문제",
    prompt: made.prompt,
    blurb: "계산기에 저장한 배치",
    model: made.model,
    ask: made.ask,
  };
}

function useObjectUrl(key: string, tick: number) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let objectUrl = "";
    let alive = true;
    loadFile(key)
      .then((blob) => {
        if (!alive || !blob) {
          if (alive) setUrl(null);
          return;
        }
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      })
      .catch(() => setUrl(null));
    return () => {
      alive = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [key, tick]);
  return url;
}

function useBundledPdf(file: string) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    const path = asset(`/exams/${file}`);
    let alive = true;
    fetch(path, { method: "HEAD" })
      .then((res) => {
        if (!alive) return;
        const type = res.headers.get("content-type") ?? "";
        setUrl(res.ok && !type.includes("text/html") ? path : null);
      })
      .catch(() => {
        if (alive) setUrl(null);
      });
    return () => {
      alive = false;
    };
  }, [file]);
  return url;
}

export default function PastPage() {
  const [book, setBook] = useState<ExamBookId>("arch");
  const [mine, setMine] = useState(false);
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<string[] | null>(null);
  const [extra, setExtra] = useState<Problem | null>(null);
  const [notice, setNotice] = useState("");
  const made = useMade();
  const [tick, setTick] = useState(0);
  const currentBook = EXAM_BOOKS.find((item) => item.id === book) ?? EXAM_BOOKS[0];
  const uploaded = useObjectUrl(`pdf-${book}`, tick);
  const bundled = useBundledPdf(currentBook.file);
  const pdfUrl = uploaded ?? bundled;
  const problems = examsFor(book).filter((problem) => !picked || picked.includes(problem.id));
  const listed = extra ? [extra, ...problems] : problems;
  const current = mine ? (made[index] ? asProblem(made[index]) : null) : listed[index] ?? listed[0];

  useEffect(() => {
    for (const year of [2019, 2020, 2021, 2022, 2023, 2024]) void removeFile(`pdf-${year}`);
  }, []);

  function openBook(next: ExamBookId) {
    setBook(next);
    setMine(false);
    setIndex(0);
    setPicked(null);
    setExtra(null);
    setNotice("");
  }

  return (
    <main className="work">
      <p className="kicker">ARCHIVE</p>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "end", flexWrap: "wrap" }}>
        <h1 style={{ margin: "4px 0 8px", fontSize: 28, letterSpacing: "-0.04em" }}>기출 원본</h1>
        <Link href="/quiz#wrongs" className="ghost" style={{ borderRadius: 10, padding: "8px 12px" }}>
          오답노트
        </Link>
      </div>
      <p className="note" style={{ marginTop: 0 }}>
        왼쪽이 절점법 기출 원본입니다. 해설만으로 형상이 정해지는 트러스는 오른쪽 계산기에 그려 두었습니다. PDF를 올리면 글에서 같은 문제를 찾아 그 트러스를 엽니다.
      </p>
      <div className="row-tools" style={{ marginBottom: 12 }}>
        {EXAM_BOOKS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`stage-chip ${book === item.id && !mine ? "on" : ""}`}
            onClick={() => openBook(item.id)}
          >
            {item.title}
          </button>
        ))}
        <button type="button" className={`stage-chip ${mine ? "on" : ""}`} onClick={() => { setMine(true); setIndex(0); }}>
          내가 낸 문제 {made.length ? made.length : ""}
        </button>
      </div>
      {notice ? <p className="note">{notice}</p> : null}

      {mine ? (
        made.length === 0 || !current ? (
          <div className="panel" style={{ padding: 18 }}>
            <p className="note" style={{ margin: 0 }}>
              오른쪽 계산기를 고친 뒤 “문제로 저장”을 누르면 여기에 쌓입니다.
            </p>
          </div>
        ) : (
          <div>
            <div className="row-tools" style={{ marginBottom: 10 }}>
              {made.map((problem, problemIndex) => (
                <button key={problem.id} type="button" className={`stage-chip ${index === problemIndex ? "on" : ""}`} onClick={() => setIndex(problemIndex)}>
                  {problemIndex + 1}
                </button>
              ))}
              <button
                type="button"
                className="quiet-btn"
                onClick={() => {
                  removeMade(current.id);
                  setIndex(0);
                  setTick((n) => n + 1);
                }}
              >
                이 문제 삭제
              </button>
            </div>
            <ExamDesk key={current.id} problem={current} source="내가 낸 문제" onGraded={() => setTick((n) => n + 1)} />
          </div>
        )
      ) : (
        <div className="exam-split">
          <section className="exam-source">
            <div className="row-tools">
              <label className="primary-btn" style={{ cursor: "pointer" }}>
                문제 PDF 올리기
                <input
                  type="file"
                  accept="application/pdf"
                  hidden
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = "";
                    if (!file) return;
                    void file.arrayBuffer().then(async (data) => {
                      await saveFile(`pdf-${book}`, file);
                      const read = await readProblemPdf(data);
                      setNotice(read.note);
                      setMine(false);
                      if (read.problems.length > 0) {
                        const nextBook = read.problems[0].book ?? book;
                        setBook(nextBook);
                        setPicked(read.problems.map((problem) => problem.id));
                        setExtra(null);
                        setIndex(0);
                      } else if (read.built) {
                        setPicked(null);
                        setExtra({
                          id: "pdf-built",
                          title: "PDF에서 읽은 트러스",
                          prompt: "올린 PDF의 글에 적힌 각도와 하중으로 그렸습니다. AB의 축력은?",
                          blurb: "그림과 다르면 계산기에서 고치세요.",
                          model: read.built,
                          ask: { kind: "axial", member: "AB" },
                        });
                        setIndex(0);
                      } else {
                        setPicked(null);
                        setExtra(null);
                      }
                      setTick((n) => n + 1);
                    });
                  }}
                />
              </label>
              {uploaded ? (
                <button type="button" className="quiet-btn" onClick={() => void removeFile(`pdf-${book}`).then(() => { setPicked(null); setExtra(null); setNotice(""); setTick((n) => n + 1); })}>
                  PDF 빼기
                </button>
              ) : null}
            </div>
            {pdfUrl ? (
              <iframe className="pdf-frame" title={`${currentBook.title} 원본`} src={pdfUrl} />
            ) : (
              <div className="panel" style={{ padding: 14 }}>
                <p className="note" style={{ marginTop: 0 }}>
                  원본 PDF가 없습니다. 파일을 올리면 이 칸에 열리고, 글에서 문제를 찾으면 트러스를 그립니다.
                </p>
                {listed.map((problem, problemIndex) => {
                  const showBoard = problemIndex === 0 || problems[problemIndex - 1].model !== problem.model;
                  return (
                    <article key={problem.id} style={{ marginTop: 12 }}>
                      {showBoard && problem.model.nodes.length > 0 ? <PaperBoard model={problem.model} /> : null}
                      <button type="button" className={`stage-chip ${index === problemIndex ? "on" : ""}`} onClick={() => setIndex(problemIndex)}>
                        {problemIndex + 1}. {problem.prompt}
                      </button>
                    </article>
                  );
                })}
              </div>
            )}
            {pdfUrl ? (
              <div className="row-tools">
                {listed.map((problem, problemIndex) => (
                  <button key={problem.id} type="button" className={`stage-chip ${index === problemIndex ? "on" : ""}`} onClick={() => setIndex(problemIndex)}>
                    {problemIndex + 1}
                  </button>
                ))}
              </div>
            ) : null}
          </section>
          {current ? (
            <ExamDesk
              key={current.id}
              problem={current}
              source="기출"
              onGraded={() => setTick((n) => n + 1)}
              onSave={(next) => {
                saveMade({ id: next.id, prompt: next.prompt, model: next.model, ask: next.ask, at: Date.now() });
                setTick((n) => n + 1);
                setMine(true);
                setIndex(0);
              }}
            />
          ) : (
            <ScratchPad key={book} note={listed.length === 0 ? "이 원본을 보면서 계산기에 옮겨 그리세요." : ""} />
          )}
        </div>
      )}
    </main>
  );
}

function ScratchPad({ note }: { note: string }) {
  const [model, setModel] = useState<Model>({ nodes: [], members: [], supports: [], loads: [] });
  const analysis = analyze(model);
  const visible = analysis.status === "unstable" || analysis.status === "invalid" || analysis.status === "empty" ? null : analysis;
  return (
    <div>
      {note ? <p className="note" style={{ marginTop: 0 }}>{note}</p> : null}
      <Workspace
        model={model}
        onChange={setModel}
        materials={LAB_MATERIALS}
        analysis={visible}
        tools={["select", "node", "member", "pin", "rollerY", "load", "erase"]}
        scene="paper"
      />
    </div>
  );
}

function PaperBoard({ model }: { model: Problem["model"] }) {
  if (isSpaceModel(model)) {
    return <SpaceBoard model={model} analysis={null} pendingId={null} tool="select" compact onLeft={() => undefined} onRight={() => undefined} />;
  }
  return (
    <TrussBoard
      model={model}
      analysis={null}
      scene="paper"
      compact
      pendingId={null}
      cursor={null}
      tool="select"
      onLeft={() => undefined}
      onRight={() => undefined}
      onMove={() => undefined}
    />
  );
}
