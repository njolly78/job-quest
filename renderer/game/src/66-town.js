/* ==========================================================================
 * Towns (user request 2026-12-18): a rest stop on the map after every 5th level. Four kinds cycle
 * (town, inn, farm, camp). Each has 2-5 villagers who chat in speech bubbles (up to 8 lines each, not
 * interactive), a blacksmith (scrap -> +25% damage) and a merchant (coins -> hotbar items).
 * Blacksmiths and merchants come in five variants each.
 * ========================================================================== */

const TOWN_EVERY = 5;
const TOWN_LEN = 74; // tiles
const TOWN_KINDS = ['town', 'inn', 'farm', 'camp'];
const TOWN_KIND_NAME = { town: 'Town', inn: 'Inn', farm: 'Farm', camp: 'Camp' };
const TOWN_NAMES = {
  town: ['Hireford', 'Callback Crossing', 'Offerton', 'Referral Row', 'Networking Nook'],
  inn: ['The Second Interview Inn', 'The Hired Hand Inn', 'The Cover Letter Inn', 'The Onboarding Inn'],
  farm: ['Fresh Start Farm', 'Greenfield Farm', 'Harvest Hope Farm', 'Late Bloom Farm'],
  camp: ['Waypoint Camp', 'Hopeful Hollow', 'Lantern Rest', 'Signpost Camp'],
};

// looks: skin, hair (colour), style, hat, hatC, beard, top, bottom, boots, apron, build ('normal'|'short'|'stout'), item
const SMITHS = [
  { name: 'Brannoc Ironhand', look: { skin: '#e8b080', hair: '#5a3a24', style: 'bald', beard: '#8a4a24', top: '#5a6070', bottom: '#3a3448', apron: '#7a4a2a', item: 'hammer' },
    lines: ['Bring me scrap, I\'ll bring you an edge.', 'Steel remembers every swing.', 'That blade\'s seen some miles.', 'More scrap, more bite.'] },
  { name: 'Greta Emberbraid', look: { skin: '#f0c098', hair: '#d86a2a', style: 'braids', top: '#8a3a2a', bottom: '#4a3a30', apron: '#6a4422', item: 'hammer' },
    lines: ['Hot forge, sharp blade!', 'Scrap is just steel waiting for a purpose.', 'Mind the sparks, dear.', 'Let\'s make you dangerous.'] },
  { name: 'Old Tamsin', look: { skin: '#d8a07a', hair: '#e0e0e8', style: 'bun', top: '#4a5a6a', bottom: '#3a3a44', apron: '#5a3a20', item: 'hammer' },
    lines: ['Sixty years at this anvil.', 'Patience tempers steel and spirit.', 'Slow strokes make strong edges.', 'Back again? Good.'] },
  { name: 'Dvalin Stonebeard', look: { skin: '#e0a070', hair: '#c8783a', style: 'short', hat: 'helmet', beard: '#c8783a', top: '#6a5a3a', bottom: '#4a3a2a', apron: '#5a3a20', build: 'stout', item: 'hammer' },
    lines: ['Dwarven edge, human price!', 'Ha! That scrap will do nicely.', 'Hit harder, live longer.', 'My beard is fireproof. Mostly.'] },
  { name: 'Rook', look: { skin: '#c89070', hair: '#2a2a34', style: 'short', hat: 'hood', hatC: '#2a2a34', top: '#3a3a44', bottom: '#2a2a30', apron: '#4a3020', item: 'hammer' },
    lines: ['...Scrap. Then we talk.', 'I don\'t ask where the scrap comes from.', 'Sharp enough to cut a contract.', 'Make it count.'] },
];
const MERCHANTS = [
  { name: 'Pip the Peddler', awning: '#c83a3a', stock: [['potion'], ['bomb'], ['tonic'], ['elixir'], ['feather']],
    look: { skin: '#f0c098', hair: '#6a4a2a', style: 'short', hat: 'cap', hatC: '#3a8a4a', top: '#c8a060', bottom: '#4a5a7a', item: 'pack' },
    lines: ['Potions! Bombs! Tonics! Step right up!', 'Everything must go! Well, some things.', 'Coins for comfort, friend!', 'Best prices this side of the gate!'] },
  { name: 'Madame Orla', awning: '#8a3ab8', stock: [['potion', 24], ['elixir', 70], ['tonic'], ['ward'], ['feather', 140]],
    look: { skin: '#c88a6a', hair: '#2a1a2a', style: 'long', hat: 'headwrap', hatC: '#8a3ab8', top: '#5a2a6a', bottom: '#3a2a4a' },
    lines: ['My brews mend body and spirit.', 'A potion a day keeps the Ghost away.', 'Brewed fresh this morning.', 'Careful, the green one fizzes.'] },
  { name: 'Gus Gearbottom', awning: '#4a7a9a', stock: [['bomb', 32], ['whetstone', 52], ['ward'], ['potion']],
    look: { skin: '#e8b080', hair: '#a0a0a8', style: 'short', hat: 'cap', hatC: '#6a5a4a', beard: '#a0a0a8', top: '#7a6a4a', bottom: '#4a4a54', apron: '#4a4a54' },
    lines: ['Bombs! Handle with care. Or don\'t!', 'Whetstones, good for one sharpening.', 'Tinkering is my trade.', 'Boom sells. Boom always sells.'] },
  { name: 'Zara Sandstrider', awning: '#e0a030', stock: [['tonic', 40], ['potion'], ['whetstone'], ['bomb'], ['elixir']],
    look: { skin: '#a8704a', hair: '#2a1a14', style: 'long', hat: 'headwrap', hatC: '#e0c080', top: '#c8743c', bottom: '#6a4a2a', item: 'staff' },
    lines: ['Goods from every corner of the map.', 'The desert taught me to travel light.', 'Tonics for the long road.', 'Coin talks. I listen.'] },
  { name: 'Old Moss', awning: '#4a8a4a', stock: [['potion'], ['elixir'], ['tonic'], ['whetstone'], ['ward'], ['bomb']],
    look: { skin: '#d0a080', hair: '#d8d8c8', style: 'bald', hat: 'hood', hatC: '#4a6a3a', beard: '#d8d8c8', top: '#5a6a4a', bottom: '#3a4a30', item: 'staff' },
    lines: ['Hm? Oh, a customer.', 'Moss grows on rolling stones too, you know.', 'Take what you need.', 'I have a little of everything.'] },
];
const VILLAGERS = {
  farmer: { name: 'Farmer', look: { skin: '#e0a878', hair: '#8a5a2a', style: 'short', hat: 'straw', top: '#c8b070', bottom: '#4a6aa0', item: 'pitchfork' },
    lines: ['Planted forty applications this spring. Three sprouted.', 'Rejections are good for the soul, they say. So is rain.', 'My cousin got hired through networking. At a barn dance.', 'Follow up after a week. Same as checking the tomatoes.',
      'Don\'t eat the purple mushrooms past the swamp.', 'Hard work is never wasted. It just ripens slow.', 'That ATS Slime got into my cellar again.', 'Hay is for horses. Hope is for heroes.'] },
  elder: { name: 'Elder', look: { skin: '#e0b090', hair: '#e8e8f0', style: 'bald', beard: '#f0f0f8', top: '#7a6a8a', bottom: '#4a4058', item: 'staff' },
    lines: ['In my day we applied by carrier pigeon.', 'A cover letter is a love letter to a stranger.', 'The Ghosting Ghost has haunted this land for ages.', 'Every no clears the road to a yes.',
      'Rest while you can, young one.', 'I once interviewed with a dragon. Lovely fellow. Never called back.', 'Keep your sword sharp and your resume sharper.', 'The Golden Castle is real. I have seen its light.'] },
  child: { name: 'Child', look: { skin: '#f0c098', hair: '#e0b040', style: 'spiky', top: '#e05a5a', bottom: '#4a5a8a', build: 'short' },
    lines: ['Are you a real hero?!', 'When I grow up I want to be a Senior Hero!', 'I found a shiny coin in a crate!', 'Smash the pots! Mama says it is fine out there.',
      'What is a job market? Can I buy candy there?', 'The blacksmith let me hold a hammer once.', 'Bet you can\'t jump over the well!', 'Bats say weird words. SYNERGY!'] },
  guard: { name: 'Guard', look: { skin: '#d8a07a', hair: '#3a2a20', style: 'short', hat: 'helmet', top: '#a83a3a', bottom: '#4a4a5a', item: 'spear' },
    lines: ['Keep your blade up past the gate.', 'Monsters get tougher further out. Upgrade your gear.', 'Saw a Gatekeeper block a fireball with its face.', 'Strike from above. Shields don\'t cover the top.',
      'Quiet night. Too quiet.', 'Crates out there hide scrap. The smith turns it into sharpness.', 'Nine hours on shift. No overtime.', 'Stay safe out there, applicant.'] },
  bard: { name: 'Bard', look: { skin: '#f0c098', hair: '#8a4a2a', style: 'short', hat: 'pointy', hatC: '#3a8a5a', top: '#d0a030', bottom: '#6a3a8a', item: 'lute' },
    lines: ['Oh, the recruiter never wrote back...', 'I am composing a ballad of your quest!', 'What rhymes with resume? Nothing. Nothing does.', 'Tips for the bard? Coins and kind words.',
      'Every hero\'s story has a slow middle.', 'Apply, apply, and apply once more...', 'The Imp\'s phone screen lasted three verses.', 'Your theme song is coming along nicely.'] },
  innkeeper: { name: 'Innkeeper', look: { skin: '#e8b080', hair: '#8a4a2a', style: 'bun', top: '#f0e0c0', bottom: '#5a4a3a', apron: '#f8f8f0', item: 'mug' },
    lines: ['Rooms are free for heroes. Soup is not. Kidding!', 'A hot meal fixes a bad interview. Mostly.', 'A recruiter stayed here once. Never checked out.', 'Rest up. The road is long.',
      'Breakfast at dawn. Coffee is always on.', 'Mind the cellar stairs.', 'There is a corkboard of jobs by the door.', 'Come back anytime, hear?'] },
  scholar: { name: 'Scholar', look: { skin: '#e0b090', hair: '#5a3a2a', style: 'long', top: '#3a4a8a', bottom: '#3a4a8a', item: 'book' },
    lines: ['Tailor your skills to the posting. Mirror the keywords.', 'Quantify your impact. Slew 40 slimes beats slew slimes.', 'I am writing a treatise on the Lowball Goblin.', 'Statistically, persistence wins.',
      'A good question at the end of an interview is gold.', 'The Reorg Warlock bends the very laws of gravity.', 'Read up on a company before its boss fight.', 'Knowledge is power. So are bombs.'] },
  traveler: { name: 'Traveler', look: { skin: '#c89070', hair: '#4a3a2a', style: 'short', hat: 'hood', hatC: '#7a5a3a', top: '#6a7a4a', bottom: '#4a4a3a', item: 'pack' },
    lines: ['Came down from the Snow Peaks. Cold out there.', 'The sky islands float on pure optimism.', 'Heard there is work in the desert. Hot work.', 'Never travel without a potion.',
      'The merchant here has fair prices. Mostly.', 'I have been between quests a while. It happens.', 'Every map ends at a locked gate. Then it grows.', 'Safe travels, friend.'] },
};
const VILLAGER_IDS = Object.keys(VILLAGERS);

