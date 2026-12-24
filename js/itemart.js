// 화면 전용. 도감 분류와 키를 함께 확인해 동명의 적이나 정수에 다른 그림을 쓰지 않는다.
const ITEM_ART = {
  gear: new Set([
    "rustySword", "ironHelm", "quiltedArmor", "greaves", "oakStaff", "clothHood",
    "leatherVest", "leatherPants", "rustyDagger", "whetstone", "throwingKnives", "scorchedHood",
    "monkBeads", "raggedCloak", "chainShirt", "pilgrimShoes", "herbBelt", "gamblerPants",
    "heavyBlade", "witchStaff", "frostCrown", "rodHelm", "thornArmor", "martyrPlate",
    "knightGreaves", "stokerBoots", "dawnBlade", "stillScepter", "citadelHelm", "lifeTreeArmor",
    "oathBoots", "surveyorTape", "doorShield"
  ]),
  relic: new Set([
    "looseLedger", "sharedCup", "boneNecklace", "endlessScroll"
  ]),
  ess: new Set([
    "coachman", "storyteller"
  ]),
  card: new Set([
    "wheelRam", "sharpTongue", "pullReins", "nightHaste", "nextTale", "hushedCrowd",
    "fwRam", "igStomp", "igHowl", "shBite", "shPounce", "gbSaw",
    "gbShatter", "gbHook", "itThrow", "itSplit", "itPick", "fbBreath",
    "fbRime", "icKnife", "btTouch", "btChoke", "fcSpear", "bhArrow",
    "bhStorm", "fmCut", "coSlam", "coSweep", "mlWave", "mlHand",
    "brBlade", "fwWrap", "icCoat", "fcGate", "fcOath", "fmCatch",
    "coHold", "mlShield", "fwStand", "igInhale", "shHowl", "fbSnap",
    "icTrim", "icHone", "btSteal", "bhTrack", "fmFirst", "coPulse",
    "mlDeep", "brFire", "brHand", "brErase"
  ])
};
function itemArt(kind, key) {
  if (kind === "card") key = EssUp.baseId(key);
  if (!ITEM_ART[kind]?.has(key)) return "";
  return '<img class="item-art" alt="" src="img/tokens/' + key + '.webp">';
}
function placeArt(key) {
  return '<img class="place-art ' + key + '" alt="" src="img/places/' + key + '.webp">';
}

const EVENT_ART = new Set([
  "lethe", "starvingPilgrims", "floodedChapel", "brokenMirror", "bloodAltar",
  "armory", "deadTrader", "chainArena", "forge", "skullGambler",
  "essEcho", "mercenaryRelic", "pyre", "essHunter", "wanderJeweler",
  "nightVigil", "penanceWhip", "rats", "rottenFood", "wildDogs",
  "bellRope", "halfGrave", "graveRobber", "keeperHut", "confessional",
  "ashRain", "plaguePit", "bridal1", "bridal2a", "bridal2b",
  "bridal3a", "bridal3b", "bridal3c", "bridal3d", "survey1",
  "survey2a", "survey2b", "survey2c", "survey3a", "survey3b",
  "survey3c", "pieceBlood", "pieceGate", "pieceWall", "pieceChest",
  "pieceDoor", "pieceScale", "pieceClerk", "pieceDebt", "pieceLibrary",
  "pieceSoldier", "pieceLevers", "pieceSleeper", "pieceInside", "lift",
  "mirrorDoor", "mirrorBack", "trapper", "trapperEnd", "pilgrimEnd",
  "robberHole", "footTrial", "nameMason", "rumorCrow", "namesWell",
  "washTrial", "nameStone", "stoneAgain", "lampKeeper", "lampAgain",
  "lastWords", "soulAltar", "masterHall", "sunMoonGate", "emptyDock",
  "lastRehearsal", "embalmRoom", "bossFuneral", "sleepIncense", "giantFinger",
  "whiteout", "silentLake", "frozenMarch", "nameDesk", "iceStore",
  "unkneltHouse", "kneelHour", "nextKings", "headRoom", "claspedRing", "scribeRoom"
]);
function eventArt(key) {
  if (!EVENT_ART.has(key)) return "";
  return '<img class="ev-art" alt="" width="816" height="268" src="img/events/' + key + '.webp">';
}
