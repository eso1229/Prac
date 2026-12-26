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
    "coachman", "storyteller", ...ESSENCE_GROUPS.guests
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
function itemArt(kind, key, deferEnemy) {
  if (kind === "enemy" && ENEMY_ART.has(key)) return '<img class="item-art enemy-art" alt="" ' + (deferEnemy ? 'data-src' : 'src') + '="img/enemy/' + key + '.webp">';
  if (kind === "card") key = EssUp.baseId(key);
  if (kind === "card" && CARD_ART[key] !== undefined) return cardArt(CARD_ART[key]);
  if (kind === "ess") return essenceArt(key);
  if (kind === "gear" || kind === "relic") {
    const art = sheetItem(kind, key);
    if (art) return art;
  }
  if (!ITEM_ART[kind]?.has(key)) return "";
  return '<img class="item-art" alt="" src="img/tokens/' + key + '.webp">';
}
function placeArt(key) {
  return '<img class="place-art ' + key + '" alt="" src="img/places/' + key + '.webp">';
}

const EVENT_ART = new Set([
  ...ESSENCE_GROUPS.guests, "guildSeal",
  "trace1", "trace2", "trace3", "trace4",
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
  "endlessFeast", "fittingSeat", "callingVoice", "threeDoors", "shortVault", "walledWindow",
  "unkneltHouse", "kneelHour", "nextKings", "headRoom", "claspedRing", "scribeRoom"
]);
function eventArt(key) {
  if (!EVENT_ART.has(key)) return "";
  return '<img class="ev-art" alt="" width="816" height="268" src="img/events/' + key + '.webp">';
}