/* ---------------- town segments (built from the level list, one after every 5th level) ---------------- */
function buildTowns(segs) {
  const towns = [];
  for (let k = 1; k * TOWN_EVERY <= segs.length; k++) {
    const prev = segs[k * TOWN_EVERY - 1];
    const id = '__town_' + k;
    const seed = hashStr(String(prev.zone.id) + '|town|' + k);
    const rng = makeRng(seed);
    const kind = TOWN_KINDS[(k - 1) % TOWN_KINDS.length];
    const names = TOWN_NAMES[kind];
    const name = names[Math.floor((k - 1) / TOWN_KINDS.length) % names.length];
    const pool = VILLAGER_IDS.slice();
    if (kind === 'inn') pool.splice(pool.indexOf('innkeeper'), 1);
    const n = rng.int(2, 5);
    const villagers = kind === 'inn' ? ['innkeeper'] : [];
    while (villagers.length < n && pool.length) villagers.push(pool.splice(Math.floor(rng.next() * pool.length), 1)[0]);
    const T = { k, kind, name, smith: (k - 1) % SMITHS.length, merchant: (k + 1) % MERCHANTS.length, villagers };
    towns.push({
      kind: 'town', town: T, zone: { id, cleared: true }, idx: prev.idx, x0: 0, len: TOWN_LEN, biome: prev.biome,
      milestone: 'town', seed, mods: new Set(), boss: null, round: 1, company: name, seq: prev.seq, color: '#c8a060',
      title: name, challenge: { type: 'none' }, extras: { hazards: [], foes: [], elite: 0, warlocks: 0, hazardCount: 0 },
      key: 't|' + id + '|' + seed,
    });
  }
  return towns;
}

function isTown(seg) { return !!(seg && seg.kind === 'town'); }

/* ---------------- town layout ---------------- */
function generateTownGeo(seg) {
  const len = seg.len, T = seg.town, rng = makeRng((seg.seed ^ 0x70A1) >>> 0);
  const geo = newGeo(len);
  geo.hazards = []; geo.hzCols = new Set(); geo.breakables = []; geo.npcs = [];
  for (let c = 0; c < len; c++) geo.heights[c] = 3;
  const gy = surfY(3), X = (c) => c * TILE + 8;
  const prop = (type, c, extra) => geo.props.push(Object.assign({ type, town: true, x: X(c), y: gy }, extra || {}));
  geo.checkpoints.push({ x: X(2), y: gy, kind: 'start' });
  prop('townGate', 0, { side: -1, open: false }); // the village's edges (2026-12-19): closed to the west
  prop('townGate', len - 2, { side: 1, open: true }); // open to the east, where you walk out
  prop('startPost', 2);
  prop('sign', 5, { town: false, text: 'Welcome to ' + T.name + '. Rest, trade at the stalls, sharpen your weapon. The road goes on to the east.' });

  // buildings for the kind of rest stop
  const b = (type, c, v) => prop(type, c, { v: v || 0 });
  switch (T.kind) {
    case 'town': b('house', 11, 0); b('well', 19); b('house', 26, 1); b('house', 66, 2); break;
    case 'inn': b('inn', 13); b('logseat', 22); b('haystack', 25); b('house', 66, 1); break;
    case 'farm': b('barn', 12); b('crops', 22); b('haystack', 27); b('fence', 64); b('house', 68, 0); break;
    case 'camp': b('tent', 10, 0); b('campfire', 15); b('logseat', 18); b('tent', 24, 1); b('campfire', 64); b('tent', 68, 2); break;
    default: break;
  }
  // the smithy and the market stall
  b('smithy', 35, T.smith);
  prop('smithAnvil', 39);
  b('stall', 52, T.merchant);
  // lamp posts (lights in the dark)
  for (const c of [8, 30, 46, 58]) { prop('lamp', c); }
  prop('sign', len - 4, { town: false, text: 'The road onward. Walk east to return to the world map.' });
  geo.exitX = (len - 2) * TILE;

  // people: the smith by the anvil, the merchant behind the stall, villagers about town
  geo.npcs.push({ role: 'smith', v: T.smith, x: X(40) + 4, fixed: true });
  geo.npcs.push({ role: 'merchant', v: T.merchant, x: X(52), fixed: true });
  const spots = [16, 21, 28, 44, 48, 60, 63];
  for (let i = spots.length - 1; i > 0; i--) { const j = Math.floor(rng.next() * (i + 1)); [spots[i], spots[j]] = [spots[j], spots[i]]; }
  T.villagers.forEach((id, i) => geo.npcs.push({ role: 'villager', id, x: X(spots[i % spots.length]), range: 10 + rng.int(0, 18) }));

  const propCols = new Set(geo.props.map((p) => Math.floor(p.x / TILE)));
  addDecos(geo, rng, seg.biome, 1, len - 1, (cc) => propCols.has(cc) || propCols.has(cc - 1) || propCols.has(cc + 1));
  return geo;
}

