// 왕전에서 넘어갈 때만 회복한다. 이어하기는 이 시점에 저장한 파티와 전투 시드를 사용한다.
const RunWearer = {
  eligible(n) {
    return n.type === "boss" && Run.bossKey(n.act) === "lateKing" && [1,2,3,4].every(a => (run.keep || []).includes(a));
  },
  begin(n, dead) {
    for (const m of run.party.members) {
      m.hp = Math.min(m.maxHp, Math.max(Math.ceil(m.maxHp*WEARER.minimum), m.hp + Math.floor(m.maxHp*WEARER.rise)));
    }
    run.wins = (run.wins || 0) + 1;
    n.wearer = {seed:Run.battleSeed()};
    return {result:"wearer", dead};
  },
  setup() {
    return {title:GAME_ENEMIES.kingWearer.name, enemies:[Run.scaled("kingWearer",5,"boss")], scale:Run.scale(5,"boss"),
      allies:Party.battleAllies(run.party), grow:Level.party(run.party), relics:run.relics.slice(), food:run.food, gold:run.gold};
  },
  finish(st, dead) {
    run.ending = st.over === "win" ? "true" : "fallen";
    if (run.ending === "true") run.wins++;
    Run.resolve();
    return {result:"clear", dead};
  },
};