// 카드 원화의 칸 번호. 강화 카드도 원래 카드의 그림을 사용한다.
const CARD_ART = {
  "bite": 0, "shieldUp": 1, "boneBreak": 2, "burst": 3, "crush": 4,
  "basicAttack": 5, "basicDefense": 6, "fireArrow": 7,
  "shieldBash": 9, "blessing": 10, "bpArmor": 11, "breathe": 12,
  "keeperCry": 13, "rotBreath": 14, "blackPrayer": 15,
  "claw": 18, "hunger": 19, "arrowRain": 20, "funeralPrayer": 21,
  "witherTouch": 22, "rotCurse": 23, "curseShift": 24, "swell": 25,
  "sob": 26, "grudgeWail": 27, "netherHand": 28,
  "shieldWall": 30, "counterStance": 31, "spearThrust": 32,
  "axeChop": 34, "chainPull": 35, "sentence": 36, "behead": 37,
  "raiseBone": 38, "lifeDrain": 39, "boneBurst": 40, "bloodPrice": 41,
  "tollRing": 42, "pullRope": 43, "echo": 44, "knellCard": 45,
  "digSwing": 46, "moveGrave": 47, "buryCard": 48, "dirtCover": 49,
  "ashKiss": 50, "bouquetToss": 51, "veilMend": 52, "wedding": 53,
  "slash": 54, "raiseShield": 55, "aimShot": 56, "fallBack": 57, "herbPack": 58, "antidote": 59,
  "chainHook": 60, "kick": 61, "dispatch": 62, "dash": 63, "throwDagger": 64, "pilgrimage": 65,
  "staffStrike": 66, "recitePrayer": 67, "manaBolt": 68, "manaWard": 69, "sentinelShout": 70, "shieldPush": 71,
  "holdFast": 72, "holyWater": 73, "shortPrayer": 74, "endureTogether": 75, "ambush": 76, "pickpocket": 77,
  "smokeBomb": 78, "dropLoad": 79, "lendShoulder": 80, "shareMeal": 81, "pourOil": 82, "torchSwing": 83,
  "shareEmber": 84, "preserveFood": 85, "heartyStew": 86, "kitchenKnife": 87, "poisonBlade": 88, "poisonFog": 89,
  "venom": 90, "flameFist": 91, "fireRing": 92, "innerFire": 93, "lightning": 94, "chainLightning": 95,
  "discharge": 96, "frostArrow": 97, "iceJail": 98, "shatter": 99, "coldBolt": 100, "blizzard": 101,
  "iceShield": 102, "rattle": 103, "crownStrike": 104, "discipline": 105, "shockSpear": 106, "thunderbolt": 107,
  "conductArmor": 108, "stepIn": 109, "shieldCharge": 110, "steadfast": 111, "brewPotion": 112, "acidFlask": 113,
  "distill": 114, "endureBody": 115, "bodyBlock": 116, "bodySlam": 117, "honeBlade": 118, "mendArmor": 119,
  "makeshiftHammer": 120, "marchDrum": 121, "beat": 122, "warDrum": 124, "meditate": 125,
  "heavyBlow": 126, "silentVow": 127, "scatterCoins": 128, "coinPurse": 129, "ledgerShield": 130, "bloodStrike": 131,
  "bloodOath": 132, "thirst": 133, "crimsonArmor": 134, "warCouncil": 135, "seizeChance": 136, "command": 137,
  "formation": 138, "silverArrow": 139, "blessedWater": 140, "purifyingLight": 141, "judgment": 142, "bookmark": 143,
  "indexCard": 144, "heavyTome": 145, "transcribe": 146, "healingHand": 147, "sanctuary": 148, "purifyPrayer": 149,
  "sufferFor": 150, "weaveCurse": 151, "linkPain": 152, "witherSong": 153, "curseBurst": 154, "takeAim": 155,
  "thrustRetreat": 156, "parry": 157, "showdown": 158, "manaShot": 159, "condense": 160, "ashStorm": 161,
  "manaVeil": 162, "readStars": 163, "meteor": 164, "starShield": 165, "advanceOrder": 166, "warBanner": 167,
  "knightSword": 168, "lastOrder": 169, "foresight": 170, "fateTwist": 171, "ashRain": 172, "rewind": 173,
  "stolenBreath": 174, "sandFlip": 175, "stoppedMoment": 176, "timeBlade": 177, "turnBack": 178,
  "layHands": 179, "guardLight": 180, "bearBurden": 181, "saintsMarch": 182, "lastMiracle": 183,
  "potionVital": 184, "potionVitalUp": 185, "potionAwaken": 186, "potionCatalyst": 187, "restBeat": 188,
  "kgRampart": 189, "kgCleave": 190, "kgMarch": 191, "bpShards": 193, "bpRestack": 194,
  "spThrust": 195, "spJavelin": 196, "spTrip": 197, "zlFrenzy": 198, "zlLash": 199, "zlMartyr": 200,
  "rqRequiem": 201, "rqLyric": 202, "rqHigh": 203, "xbBolt": 204, "xbApBolt": 205, "xbMark": 206,
  "emEmbalm": 207, "emShroud": 208, "emOil": 209, "iqAccuse": 210, "iqConfess": 211, "iqStake": 212,
  "cmChallenge": 213, "cmCharge": 214, "cmOath": 215, "cmSword": 216, "rdLance": 217, "rdTrample": 218,
  "rdWheel": 219, "abRelic": 220, "abExcom": 221, "abConsecrate": 222, "abRelics": 223, "smSunMoon": 224,
  "smNoon": 225, "smEclipse": 226, "smShield": 227, "jdRecord": 228, "jdInterrogate": 229, "jdPyre": 230,
  "jdClose": 231, "cdBaton": 232, "cdTempo": 233, "cdChorus": 234, "cdFinale": 235,
  "gladiator": 237, "throwNet": 238, "crowdCheer": 239, "gearKnife": 240,
  "reachOut": 241, "wail": 242, "emptyPalanquin": 243, "sinCharge": 244,
  "chainWhip": 245, "frozenHand": 246, "shortcut": 247, "freeStep": 248,
  "carryPalanquin": 249, "raiseLantern": 250, "lateFarewell": 251, "burnLetter": 252, "ledgerWrit": 253,
  "signLetter": 254, "fatherHand": 255, "latePenance": 256, "becomeAsh": 257, "ledgerWrit2": 258,
  "tapeThrow": 259, "drawMap": 260, "marginName": 261, "lastMark": 262,
  "klTear": 264, "klSleeve": 265, "crFront": 266, "crTwice": 267, "crRend": 268,
  "baKnife": 269, "baTongs": 270, "baWrap": 271, "piOffer": 272, "piWound": 273,
  "piStep": 274, "ceSwing": 275, "ceEmber": 276, "ceSmoke": 277, "thSlam": 278,
  "thLend": 279, "thClear": 280, "prPoint": 281, "prTongue": 282, "prArms": 283,
  "hoHand": 284, "hoThrow": 285, "hoVoice": 286, "faVow": 287, "faSmile": 288,
  "faTurn": 289, "seWhisper": 290, "seListen": 291, "seRecite": 292, "taNeedle": 293,
  "taSweep": 294, "taMend": 295, "siCrown": 296, "siOrder": 297, "siScepter": 298,
  "siCup": 299, "cpBrow": 300, "cpOil": 301, "cpSong": 302, "cpLay": 303,
  "mcPour": 304, "mcHug": 305, "mcPray": 306,
  "hsHorn": 307, "hsHelp": 308, "hsBow": 309, "amBroom": 310,
  "amDust": 311, "amFire": 312, "rgPush": 313, "rgRed": 314,
  "rgRoll": 315, "ljBall": 316, "ljStab": 317, "ljTear": 318,
  "ctLedger": 319, "ctPay": 320, "ctTax": 321, "trFeather": 322,
  "trDive": 323, "trNews": 324, "fkKnife": 325, "fkOil": 326,
  "fkSoup": 327, "wsPour": 328, "wsCast": 329, "wsPot": 330,
  "rcStamp": 331, "rcHurry": 332, "rcBlade": 333, "rcOrder": 334,
  "bsLine": 335, "bsWrite": 336, "bsRead": 337, "tsAim": 338,
  "tsLift": 339, "tsJudge": 340, "tsSlash": 341,
  livLash: 343, livBrace: 344, livSpike: 345, dogHook: 346, dogOar: 347, dogKnot: 348,
  eirStitch: 349, eirLeaf: 350, eirWeave: 351, casCrack: 352, casSeal: 353, casAsh: 354
};