function makeTownNpcs(geo) {
  return (geo.npcs || []).map((n) => {
    const def = n.role === 'smith' ? SMITHS[n.v] : n.role === 'merchant' ? MERCHANTS[n.v] : VILLAGERS[n.id];
    return { role: n.role, v: n.v, id: n.id, def, x: n.x, home: n.x, range: n.range || 0, fixed: !!n.fixed, face: -1, tx: null, wait: 60 + Math.floor(Math.random() * 120), walk: false, t: Math.floor(Math.random() * 100), li: Math.floor(Math.random() * def.lines.length), bubble: null, quiet: 0 };
  });
}

/* ---------------- per-frame town update ---------------- */
function updateTown(entry) {
  const rt = entry.rt, geo = entry.geo, h = G.hero, hx = h.x + h.w / 2;
  let near = null, nd = 40;
  for (const n of rt.npcs) { const d = Math.abs(n.x - hx); if (d < nd) { nd = d; near = n; } }
  for (const n of rt.npcs) {
    n.t++;
    n.walk = false;
    if (n.quiet > 0) n.quiet--;
    if (n.bubble) { n.bubble.t++; if (n.bubble.t > n.bubble.len || (n !== near && n.bubble.t > 30 && Math.abs(n.x - hx) > 70)) n.bubble = null; }
    const close = Math.abs(n.x - hx) < 56 && h.dead === 0;
    if (close) n.face = hx > n.x ? 1 : -1;
    else if (!n.fixed) {
      if (n.wait > 0) n.wait--;
      else if (n.tx == null) { n.tx = n.home + (Math.random() * 2 - 1) * n.range; }
      else if (Math.abs(n.tx - n.x) < 0.5) { n.tx = null; n.wait = 90 + Math.floor(Math.random() * 200); }
      else { const dir = Math.sign(n.tx - n.x); n.x += dir * 0.35; n.face = dir; n.walk = true; }
    } else if (n.t % 240 === 0) n.face = -n.face;
  }
  // the nearest person says something; one bubble at a time
  if (near && !near.bubble && near.quiet <= 0 && !G.shop) {
    for (const n of rt.npcs) if (n !== near) n.bubble = null;
    near.bubble = { text: near.def.lines[near.li % near.def.lines.length], t: 0, len: 200 };
    near.li++; near.quiet = 240;
  }
  if (rt.smithT > 0) rt.smithT--;
  // leaving: walk off the east edge
  if (!rt.leaving && geo.exitX != null && hx > geo.exitX && h.dead === 0) {
    rt.leaving = true; G.lockHero = true;
    G.fade = { t: 0, len: 40, color: '#000000', peak: 20, mid: () => toMapImpl() };
  }
}

/* ---------------- blacksmith and merchant menus ---------------- */
function openShop(kind) {
  const T = G.level && G.level.town;
  if (!T) return;
  G.shop = { kind, sel: 0, t: 0, note: '', noteT: 0, noteGood: true, who: kind === 'smith' ? SMITHS[T.smith] : MERCHANTS[T.merchant] };
  if (G.hero) G.hero.vx = 0;
  Sound.sfx('menuSelect');
}
function closeShop() { G.shop = null; Sound.sfx('menuMove'); }

function shopRows() {
  const s = G.shop;
  if (s.kind === 'smith') return G.gear && G.gear.tier > 0 ? ['upgrade', 'refit', 'leave'] : ['upgrade', 'leave']; // refit: 57-gear.js
  return s.who.stock.map((e) => e[0]).concat(['leave']);
}
function shopPrice(e) { return e[1] || ITEMS[e[0]].price; }

function shopNote(text, good) { const s = G.shop; s.note = text; s.noteT = 150; s.noteGood = good; }

function updateShop(P) {
  const s = G.shop;
  s.t++; if (s.noteT > 0) s.noteT--;
  const rows = shopRows();
  if (P.pause || P.quit) { closeShop(); return; }
  if (P.up || P.left) { s.sel = (s.sel + rows.length - 1) % rows.length; Sound.sfx('menuMove'); }
  if (P.down || P.right) { s.sel = (s.sel + 1) % rows.length; Sound.sfx('menuMove'); }
  if (P.attack || P.start || P.jump || P.interact) shopChoose(rows[s.sel]);
}

function shopChoose(row) {
  const s = G.shop, st = G.stash;
  if (row === 'leave') { closeShop(); return; }
  if (row === 'refit') { G.shop = null; openGearPick('refit', 0); return; } // change a gear choice for coins
  if (s.kind === 'smith') {
    const cost = smithCost(st.smith);
    if (st.scrap < cost) { shopNote('You need ' + cost + ' scrap. You have ' + st.scrap + '.', false); Sound.sfx('clink'); return; }
    st.scrap -= cost; st.smith++;
    stashChanged();
    shopNote('Done! Your attacks now deal +' + Math.round(st.smith * SMITH_PCT * 100) + '% damage.', true);
    Sound.sfx('forge'); shake(2);
    const a = G.entry && G.entry.rt.props.find((p) => p.type === 'smithAnvil');
    if (a) { sparks(a.x, a.y - 14, 18, ['#ffffff', '#ffd060', '#ff8a2a'], 3); G.entry.rt.smithT = 40; }
    return;
  }
  const e = s.who.stock.find((x) => x[0] === row);
  if (!e) return;
  const price = shopPrice(e), it = ITEMS[row];
  if (st.coins < price) { shopNote('Not enough coins: ' + it.name + ' costs ' + price + '.', false); Sound.sfx('clink'); return; }
  const why = hotbarNoRoom(row);
  if (why) { shopNote(why === 'max' ? 'You can carry ' + STACK_MAX + ' ' + it.name + ' at most.' : 'Hotbar full. Use something first.', false); Sound.sfx('clink'); return; }
  st.coins -= price;
  const slot = hotbarAdd(row);
  stashChanged();
  shopNote('Bought ' + it.name + '. It is on key ' + (slot + 1) + '.', true);
  Sound.sfx('coin');
}

