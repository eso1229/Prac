// 마을 풍경 그림 (구현 61번, content/town.md "마을 화면 구현 방식" ②): 그림 파일 없이 SVG 실루엣. 규칙은 없다
// 풍경 전체는 344×270 칸. at: 그 안에서 건물 단추의 [왼쪽, 위, 너비, 높이]. 건물 그림은 자기 단추 크기(너비×높이) 안에 그린다
// 클래스: w 벽, r 지붕, o 어두운 창·문, lit 불 켜진 창, dim 희미한 불빛, smoke 연기
const TOWN_ART = {
  w: 344, h: 270,
  // 하늘(달·안개), 먼 성벽과 폐허, 위아래로 이어지는 골목길
  back: '<defs><linearGradient id="twSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#15121a"/><stop offset=".26" stop-color="#4a3a32"/><stop offset="1" stop-color="#1c1612"/></linearGradient>' +
    '<radialGradient id="twGlow"><stop offset="0" stop-color="#d98a34" stop-opacity=".5"/><stop offset="1" stop-color="#d98a34" stop-opacity="0"/></radialGradient></defs>' +
    '<rect width="344" height="270" fill="url(#twSky)"/>' +
    '<path fill="#9a8f7a" d="M284 11a13 13 0 1 1-13 17 12 12 0 0 0 13-17z"/>' +
    '<path fill="#211b1a" d="M0 78V52h8v-6h7v6h9v-6h7v6h10v24l14-8 12 6V40l7-12 7 12v26l22 4h140l10-6V46h6v-5h6v5h8v-5h6v5h8v18l16 8 20-10 21 6v16z"/>' +
    '<path fill="#1d1714" d="M0 74q60-16 172-10t172 6v200H0z"/>' +
    '<path fill="#2f2721" d="M164 88h16c4 20-30 36-24 58 6 24 44 34 34 66-6 22-26 38-34 58h-70c8-26 44-42 50-62 8-26-34-40-30-68 4-22 50-32 58-52z"/>' +
    '<path fill="none" stroke="#3d332a" d="M158 104h12M146 122h16M136 142h14M140 164h18M154 182h20M152 202h22M136 224h24M116 246h26"/>' +
    '<ellipse cx="258" cy="222" rx="104" ry="50" fill="url(#twGlow)"/>',
  temple: { at: [112, 4, 120, 88], svg: // 뾰족탑 셋, 가운데 둥근 창에 촛불 하나
    '<path class="w" d="M24 88V44h14V34h44v10h14v44z"/><path class="r" d="M20 45 31 16l11 29zM78 45l11-29 11 29zM35 35 60 4l25 31z"/>' +
    '<path class="o" d="M60 9V0M56.5 3h7"/><circle class="o" cx="60" cy="28" r="5"/><circle class="dim" cx="60" cy="28" r="1.8"/>' },
  shop: { at: [2, 66, 108, 92], svg: // 기운 박공지붕, 줄무늬 차양
    '<path class="w" d="M14 92V40h78v52z"/><path class="r" d="M6 42 34 12l54 4 14 26z"/><path class="w" d="M70 15V4h10v12z"/>' +
    '<path class="r" d="M20 46h66l5 9H15z"/><path class="o" d="M31 46l-3 9M44 46l-2 9M58 46v9M71 46l2 9"/><path class="o" d="M42 23h12v10H42z"/>' },
  smith: { at: [234, 66, 108, 92], svg: // 낮은 지붕, 굵은 굴뚝과 연기, 식지 않은 화덕
    '<path class="smoke" d="M81 8c-7-5 5-8-1-14s6-9 1-15"/><path class="w" d="M72 28V8h17v20z"/><path class="w" d="M12 92V36h84v56z"/><path class="r" d="M4 38 22 18h66l16 20z"/>' +
    '<path class="o" d="M28 56V46q12-7 24 0v10z"/><path class="dim" d="M32 56v-6q8-6 16 0v6z"/><path class="o" d="M64 43h20v10H64z"/>' },
  tavern: { at: [174, 158, 166, 110], svg: // 가장 큰 집, 불이 켜진 창
    '<path class="smoke" d="M129 10c-7-5 5-8-1-14s6-9 1-15"/><path class="w" d="M122 34V10h14v24z"/><path class="w" d="M16 110V48h134v62z"/><path class="r" d="M6 50 36 14h88l36 36z"/>' +
    '<path class="r" d="M46 36 60 18l14 18zM90 36l14-18 14 18z"/><path class="lit" d="M55 27h10v9H55zM99 27h10v9H99z"/>' +
    '<path class="lit l2" d="M28 55h20v15H28zM118 55h20v15h-20z"/><path class="o" d="M38 55v15M28 62h20M128 55v15M118 62h20"/><path class="lit" d="M72 72V60q11-10 22 0v12z"/><path class="o" d="M83 55v17"/>' },
  board: { at: [6, 170, 112, 94], svg: // 지붕 달린 나무 게시판, 붙은 종이
    '<path class="w" d="M20 94V22h7v72zM85 94V22h7v72z"/><path class="w" d="M14 26h84v36H14z"/><path class="r" d="M6 27 18 12h76l12 15z"/>' +
    '<path class="paper" d="M24 32l17-1 1 21-17 1zM50 33h15v14H50zM74 31l15 2-2 20-15-2z"/><path class="o" d="M28 38h9M28 43h9M54 38h7M78 38l7 1M77 43l7 1"/>' },
};

// 풍경 HTML: 뒤 그림 위에 시설 단추들. facs = [{key, open, name, desc}]
function townScene(facs) {
  const A = TOWN_ART, pct = function (v, all) { return (v / all * 100).toFixed(2) + "%"; };
  return '<div class="tw-scene"><svg class="tw-back" viewBox="0 0 ' + A.w + " " + A.h + '">' + A.back + "</svg>" + facs.map(function (f) {
    const a = A[f.key], p = a.at;
    return '<button class="tw-fac ' + f.key + '" data-f="' + f.key + '"' + (f.open ? "" : " disabled") +
      ' style="left:' + pct(p[0], A.w) + ";top:" + pct(p[1], A.h) + ";width:" + pct(p[2], A.w) + ";height:" + pct(p[3], A.h) + '">' +
      '<svg viewBox="0 0 ' + p[2] + " " + p[3] + '">' + a.svg + '</svg><span class="tw-sign"><b>' + f.name + "</b><small>" + f.desc + "</small></span></button>";
  }).join("") + "</div>";
}