// 시작 번호가 큰 원화부터 찾는다.
const CARD_SHEETS = [
  { start: 343, sheet: 22, cols: 3, rows: 4 },
  { start: 331, sheet: 21, cols: 4 },
  { start: 319, sheet: 20, cols: 4 },
  { start: 307, sheet: 19, cols: 4 },
  { start: 294, sheet: 18, cols: 5 },
  { start: 279, sheet: 17, cols: 5 },
  { start: 264, sheet: 16, cols: 5 },
  { start: 249, sheet: 15, cols: 5, rows: 3 },
  { start: 237, sheet: 14, cols: 4, rows: 3 },
  { start: 213, sheet: 13, cols: 6, rows: 4 },
  { start: 189, sheet: 12, cols: 6, rows: 4 },
  { start: 174, sheet: 11, cols: 5, rows: 3 },
  { start: 150, sheet: 10, cols: 6, rows: 4 },
  { start: 126, sheet: 9, cols: 6, rows: 4 },
  { start: 102, sheet: 8, cols: 6, rows: 4 },
  { start: 78, sheet: 7, cols: 6, rows: 4 },
  { start: 54, sheet: 6, cols: 6, rows: 4 },
  { start: 42, sheet: 5, cols: 4, rows: 3 },
  { start: 30, sheet: 4, cols: 4 },
  { start: 18, sheet: 3, cols: 4 },
  { start: 9, sheet: 2, cols: 3 },
  { start: 0, sheet: 1, cols: 3 }
];