/* ---------------- drawing: people ---------------- */
const NPC_SPR = new Map();
/** A 20x34 person (plus outline) facing right; frame 1 blinks. */
function npcSprite(look, frame) {
  const key = JSON.stringify(look) + '|' + frame;
  let s = NPC_SPR.get(key);
  if (s) return s;
  const c = makeCanvas(22, 36);
  const g = ctx2d(c), P = painter(g);
  const d = { r: (x, y, w, h, col) => P.r(x + 1, y + 1, w, h, col), p: (x, y, col) => P.p(x + 1, y + 1, col), disk: (x, y, r, col) => P.disk(x + 1, y + 1, r, col) };
  const L = Object.assign({ skin: '#e8b080', hair: '#5a3a24', style: 'short', hat: 'none', hatC: '#6a4a2a', beard: null, top: '#6a7a9a', bottom: '#3a3448', boots: '#3a2a20', apron: null, build: 'normal', item: 'none' }, look);
  const build = L.build;
  const headT = build === 'short' ? 15 : build === 'stout' ? 12 : 9;
  const torT = headT + 8, torH = build === 'short' ? 5 : build === 'stout' ? 7 : 9;
  const legT = torT + torH, legH = 31 - legT;
  const tw = build === 'stout' ? 10 : 8, tx = build === 'stout' ? 5 : 6;
  const topD = shade(L.top, -0.28);
  // back item: pack
  if (L.item === 'pack') { d.r(tx - 3, torT, 4, 7, '#8a6a3a'); d.r(tx - 3, torT, 4, 1, '#a8844a'); }
  // back arm
  d.r(tx - 1, torT + 1, 2, 6, topD); d.r(tx - 1, torT + 7, 2, 1, L.skin);
  // legs + boots
  d.r(tx + 1, legT, 2, legH, shade(L.bottom, -0.25)); d.r(tx + 4, legT, 2, legH, L.bottom);
  d.r(tx, 31, 3, 2, L.boots); d.r(tx + 4, 31, 3, 2, L.boots);
  // torso
  d.r(tx, torT, tw, torH, L.top); d.r(tx, torT, 2, torH, topD); d.r(tx, torT + torH - 2, tw, 1, '#5a4030');
  if (L.apron) { d.r(tx + 2, torT + 2, tw - 2, torH + 2, L.apron); d.r(tx + 2, torT + 2, tw - 2, 1, shade(L.apron, 0.25)); }
  // front arm + hand
  const ax = tx + tw - 1;
  d.r(ax, torT + 1, 2, 6, L.top); d.r(ax, torT + 7, 2, 2, L.skin);
  // head
  d.r(6, headT, 8, 8, L.skin); d.r(6, headT, 2, 8, shade(L.skin, -0.15));
  if (frame === 1) d.r(11, headT + 4, 2, 1, '#2a1a2a'); else { d.r(12, headT + 3, 1, 2, '#1a1020'); d.p(11, headT + 3, '#ffffff'); }
  d.p(13, headT + 5, shade(L.skin, -0.2)); d.r(11, headT + 6, 2, 1, shade(L.skin, -0.3));
  // hair
  switch (L.style) {
    case 'bald': d.r(6, headT + 2, 2, 3, L.hair); break;
    case 'long': d.r(6, headT - 1, 8, 3, L.hair); d.r(5, headT, 3, 10, L.hair); break;
    case 'braids': d.r(6, headT - 1, 8, 3, L.hair); d.r(6, headT, 2, 5, L.hair); d.r(4, headT + 3, 2, 9, L.hair); d.r(4, headT + 12, 2, 1, '#f0c040'); break;
    case 'bun': d.r(6, headT - 1, 8, 3, L.hair); d.r(6, headT, 2, 4, L.hair); d.r(4, headT - 2, 4, 3, L.hair); break;
    case 'spiky': d.r(6, headT - 1, 8, 3, L.hair); d.r(6, headT, 2, 4, L.hair); d.p(7, headT - 2, L.hair); d.p(10, headT - 2, L.hair); d.p(13, headT - 2, L.hair); break;
    default: d.r(6, headT - 1, 8, 3, L.hair); d.r(6, headT, 2, 5, L.hair);
  }
  if (L.beard) { d.r(10, headT + 5, 5, 4, L.beard); d.r(11, headT + 9, 3, 2, L.beard); d.r(11, headT + 4, 4, 1, L.beard); }
  // hats
  const hc = L.hatC;
  switch (L.hat) {
    case 'straw': d.r(6, headT - 4, 8, 3, '#e0b850'); d.r(6, headT - 2, 8, 1, '#a04030'); d.r(3, headT - 1, 14, 2, '#e8c860'); break;
    case 'hood': d.r(5, headT - 2, 10, 4, hc); d.r(5, headT, 3, 9, hc); d.r(13, headT, 2, 2, hc); break;
    case 'cap': d.r(6, headT - 2, 8, 3, hc); d.r(13, headT, 3, 1, shade(hc, -0.25)); break;
    case 'helmet': d.r(5, headT - 2, 10, 4, '#9aa4b8'); d.r(5, headT + 2, 2, 4, '#9aa4b8'); d.r(7, headT - 2, 5, 1, '#d0d8e8'); d.r(12, headT + 2, 1, 3, '#9aa4b8'); break;
    case 'pointy': d.r(6, headT - 2, 8, 3, hc); d.r(3, headT - 4, 5, 2, hc); d.r(11, headT - 7, 1, 5, '#f0f0f0'); break;
    case 'headwrap': d.r(5, headT - 2, 10, 4, hc); d.r(13, headT - 3, 3, 2, hc); d.r(5, headT - 1, 10, 1, shade(hc, 0.25)); break;
    default: break;
  }
  // held items (front hand at ax, torT + 7)
  const hy = torT + 7;
  switch (L.item) {
    case 'pitchfork': d.r(ax + 2, hy - 18, 1, 24, '#8a5a2a'); d.r(ax + 1, hy - 19, 3, 1, '#9aa0a8'); d.r(ax + 1, hy - 22, 1, 3, '#9aa0a8'); d.r(ax + 3, hy - 22, 1, 3, '#9aa0a8'); d.r(ax + 2, hy - 22, 1, 3, '#9aa0a8'); break;
    case 'staff': d.r(ax + 2, hy - 17, 1, 23, '#7a5a3a'); d.r(ax + 1, hy - 19, 3, 2, '#5a3a1a'); break;
    case 'spear': d.r(ax + 2, hy - 20, 1, 26, '#8a5a2a'); d.r(ax + 1, hy - 23, 3, 3, '#c8d0e0'); d.p(ax + 2, hy - 24, '#c8d0e0'); break;
    case 'lute': d.disk(ax + 1, hy + 1, 3, '#a8743a'); d.p(ax + 1, hy + 1, '#3a2010'); d.r(ax + 3, hy - 6, 1, 6, '#6a4422'); break;
    case 'hammer': d.r(ax + 1, hy - 3, 1, 8, '#6a4422'); d.r(ax - 1, hy - 5, 5, 3, '#7a7a8a'); d.r(ax - 1, hy - 5, 5, 1, '#a8a8b8'); break;
    case 'book': d.r(ax, hy - 2, 4, 5, '#7a3a2a'); d.r(ax + 1, hy - 1, 3, 3, '#f0e8d0'); break;
    case 'mug': d.r(ax + 1, hy - 1, 3, 4, '#c8a060'); d.r(ax + 1, hy - 2, 3, 1, '#ffffff'); d.p(ax + 4, hy, '#a8844a'); break;
    default: break;
  }
  outlineCanvas(c, '#140c1c');
  s = { r: c, l: flipCanvas(c) };
  NPC_SPR.set(key, s);
  return s;
}

