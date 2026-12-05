import { Footer } from "@/components/chrome";
import { GuideSteps } from "@/components/guide-steps";

export default function GuidePage() {
  return (
    <>
      <main className="doc">
        <p className="kicker">GUIDE</p>
        <h1>절점법, 다섯 줄</h1>
        <p className="note">계산기에서 단계를 누르면 그 절점만 켜집니다.</p>
        <GuideSteps />
      </main>
      <Footer />
    </>
  );
}