function cardArt(index) {
  const { start, sheet, cols, rows = 3 } = CARD_SHEETS.find(function (s) { return index >= s.start; });
  const tile = index - start;
  const x = tile % cols * 100 / (cols - 1), y = Math.floor(tile / cols) * 100 / (rows - 1);
  return '<span aria-hidden="true" class="item-art card-art" style="background-image:url(img/cards/sheet' + sheet +
    '.webp);background-size:' + cols * 100 + '% ' + rows * 100 + '%;background-position:' + x + '% ' + y + '%"></span>';
}

const PARTY_ART = [
  ["소른", "아델", "로즈", "베른"],
  ["카일", "이사", "로웬", "마르타", "오렌", "세이", "틸다", "브란", "엘로"],
  ["리안", "하겐", "이본", "달리", "가웨", "네사", "우르", "헬가", "멜"],
  ["파엘", "드렌", "요나", "라벤", "시안", "올가", "테오", "윈"],
  ESSENCE_GROUPS.guests.map(k => TOWN_GUESTS[k].name)
];

function partyPortrait(name) {
  // 개발용 기존 이름. 목록 밖의 대원은 마지막 빈칸의 검은 두건으로 표시한다.
  const key = name === "리아" ? "아델" : name === "가렌" ? "베른" : name;
  const sheet = PARTY_ART.findIndex(function (names) { return names.includes(key); });
  const tile = sheet < 0 ? 8 : PARTY_ART[sheet].indexOf(key);
  const cols = sheet === 0 || sheet === 4 ? 2 : 3, step = 100 / (cols - 1);
  const direction = sheet === 0 && tile >= 2 ? "left" : "right";
  return '<span aria-hidden="true" class="b2-portrait sheet-' + (sheet < 0 ? 4 : sheet + 1) + ' faces-' + direction +
    '" style="background-position:' + (tile % cols * step) + '% ' + (Math.floor(tile / cols) * step) + '%"></span>';
}

const FROST_ENEMIES = ["frostWarden", "iceGorger", "snowHound", "glacierButcher", "icicleThrower", "frostBreath", "iceCarver", "breathThief", "frostChild", "frozenCaptain", "blizzardHunter", "frostMidwife", "frozenColossus", "mirrorLady", "frostBroker"];
const CITY_HOSTS = ["kneeler", "crestKnight", "bloodBarber", "barefootPilgrim", "mutePreacher", "twoFaced"];
const CITY_ENEMIES = [...CITY_HOSTS, "censerBearer", "throneBearer", "hollowBody", "secretKeeper", "fleshTailor",
  "standIn", "crownPriest", "mergedCrowd", "fallenPerson"];
const COURT_ENEMIES = ["kingWearer", "hornedServant", "ashMaid", "redGuard", "laughingJester", "courtTreasurer", "tornHerald", "fireCook", "waxSculptor", "waxDoll", "redChancellor", "burningScribe", "throneSword", "lateKing", "kingCrown", "courtServant"];
const ENEMY_ART = new Set([...COURT_ENEMIES, ...FROST_ENEMIES, ...CITY_ENEMIES, "graveKeeper", "ghoul", "ashBride",
  "corpsePriest", "archer", "crusher", "graveWitch", "bloated", "weeper",
  "gatekeeper", "executioner", "necromancer", "risenBone",
  "ashStalker", "cryptKnight", "bonePile", "skelSpear", "bloodZealot",
  "choirWraith", "cursedXbow", "embalmer", "inquisitor", "deathCommander",
  "wraithRider", "archbishop", "reliquary", "lostHost", "surveyorGhost",
  "funeralBell", "graveDigger", "coffin", "sunStatue", "moonStatue",
  "heresyJudge", "choirMaster"]);