function drawTownNpcs(g, rt, cx, cy) {
  for (const n of rt.npcs || []) {
    const x = Math.round(n.x - cx), y = Math.round(surfY(3) - cy);
    if (x < -30 || x > W + 30) continue;
    const blink = n.t % 200 < 6 ? 1 : 0;
    const s = npcSprite(n.def.look, blink);
    const bob = n.walk ? (Math.floor(n.t / 8) % 2) : (n.t % 90 < 45 ? 0 : 1);
    g.drawImage(n.face > 0 ? s.r : s.l, x - 11, y - 35 + bob);
    // the smith hammers after an upgrade
    if (n.role === 'smith' && rt.smithT > 0 && rt.smithT % 10 < 5) painter(g).r(x + (n.face > 0 ? 6 : -8), y - 24, 3, 3, '#ffd060');
  }
}

function drawTownBubbles(g, rt, cx, cy) {
  for (const n of rt.npcs || []) {
    if (!n.bubble) continue;
    const b = n.bubble;
    const a = clamp(Math.min(b.t / 6, (b.len - b.t) / 12), 0, 1);
    if (a <= 0) continue;
    const lines = wrapText(b.text, 104, 'small');
    const tw = Math.max(...lines.map((l) => textWidth(l, 'small'))) + 8, th = lines.length * 7 + 5;
    // above the head, and above the hero's "↑ SHARPEN / TRADE / READ" prompt when it shows
    const nx = Math.round(n.x - cx), top = Math.round(surfY(3) - cy) - 38 - (G.interactTarget ? 11 : 0);
    // (off the hero, jumping beside or over them: out to either side of the speaker, or under the ground. windowSpot)
    const fit = (v) => clamp(v, 2, W - tw - 2), up = top - th - 4, under = Math.round(surfY(3) - cy) + 7;
    const at = windowSpot(b, tw, th + 2, [[fit(nx - Math.round(tw / 2)), up], [fit(nx - tw + 7), up], [fit(nx - 7), up], [fit(nx - Math.round(tw / 2)), under]], heroRect()), bx = at.x, by = at.y;
    g.globalAlpha = a * at.a;
    const d = painter(g);
    d.r(bx, by, tw, th, '#140c1c'); d.r(bx + 1, by + 1, tw - 2, th - 2, '#f8f0e0');
    const tx = clamp(nx, bx + 4, bx + tw - 5);
    const tail = (o, i, w, c) => d.r(tx + o, by === under ? by - i : by + th - 1 + i, w, 1, c); // (under the ground it points up)
    [5, 3, 1].forEach((w, i) => { tail(-(w >> 1) - 1, i, w + 2, '#140c1c'); tail(-(w >> 1), i, w, '#f8f0e0'); });
    tail(0, 3, 1, '#140c1c');
    lines.forEach((l, i) => drawText(g, l, bx + 4, by + 3 + i * 7, '#2a2030'));
    g.globalAlpha = 1;
  }
}

/* ---------------- drawing: buildings ---------------- */
const HOUSE_COLORS = [['#e8d8b8', '#b04a3a'], ['#d8e0e8', '#4a6a9a'], ['#f0e0c8', '#6a8a4a']];
const TENT_COLORS = ['#c84a3a', '#3a7ac8', '#d8a030'];

function stepRoof(d, L, B, w, rows, col, dark) {
  for (let i = 0; i < rows; i++) { const inset = i * 2; d.r(L + inset, B - i, w - inset * 2, 1, i % 3 === 0 ? dark : col); }
}

