import { materialById } from "./materials";
import type { Analysis, Model } from "./types";

export function failureStories(analysis: Analysis): string[] {
  return analysis.forces.filter((force) => force.over).map((force) => {
    const material = materialById(force.materialId);
    const name = material?.name ?? "이 재료";
    if (force.mode === "compression" && (material?.compression ?? 1) <= 0) {
      return `${force.name} 부재가 파괴되었습니다. ${name}는 잡아당기는 힘만 버티는데, 이 부재는 양쪽에서 눌리고 있었습니다. 눌리는 자리에는 막대처럼 압축을 받는 재료를 쓰거나, 힘의 방향을 나누는 부재를 더 넣으세요.`;
    }
    if (force.mode === "compression") {
      return `${force.name} 부재가 파괴되었습니다. 양끝이 이 부재를 눌러 막대가 찌그러졌습니다. ${name}가 견딜 수 있는 누르는 힘보다 더 세게 눌렸습니다. 더 짧은 부재로 바꾸거나, 더 튼튼한 재료를 고르거나, 옆에 부재를 더 대어 힘을 나누세요.`;
    }
    if (force.mode === "tension") {
      return `${force.name} 부재가 파괴되었습니다. 양끝이 이 부재를 잡아당겨 끊어졌습니다. ${name}가 견딜 수 있는 당기는 힘보다 더 세게 당겨졌습니다. 더 튼튼한 재료로 바꾸거나, 힘을 나눠 받을 부재를 더 넣으세요.`;
    }
    return `${force.name} 부재가 파괴되었습니다. 이 부재에 걸린 힘이 재료가 버틸 수 있는 한도를 넘었습니다.`;
  });
}

export function coachLine(model: Model, analysis: Analysis, verb: "클릭" | "터치"): string | null {
  if (model.nodes.length === 1) {
    return `절점이 하나뿐이면 부재를 이을 수 없습니다. 절점을 하나 더 ${verb}하세요.`;
  }
  if (model.nodes.length >= 2 && model.members.length === 0) {
    return `부재 버튼을 누른 뒤, 잇고 싶은 절점을 차례로 ${verb}하세요.`;
  }
  if (model.members.length > 0 && model.supports.length === 0) {
    return `지점이 없으면 트러스가 공중에 떠 있어 계산할 수 없습니다. 핀과 롤러를 서로 다른 절점에 두세요.`;
  }
  if (analysis.status === "unstable" || analysis.status === "invalid") {
    if (analysis.message === "수평 지점 없음") {
      return "가로로 잡아 주는 지점이 없습니다. 절점 하나에 핀을 두면 좌우로 미끄러지지 않습니다.";
    }
    if (analysis.message === "수직 지점 없음") {
      return "아래로 받쳐 주는 지점이 없습니다. 핀이나 롤러로 절점을 받치세요.";
    }
    if (analysis.message === "삼각형 부족") {
      return "부재가 삼각형을 이루지 않아 모양이 찌그러집니다. 세 절점을 서로 이어 삼각형을 만드세요.";
    }
    return "이 구조는 아직 고정되지 않아 부재력을 구할 수 없습니다. 핀과 롤러를 서로 다른 절점에 두고, 부재가 삼각형이 되게 이어 보세요.";
  }
  const loaded = model.loads.some((load) => Math.hypot(load.fx, load.fy, load.fz ?? 0) > 0.05);
  if (model.members.length > 0 && model.supports.length > 0 && !loaded && analysis.status === "ok") {
    return "하중이 없어서 부재력은 모두 0입니다. 하중 버튼을 누르고, 힘을 주고 싶은 절점을 누르세요.";
  }
  return null;
}