// 전투 시작 편성으로 한 번만 결정한다. 소환·변신과 난수에 영향을 받지 않는다.
function battleScene(enemies) {
  const keys = enemies.map(u => u.key);
  if (keys.includes("kingWearer")) return "brokenHall";
  if (keys.includes("lateKing")) return "throneHall";
  if (keys.some(k => COURT_ENEMIES.includes(k))) return "courtHall";
  if (keys.some(k => CITY_ENEMIES.includes(k))) return "kneelingCity";
  if (keys.includes("frozenColossus")) return "iceBearer";
  if (keys.includes("mirrorLady")) return "mirrorLake";
  if (keys.includes("frostBroker")) return "brokerRoom";
  if (keys.some(k => FROST_ENEMIES.includes(k))) return "frostAbyss";
  if (keys.includes("ashBride")) return "ashChapel";
  if (keys.includes("funeralBell")) return "bellTower";
  if (keys.includes("graveDigger")) return "openGrave";
  if (keys.includes("sunStatue") || keys.includes("moonStatue")) return "twinHall";
  if (keys.includes("heresyJudge")) return "court";
  if (keys.includes("choirMaster")) return "choir";

  // 일반전과 엘리트는 맨 앞 적을 기준으로 한다. 혼주의 행렬은 뼈가 앞에 선다.
  if (keys.includes("lostHost")) return "graveRoad";
  const first = keys[0];
  if (["ghoul", "archer", "crusher", "gatekeeper", "executioner", "ashStalker"].includes(first)) return "graveRoad";
  if (["skelSpear", "bloodZealot", "cursedXbow", "wraithRider", "surveyorGhost"].includes(first)) return "cryptPassage";
  if (["cryptKnight", "bonePile", "choirWraith", "embalmer", "inquisitor", "deathCommander", "archbishop", "reliquary"].includes(first)) return "ossuary";
  return "ashCemetery";
}

function enemyFigureSrc(key, demon) {
  return "img/enemy/" + key + (demon && CITY_HOSTS.includes(key) ? "Demon" : "") + ".webp";
}

function battleFigure(u) {
  if (u.side === "ally") return partyPortrait(u.name);
  if (ENEMY_ART.has(u.key)) {
    return '<img class="b2-art" data-foe="' + u.key + '" src="' + enemyFigureSrc(u.key === "kingWearer" && u.phase ? "kingWearer-hungry" : u.king ? ["lateKing","lateKing-stand","lateKing-crack"][u.phase] : u.key, u.demon) + '" alt="" draggable="false">';
  }
  return '<svg class="b2-icon" viewBox="0 0 24 24">' + UNIT_ICONS.enemy + "</svg>";
}

const GEAR_ART = [
  ["gateHelm", "gateSpear", "gatePlate", "execAxe", "bloodHood",
   "boneStaff", "necroShroud", "boneBoots", "ringerHood", "bellMace",
   "belfryMail", "diggerSpade", "muddyBoots", "ashVeil", "weddingGown"],
  ["cmHelm", "bondShield", "riderLance", "hoofBoots", "bishopStaff",
   "sealedRobe", "sunShard", "moonShard", "eclipsePlate", "judgeLedger",
   "inqRobe", "judgeHood", "batonGear", "choirBoots", "choirRobe"],
  ["capSpear", "frozenPlate", "blizzardBow", "snowShoes", "midScissors", "iceSwaddle", "colossusFist", "frozenHeart", "colossusAnkle", "lakeShard", "mirrorFace", "waveRobe", "brokerQuill", "nameLedger", "creditBoots"],
  ["twiceForged", "halfHelm", "twelveEars", "confessCloth", "bentNeedle", "patchApron", "giltCrown", "shakyScepter", "standInRobe", "hollowCirclet", "priestCandle", "layingSash", "claspedHand", "layeredCoat", "wornKneepads"]
];

const RELIC_ART = [
  ["funeralWeight", "rustyShackle", "keeperLamp", "rustyDrum",
   "frostBell", "walkerStaff", "undertakerTongs", "candleStub",
   "thornKnocker", "tornBanner", "bloodBowl", "crookedScale",
   "barredDoor", "oldVestment", "herbPouch", "apothecaryBandage"],
  ["ashCenser", "ramHead", "burntLetters", "autopsyGloves",
   "bellHourglass", "blackChalice", "gallowsRope", "stoppedClock",
   "shieldOath", "lockedRings", "wallShard", "nailPouch",
   "bloodNeedle", "sealedCase", "plagueWell", "wornPrayer"],
  ["meltlessKey", "houndLeash", "crackedMirror", "lastingWick", "colossusNail", "emberInIce", "namelessDeed", "brokenLake"],
  ["breadTicket", "barefootDirt", "wornCushion", "upsideCrest", "kingsFootprint", "earBox", "doffedCrown", "emptyThrone"]
];