function drawTownProp(g, p, x, y, rt) {
  const d = painter(g), v = p.v || 0, OL = '#140c1c';
  switch (p.type) {
    case 'house': {
      const [wall, roof] = HOUSE_COLORS[v % HOUSE_COLORS.length], L = x - 28, B = y;
      d.r(L + 3, B - 31, 50, 31, OL); d.r(L + 4, B - 30, 48, 30, wall);
      d.r(L + 4, B - 30, 48, 2, '#6a4422'); d.r(L + 4, B - 2, 48, 2, '#6a4422'); for (const bx of [4, 26, 50]) d.r(L + bx, B - 30, 2, 30, '#6a4422');
      stepRoof(d, L - 1, B - 31, 58, 14, roof, shade(roof, -0.3));
      d.r(L + 40, B - 48, 6, 12, '#7a6a6a'); d.r(L + 39, B - 49, 8, 2, '#5a4a4a');
      d.r(L + 19, B - 17, 12, 17, OL); d.r(L + 20, B - 16, 10, 16, '#6a4422'); d.p(L + 28, B - 8, '#f0c040');
      for (const wx of [8, 36]) { d.r(L + wx - 1, B - 23, 10, 9, OL); d.r(L + wx, B - 22, 8, 7, '#ffe8a0'); d.r(L + wx + 3, B - 22, 1, 7, '#6a4422'); d.r(L + wx, B - 19, 8, 1, '#6a4422'); }
      if (G.t % 24 === 0 && rt) G.particles.push({ x: p.x + 15, y: p.y - 50, vx: 0.15, vy: -0.4, life: 60, max: 60, c: '#9a9098', s: 2, g: -0.002 });
      break;
    }
    case 'inn': {
      const L = x - 42, B = y;
      d.r(L + 3, B - 49, 78, 49, OL); d.r(L + 4, B - 48, 76, 48, '#e8d0a8');
      d.r(L + 4, B - 26, 76, 2, '#6a4422'); for (const bx of [4, 40, 78]) d.r(L + bx, B - 48, 2, 48, '#6a4422');
      stepRoof(d, L - 2, B - 49, 88, 17, '#8a4a3a', '#5a2a20');
      d.r(L + 60, B - 70, 7, 14, '#7a6a6a');
      d.r(L + 33, B - 21, 18, 21, OL); d.r(L + 34, B - 20, 16, 20, '#7a4a2a'); d.r(L + 41, B - 20, 2, 20, '#5a3018');
      for (const [wx, wy] of [[10, 44], [58, 44], [10, 20], [60, 20]]) { d.r(L + wx - 1, B - wy - 1, 12, 10, OL); d.r(L + wx, B - wy, 10, 8, '#ffe8a0'); d.r(L + wx + 4, B - wy, 2, 8, '#6a4422'); }
      // hanging sign
      d.r(L + 76, B - 40, 14, 2, '#3a2a20'); d.r(L + 82, B - 38, 1, 3, '#3a2a20');
      d.r(L + 76, B - 35, 14, 10, OL); d.r(L + 77, B - 34, 12, 8, '#c8a060');
      d.r(L + 80, B - 32, 4, 4, '#f0e0c0'); d.r(L + 84, B - 31, 1, 2, '#f0e0c0'); d.r(L + 80, B - 33, 4, 1, '#ffffff');
      drawText(g, 'INN', L + 42, B - 60, '#fff0a0', { align: 'center', outline: OL });
      break;
    }
    case 'barn': {
      const L = x - 35, B = y;
      d.r(L + 3, B - 37, 64, 37, OL); d.r(L + 4, B - 36, 62, 36, '#a83a2a');
      for (let i = 0; i < 62; i += 6) d.r(L + 4 + i, B - 36, 1, 36, '#8a2a20');
      stepRoof(d, L - 1, B - 37, 72, 16, '#6a2a24', '#4a1a18');
      d.r(L + 22, B - 26, 26, 26, '#f0e8e0'); d.r(L + 24, B - 24, 22, 24, '#8a2a20');
      d.line(L + 24, B - 24, L + 45, B - 1, '#f0e8e0'); d.line(L + 45, B - 24, L + 24, B - 1, '#f0e8e0');
      d.r(L + 30, B - 46, 10, 8, '#f0e8e0'); d.r(L + 31, B - 45, 8, 6, '#3a2020');
      break;
    }
    case 'tent': {
      const c = TENT_COLORS[v % TENT_COLORS.length], L = x - 18, B = y;
      for (let i = 0; i < 24; i++) { const w = 4 + Math.round(i * 1.3); d.r(x - Math.floor(w / 2) - 1, B - 24 + i, w + 2, 1, OL); d.r(x - Math.floor(w / 2), B - 24 + i, w, 1, i % 6 < 3 ? c : '#f0e8d8'); }
      d.r(x - 4, B - 12, 8, 12, '#2a1a14'); d.r(x - 1, B - 30, 2, 7, '#6a4422'); d.r(x + 1, B - 30, 4, 3, c);
      void L;
      break;
    }
    case 'smithy': {
      const L = x - 30, B = y;
      d.r(L + 3, B - 37, 56, 37, OL); d.r(L + 4, B - 36, 54, 36, '#7a7480');
      for (let r = 0; r < 6; r++) for (let c = 0; c < 9; c++) d.r(L + 4 + c * 6 + (r % 2) * 3, B - 36 + r * 6, 5, 5, (r + c) % 3 ? '#8a8490' : '#6a6470');
      stepRoof(d, L, B - 37, 62, 10, '#4a4a5a', '#3a3a48');
      d.r(L + 44, B - 56, 8, 18, '#5a5460'); d.r(L + 43, B - 57, 10, 2, '#3a3440');
      // forge mouth
      const fl = G.t % 12 < 6;
      d.r(L + 13, B - 21, 20, 21, OL); d.r(L + 14, B - 20, 18, 20, '#2a1a14');
      d.r(L + 16, B - 10, 14, 10, fl ? '#ff8a2a' : '#ffa040'); d.r(L + 18, B - 14, 10, 5, fl ? '#ffd060' : '#ffb040'); d.r(L + 20, B - 6, 6, 6, '#fff0a0');
      if (G.t % 10 === 0) G.particles.push({ x: p.x + 18, y: p.y - 58, vx: 0.1, vy: -0.5, life: 60, max: 60, c: '#6a6a6a', s: 2, g: -0.002 });
      drawText(g, 'SMITH', L + 31, B - 49, '#ffd0a0', { align: 'center', outline: OL });
      break;
    }
    case 'stall': {
      const M = MERCHANTS[v % MERCHANTS.length], L = x - 22, B = y;
      d.r(L + 2, B - 36, 3, 36, '#5a3a20'); d.r(L + 39, B - 36, 3, 36, '#5a3a20');
      for (let i = 0; i < 44; i += 4) { d.r(L + i, B - 40, 4, 9, OL); d.r(L + i, B - 39, 4, 7, (i / 4) % 2 ? '#f0e8d8' : M.awning); d.r(L + i + 1, B - 32, 2, 1, (i / 4) % 2 ? '#f0e8d8' : M.awning); }
      d.r(L + 1, B - 15, 42, 15, OL); d.r(L + 2, B - 14, 40, 14, '#a8743a'); d.r(L + 2, B - 14, 40, 2, '#d8a868');
      for (let i = 0; i < 5; i++) { const ic = itemIcon(M.stock[i % M.stock.length][0]); g.drawImage(ic.c, L + 4 + i * 8, B - 24); }
      break;
    }
    case 'smithAnvil': {
      g.drawImage(Spr.anvil.r, x - 14, y - 16);
      if (rt && rt.smithT > 0) { const up = rt.smithT % 10 < 5; d.r(x + 2, y - (up ? 30 : 22), 2, 10, '#6a4422'); d.r(x - 2, y - (up ? 32 : 24), 10, 4, '#7a7a8a'); }
      break;
    }
    case 'well': d.r(x - 11, y - 12, 22, 12, OL); d.r(x - 10, y - 11, 20, 11, '#8a8490'); d.r(x - 10, y - 11, 20, 2, '#a8a4b0'); d.r(x - 9, y - 26, 2, 15, '#6a4422'); d.r(x + 7, y - 26, 2, 15, '#6a4422'); d.r(x - 12, y - 29, 24, 4, '#8a4a3a'); d.r(x - 1, y - 24, 1, 8, '#c8c0b0'); d.r(x - 3, y - 17, 5, 4, '#7a5a3a'); break;
    case 'haystack': d.ellipse(x, y - 7, 13, 8, OL); d.ellipse(x, y - 7, 12, 7, '#e0c050'); d.r(x - 8, y - 10, 5, 1, '#f0e080'); d.r(x + 2, y - 6, 6, 1, '#c8a838'); d.r(x - 12, y - 1, 24, 1, '#a88828'); break;
    case 'crops': for (let i = -32; i <= 32; i += 8) { d.r(x + i - 3, y - 2, 7, 2, '#5a3a20'); const t = Math.floor(G.t / 30 + i) % 2; d.r(x + i, y - 9, 1, 7, '#4a9a3a'); d.r(x + i - 2 + t, y - 7, 2, 2, '#6aba4a'); d.r(x + i + 1, y - 5, 2, 2, '#6aba4a'); } break;
    case 'fence': for (let i = -24; i <= 24; i += 8) d.r(x + i, y - 12, 2, 12, '#8a5a2a'); d.r(x - 24, y - 10, 50, 2, '#a8743a'); d.r(x - 24, y - 5, 50, 2, '#a8743a'); break;
    case 'logseat': d.r(x - 10, y - 6, 20, 6, OL); d.r(x - 9, y - 5, 18, 5, '#8a5a2a'); d.r(x - 9, y - 5, 18, 1, '#a8743a'); d.disk(x + 9, y - 3, 2, '#c8a060'); break;
    case 'campfire': {
      d.r(x - 8, y - 3, 16, 3, '#6a4422'); d.r(x - 6, y - 5, 12, 2, '#5a3018');
      const f = Math.floor(G.t / 5) % 3;
      d.r(x - 4, y - 9 - f, 8, 5 + f, '#ff6a2a'); d.r(x - 2, y - 12 - f, 5, 6, '#ffa040'); d.r(x - 1, y - 9, 3, 4, '#fff0a0');
      if (G.t % 6 === 0) G.particles.push({ x: p.x + (Math.random() - 0.5) * 6, y: p.y - 12, vx: (Math.random() - 0.5) * 0.3, vy: -0.7, life: 24, max: 24, c: Math.random() < 0.5 ? '#ffd060' : '#ff8a2a', s: 1, g: -0.01 });
      break;
    }
    case 'townGate': {
      // a wooden gate in a palisade at each end of the village (user request 2026-12-19: show where the map ends):
      // closed on the west edge, swung open on the east, where the road leads on
      const out = p.side; // -1: the west edge, 1: the east edge (the palisade runs off that way)
      for (let i = 0; i < 6; i++) {
        const sx = x + out * (16 + i * 6) - 2;
        d.r(sx - 1, y - 31, 7, 31, OL); d.r(sx, y - 30, 5, 30, '#7a4a22'); d.r(sx, y - 30, 1, 30, '#9a6a3a');
        d.tri(sx - 1, y - 30, sx + 2, y - 36, sx + 6, y - 30, OL); d.tri(sx, y - 30, sx + 2, y - 35, sx + 5, y - 30, '#8a5a2a');
      }
      d.r(x + out * 16 - 2, y - 22, out * 38, 2, '#5a3418'); // a rail along the stakes
      for (const px of [-13, 9]) { d.r(x + px - 1, y - 41, 7, 41, OL); d.r(x + px, y - 40, 5, 40, '#6a4422'); d.r(x + px, y - 40, 1, 40, '#8a5a32'); }
      d.r(x - 15, y - 44, 31, 5, OL); d.r(x - 14, y - 43, 29, 3, '#8a5a2a'); d.r(x - 14, y - 43, 29, 1, '#a87a4a'); // lintel
      if (p.open) {
        // doors swung outward, the road showing through
        d.r(x - 9, y - 32, 3, 32, OL); d.r(x - 8, y - 31, 2, 31, '#a8743a');
        d.r(x + 6, y - 32, 3, 32, OL); d.r(x + 7, y - 31, 2, 31, '#a8743a');
        d.r(x - 2, y - 51, 7, 7, OL); d.r(x - 1, y - 50, 5, 5, '#f0d890'); d.r(x, y - 48, 3, 1, '#6a4422'); d.p(x + 2, y - 49, '#6a4422'); d.p(x + 2, y - 47, '#6a4422'); // an arrow sign: onward
      } else {
        d.r(x - 9, y - 32, 18, 32, OL); d.r(x - 8, y - 31, 16, 31, '#8a5a2a');
        for (const lx of [-4, 0, 4]) d.r(x + lx, y - 31, 1, 31, '#6a3e1e');
        for (const ly of [26, 10]) d.r(x - 8, y - ly, 16, 2, '#4a4458');
        d.p(x - 1, y - 16, '#c8c0b0'); d.p(x + 1, y - 16, '#c8c0b0');
      }
      break;
    }
    case 'lamp': {
      d.r(x - 1, y - 28, 3, 28, OL); d.r(x, y - 27, 1, 27, '#4a4458'); d.r(x - 3, y - 2, 7, 2, '#4a4458');
      d.r(x - 3, y - 34, 7, 7, OL); d.r(x - 2, y - 33, 5, 5, G.t % 40 < 37 ? '#ffe8a0' : '#ffd070'); d.r(x - 3, y - 35, 7, 1, '#4a4458');
      break;
    }
    default: break;
  }
}

