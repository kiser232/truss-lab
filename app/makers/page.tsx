import { Footer } from "@/components/chrome";

const MAKERS = ["김수민", "김도현", "오병주", "이상인"];

export default function MakersPage() {
  return (
    <>
      <main className="doc">
        <p className="kicker">CREDITS</p>
        <h1>제작자</h1>
        <p className="note">트러스 랩을 만든 사람들입니다.</p>
        <ul className="doc-grid" style={{ listStyle: "none", padding: 0 }}>
          {MAKERS.map((name) => (
            <li key={name} className="doc-card">
              <h3>{name}</h3>
              <p>제작자</p>
            </li>
          ))}
        </ul>
      </main>
      <Footer />
    </>
  );
}