// 장비 5×3, 유물 4열. 같은 이름이 있어도 종류별로 다른 원화를 쓴다.
const COURT_RELICS = ["coldPlate", "rustyBar", "fourChairs", "feastList", "heavyCandle", "beatingHeart"];
function sheetItem(kind, key) {
  const court = kind === "gear" ? GEAR_GROUPS.act5 : COURT_RELICS;
  if (court.includes(key)) {
    const tile = court.indexOf(key) + (kind === "gear" ? 0 : GEAR_GROUPS.act5.length);
    return '<span aria-hidden="true" class="item-art ' + kind + '-art" style="background-image:url(img/items/court-items.webp);background-size:400% 300%;background-position:' +
      (tile % 4 * 100 / 3) + '% ' + (Math.floor(tile / 4) * 50) + '%"></span>';
  }
  const gear = kind === "gear", sheets = gear ? GEAR_ART : RELIC_ART;
  const sheet = sheets.findIndex(keys => keys.includes(key));
  if (sheet < 0) return "";
  const tile = sheets[sheet].indexOf(key), cols = gear ? 5 : 4, rows = gear ? 3 : sheets[sheet].length / cols;
  const x = tile % cols * 100 / (cols - 1), y = Math.floor(tile / cols) * 100 / (rows - 1);
  return '<span aria-hidden="true" class="item-art ' + kind + '-art" style="background-image:url(img/items/' +
    kind + (sheet + 1) + '.webp);background-size:' + cols * 100 + '% ' + rows * 100 +
    '%;background-position:' + x + '% ' + y + '%"></span>';
}

const COURT_ESSENCES = ESSENCE_GROUPS.act5.concat(ESSENCE_GROUPS.act5Elite);
const CITY_ESSENCES = ["kneeler", "crestKnight", "bloodBarber", "barefootPilgrim", "censerBearer", "throneBearer", "mutePreacher", "hollowBody", "twoFaced", "secretKeeper", "fleshTailor", "standIn", "crownPriest", "mergedCrowd"];
const FROST_ESSENCES = ["frostWarden", "iceGorger", "snowHound", "glacierButcher", "icicleThrower", "frostBreath", "iceCarver", "breathThief", "frozenCaptain", "blizzardHunter", "frostMidwife", "frozenColossus", "mirrorLady", "frostBroker"];
const ESSENCE_ART = [
  "graveKeeper", "archer", "corpsePriest", "ashBride", "bloated", "ghoul",
  "crusher", "weeper", "graveWitch", "cryptKnight", "bonePile", "skelSpear",
  "bloodZealot", "choirWraith", "cursedXbow", "embalmer", "inquisitor", "deathCommander",
  "wraithRider", "archbishop", "sunStatue", "heresyJudge", "choirMaster", "gatekeeper",
  "executioner", "necromancer", "funeralBell", "graveDigger", "wanderSoldier", "hunter",
  "herbalist", "jailer", "herald", "pilgrim", "apprentice", "sentinel",
  "wanderPriest", "thief", "porter", "torchbearer", "cook", "viperTamer",
  "flameMonk", "stormMage", "frostHunter", "frostMage", "hammerMonk", "thunderKnight",
  "shieldKnight", "alchemist", "giant", "warSmith", "drummer", "silentMonk",
  "moneyChanger", "bloodKnight", "tactician", "wraithHunter", "archivist", "mercySaint",
  "curseWeaver", "duelist", "ashMage", "astrologer", "oldCommander", "ashProphet",
  "timeThief", "atoningSaint", "arena", "lantern", "stolenMap", "bridalHost",
  "lateLetter", "surveyor"
];
function essenceArt(k) {
  const token = ITEM_ART.ess.has(k);
  const court = COURT_ESSENCES.includes(k), frost = FROST_ESSENCES.includes(k), city = CITY_ESSENCES.includes(k);
  const cols = frost || city || court ? 4 : 10, rows = court ? 3 : frost || city ? 4 : 8;
  const i = (court ? COURT_ESSENCES : city ? CITY_ESSENCES : frost ? FROST_ESSENCES : ESSENCE_ART).indexOf(k);
  if (i < 0 && !token) return "";
  const mark = token ? 'url(img/tokens/' + k + '.webp)' : (i % cols * 100 / (cols - 1)) + '% ' + (Math.floor(i / cols) * 100 / (rows - 1)) + '%';
  return '<span aria-hidden="true" class="item-art ess-art gem-' + GAME_ESSENCES[k].grade + (token ? ' token-sigil' : court ? ' court-sigil' : city ? ' city-sigil' : frost ? ' frost-sigil' : '') + '" data-essence="' + k +
    '" style="--mark:' + mark + '"></span>';
}