/* ---------------- drawing: the shop menu ---------------- */
function drawShop(g) {
  const s = G.shop;
  if (!s) return;
  g.fillStyle = 'rgba(10,6,20,0.55)'; g.fillRect(0, 0, W, H);
  const pw = 256, ph = 150, px = (W - pw) / 2, py = 14;
  panel(g, px, py, pw, ph, '#1e1830', '#c8a060');
  // portrait
  const look = s.who.look, spr = npcSprite(look, s.t % 160 < 6 ? 1 : 0);
  const d = painter(g);
  d.r(px + 6, py + 6, 46, 74, '#140c1c'); d.r(px + 7, py + 7, 44, 72, '#2a2440');
  g.imageSmoothingEnabled = false;
  g.drawImage(spr.r, 0, 0, 22, 36, px + 7, py + 8, 44, 72);
  const role = s.kind === 'smith' ? 'BLACKSMITH' : 'MERCHANT';
  const L = px + 58, R = px + pw - 6;
  drawText(g, role, L, py + 6, '#c8a060');
  drawText(g, fitText(s.who.name, pw - 66, 'big'), L, py + 13, '#ffffff', { font: 'big' });
  const greet = s.who.lines[Math.floor(s.t / 260) % s.who.lines.length];
  wrapText('"' + greet + '"', pw - 66, 'small').slice(0, 2).forEach((l, i) => drawText(g, l, L, py + 24 + i * 7, '#d8d0ff'));
  const st = G.stash, rows = shopRows();
  if (s.kind === 'smith') {
    const cost = smithCost(st.smith);
    drawText(g, 'WEAPON DAMAGE  +' + Math.round(st.smith * SMITH_PCT * 100) + '%', L, py + 42, '#ffd060');
    drawText(g, 'Next sharpening: +' + Math.round(SMITH_PCT * 100) + '% damage for ' + cost + ' scrap', L, py + 52, '#ffffff');
    g.drawImage(scrapIcon().c, L, py + 61);
    drawText(g, 'You have ' + st.scrap + ' scrap', L + 10, py + 62, st.scrap >= cost ? '#a0ffa0' : '#ff9a9a');
    const btn = (label, i, bx) => {
      const sel = s.sel === i, w = textWidth(label, 'small') + 14;
      d.r(bx, py + 74, w, 13, sel ? '#fff0a0' : '#140c1c'); d.r(bx + 1, py + 75, w - 2, 11, sel ? '#5a4a20' : '#2a2440');
      drawText(g, label, bx + 7, py + 78, sel ? '#fff0a0' : '#b8b0d8');
      return w;
    };
    const w1 = btn('SHARPEN (' + cost + ' SCRAP)', 0, L);
    if (rows.includes('refit')) { const w2 = btn('REFIT GEAR', 1, L + w1 + 6); btn('LEAVE', 2, L + w1 + w2 + 12); }
    else btn('LEAVE', 1, L + w1 + 6);
  } else {
    drawText(g, 'Your coins: ' + st.coins, R, py + 6, '#fff4b0', { align: 'right' });
    let y = py + 40;
    rows.forEach((row, i) => {
      const sel = s.sel === i;
      if (sel) { d.r(L - 2, y - 2, R - L + 4, 11, '#3a3050'); d.r(L - 2, y - 2, 1, 11, '#fff0a0'); }
      if (row === 'leave') { drawText(g, 'LEAVE', L + 2, y + 1, sel ? '#fff0a0' : '#b8b0d8'); y += 11; return; }
      const e = s.who.stock.find((x) => x[0] === row), it = ITEMS[row], price = shopPrice(e);
      g.drawImage(itemIcon(row).c, L, y - 1);
      drawText(g, it.name, L + 12, y + 1, sel ? '#ffffff' : '#d8d0ff');
      const have = st.hotbar.reduce((n, x) => n + (x && x.id === row ? x.n : 0), 0);
      if (have) drawText(g, 'x' + have, L + 14 + textWidth(it.name, 'small') + 4, y + 1, '#8a84a0');
      drawText(g, String(price), R - 8, y + 1, st.coins >= price ? '#fff4b0' : '#a87070', { align: 'right' });
      g.drawImage(purseIcon().c, R - 7, y);
      y += 11;
    });
    // what the chosen item does, on its own line under the list
    const cur = rows[s.sel];
    if (cur && cur !== 'leave') drawText(g, fitText(ITEMS[cur].name + ': ' + ITEMS[cur].desc, R - L, 'small'), L, py + ph - 33, '#c8c0e0');
  }
  // the hotbar, as it stands
  const hy = py + ph - 22;
  drawText(g, 'HOTBAR', px + 8, hy + 4, '#8a84a0');
  for (let i = 0; i < HOTBAR_SLOTS; i++) {
    const x = px + 40 + i * 14, it = st.hotbar[i];
    d.r(x, hy, 13, 13, '#140c1c'); d.r(x + 1, hy + 1, 11, 11, it ? '#2a2440' : '#1e1a2c');
    if (it) { g.drawImage(itemIcon(it.id).c, x + 1, hy + 1); if (it.n > 1) drawText(g, String(it.n), x + 12, hy + 7, '#ffffff', { align: 'right', outline: '#140c1c' }); }
  }
  if (s.noteT > 0) drawText(g, fitText(s.note, pw - 104, 'small'), px + 100, hy + 4, s.noteGood ? '#a0ffa0' : '#ff9a9a');
  else drawText(g, s.kind === 'smith' ? '< > choose   C confirm   ESC leave' : 'UP/DOWN choose   C buy   ESC leave', px + 100, hy + 4, '#6a6488');
}

/* ---------------- the map: town nodes and their card ---------------- */
function drawMapTownIcon(g, kind, x, y) {
  const d = painter(g), OL = '#140c1c';
  switch (kind) {
    case 'inn': d.r(x - 8, y - 10, 16, 10, OL); d.r(x - 7, y - 9, 14, 9, '#e8d0a8'); for (let i = 0; i < 6; i++) d.r(x - 9 + i, y - 11 - i, 18 - i * 2, 1, '#8a4a3a'); d.r(x - 2, y - 5, 4, 5, '#7a4a2a'); d.r(x + 8, y - 8, 4, 4, '#c8a060'); break;
    case 'farm': d.r(x - 8, y - 10, 16, 10, OL); d.r(x - 7, y - 9, 14, 9, '#a83a2a'); for (let i = 0; i < 5; i++) d.r(x - 9 + i, y - 11 - i, 18 - i * 2, 1, '#6a2a24'); d.r(x - 3, y - 7, 6, 7, '#f0e8e0'); d.r(x - 2, y - 6, 4, 6, '#8a2a20'); break;
    case 'camp': for (let i = 0; i < 12; i++) { const w = 2 + i; d.r(x - Math.floor(w / 2) - 1, y - 12 + i, w + 2, 1, OL); d.r(x - Math.floor(w / 2), y - 12 + i, w, 1, i % 4 < 2 ? '#c84a3a' : '#f0e8d8'); } d.r(x + 6, y - 3, 4, 3, G.t % 10 < 5 ? '#ff8a2a' : '#ffd060'); break;
    default: d.r(x - 7, y - 9, 14, 9, OL); d.r(x - 6, y - 8, 12, 8, '#e8d8b8'); for (let i = 0; i < 6; i++) d.r(x - 8 + i, y - 10 - i, 16 - i * 2, 1, '#b04a3a'); d.r(x - 1, y - 5, 3, 5, '#6a4422');
  }
  // a chimney on the houses that smoke (a barn doesn't, and a camp has no roof): drawMapSmoke
  if (kind !== 'camp' && kind !== 'farm') {
    d.r(x + 2, y - 18, 5, 7, OL); d.r(x + 3, y - 16, 3, 5, '#8a7470'); d.r(x + 3, y - 16, 1, 5, '#a8928c'); d.r(x + 2, y - 17, 5, 1, '#b8a49c');
    drawMapSmoke(g, x + 4, y - 19, ((x + Math.round(G.map ? G.map.camX : 0)) * 7) % 50, 1); // (seeded by its place on the map, not the screen: scrolling must not jump it)
  }
}

/**
 * The rest stop's card, laid out like a level's (user request 2026-12-19: "fix the rest stop card too", after the
 * level card's "it's a wall of text"): the name, a row of tags (the kind of stop and its area, the blacksmith with an
 * anvil, the merchant with a bag), the merchant's wares as icons with prices; on the right the purse and the damage
 * the blacksmith has added, each beside its icon.
 */
function drawMapTownCard(g, seg) {
  const T = seg.town, bx = 4, by = 117, bw = W - 8, bh = 60, col = '#c8a060';
  panel(g, bx, by, bw, bh, '#1e1830', col);
  g.fillStyle = col; g.fillRect(bx + 1, by + 1, 3, bh - 2);
  const d = painter(g), L = bx + 10, R = bx + bw - 6, DIV = R - 84, colR = DIV - 8;
  drawText(g, 'REST STOP · AFTER LEVEL ' + (seg.idx + 1), L, by + 4, '#e8d0a0');
  drawText(g, fitText(T.name, colR - L, 'big'), L, by + 11, '#ffffff', { font: 'big' });
  // tags, as on the level card: [icon] text, cut to fit
  let x = L;
  const tag = (text, c, draw) => {
    const room = colR - x - (draw ? 17 : 7);
    if (room < 18) return;
    const t = fitText(text, room, 'small'), w = textWidth(t, 'small') + (draw ? 17 : 7);
    d.r(x, by + 23, w, 11, shade(c, -0.55)); d.r(x, by + 23, w, 1, shade(c, -0.25));
    if (draw) draw(x + 2, by + 24);
    drawText(g, t, x + (draw ? 15 : 4), by + 26, c);
    x += w + 3;
  };
  const M = MERCHANTS[T.merchant];
  tag(TOWN_KIND_NAME[T.kind] + ' · ' + (MAP_BIOME_NAME[seg.biome] || seg.biome), '#fff0a0');
  // first names: the anvil and the bag say who is who, and full names were cut off
  tag(SMITHS[T.smith].name.split(' ')[0], '#ffd0a0', (ix, iy) => g.drawImage(Spr.anvil.r, ix, iy + 2, 12, 7)); // the blacksmith
  tag(M.name.split(' ')[0], '#a8e8c8', (ix, iy) => g.drawImage(purseIcon().c, ix + 1, iy)); // the merchant
  // the merchant's wares as icons with their prices
  x = L;
  drawText(g, 'SELLS', L, by + 41, '#8a84a0');
  x = L + textWidth('SELLS', 'small') + 5;
  for (const e of M.stock) {
    const p = String(shopPrice(e)), w = 12 + textWidth(p, 'small');
    if (x + w > colR) break;
    g.drawImage(itemIcon(e[0]).c, x, by + 38);
    drawText(g, p, x + 12, by + 41, '#fff4b0');
    x += w + 7;
  }
  // right block: the purse and the blacksmith's work so far
  d.r(DIV, by + 5, 1, bh - 10, shade(col, -0.45));
  const RL = DIV + 7;
  drawText(g, 'YOUR PURSE', RL, by + 5, '#a8a0c0');
  g.drawImage(purseIcon().c, RL - 1, by + 14); drawText(g, String(G.stash.coins), RL + 11, by + 16, '#fff4b0');
  g.drawImage(scrapIcon().c, RL - 1, by + 24); drawText(g, String(G.stash.scrap), RL + 11, by + 26, '#d8e0f0');
  g.drawImage(Spr.anvil.r, RL - 2, by + 36, 12, 7);
  drawText(g, 'DAMAGE +' + Math.round(G.stash.smith * SMITH_PCT * 100) + '%', RL + 11, by + 36, '#ffd060');
  if (!G.map.walk && G.t % 50 < 34) drawText(g, 'ENTER: VISIT', R, by + 50, '#7af8ff', { align: 'right' });
}