const FROST_STATUS = ["iceShell", "frost", "honed"];
const STATUS_ART = [
  "veil", "burn", "poison", "stun", "regen", "taunt", "ward", "weak",
  "rage", "counter", "exhaust", "despair", "fracture", "freeze", "shock", "rot",
  "resonance", "buried", "boneMinion", "smoke", "brand", "oblivion", "challenge", "anoint",
  "restacked", "stunGuard"
];
const MARK_ART = [
  "steelSkin", "company", "keenWill", "clearMind", "pathfinder", "graveGrudge",
  "frailty", "plague", "dimEyes", "hungerMark", "dryWound"
];
// 작은 상태 칸에서도 모양이 다른 귀, 핏방울, 그릇.
const CITY_SIGNS = {
  whisper: '<path fill="#efd0fb" d="M4 10C2 1 15-2 18 6c2 6-6 9-6 13-2 6-10 3-9-3l3 1c0 3 3 3 4 0 1-4 7-8 5-11C12 1 6 5 7 10z"/><path fill="#d9a6ec" d="M7 13c0-10 9-8 6-3l-4 5zm12-9 4-3-2 5zm0 6 5 2-5 1z"/>',
  bled: '<path fill="#eb7063" d="M12 1C10 7 4 11 4 15a8 8 0 0 0 16 0c0-4-6-9-8-14Z"/><path fill="#ffe1b4" d="m10 10-1 6 3 4c-6-1-6-6-2-10Z"/>',
  vessel: '<path fill="#eed8a5" d="M1 10h22q-1 7-9 8v2l5 1v2H5v-2l5-1v-2q-8-1-9-8Z"/><path fill="#ec8c7c" d="M4 2l5 3 3-5 3 5 5-3-2 6H6Z"/>'
};
function signArt(key, mark = false, label = "") {
  const access = label ? 'role="img" aria-label="' + label + '"' : 'aria-hidden="true"';
  if (!mark && ["authority", "kneeling", "soot"].includes(key)) return '<img ' + access + ' class="sign-art court-sign" alt="" src="img/tokens/' + key + '.webp">';
  if (!mark && CITY_SIGNS[key]) {
    return '<svg ' + access + ' class="sign-art city-sign" data-sign="' + key + '" viewBox="0 0 24 24">' + CITY_SIGNS[key] + '</svg>';
  }
  const frost = !mark && FROST_STATUS.includes(key);
  const pos = (mark ? MARK_ART : frost ? FROST_STATUS : STATUS_ART).indexOf(key);
  if (pos < 0) return "";
  const i = mark ? STATUS_ART.length + pos : pos;
  const x = frost ? i * 50 : i % 8 * 100 / 7, y = frost ? 0 : Math.floor(i / 8) * 25;
  return '<span ' + access + ' class="sign-art' + (frost ? ' frost-sign' : '') + '" data-sign="' + key + '" style="background-position:' +
    x + '% ' + y + '%"></span>';
}
