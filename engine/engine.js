/*
 * RPG-Simple rules engine (CR-022: the global was RpgSimpleEngine before engine 0.12.0).
 *
 * One implementation of the mechanic, shared by the simulator, the data
 * checks and the tests. Plain JavaScript, no dependencies. Works in Node
 * (require) and in a browser (<script>, sets window.RpgSimpleEngine).
 *
 * The engine holds no game numbers. They come from core/data/rules/*.yaml,
 * passed in as a rules object:
 *   { resolution, resistance, combat, recovery, advancement, encumbrance,
 *     harvesting, crafting, threatLevel }
 * In Node, engine/load-rules.js builds it. The simulator build bakes it in.
 *
 *   const engine = RpgSimpleEngine.create(rules);
 *   engine.check({ skill: 40, difficulty: "difficult" }, rng)
 *   engine.attack(attacker, defender, rng)
 *   engine.threatLevel(unit)
 *   engine.firstAid(patient, { skill: 30, day: 1 }, rng)
 *
 * rng is a function returning a number in [0, 1), like Math.random.
 * Use RpgSimpleEngine.seededRng(seed) for repeatable results.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.RpgSimpleEngine = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  // ------------------------------------------------------------ helpers

  /** Repeatable random numbers in [0, 1) (mulberry32). */
  function seededRng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /** The band whose [min, max] holds value; a band without max is open-ended. */
  function band(bands, value, minKey, maxKey) {
    for (const b of bands) {
      if (value >= b[minKey] && (b[maxKey] === undefined || value <= b[maxKey])) return b;
    }
    throw new Error("No band for " + value);
  }

  /** Blank or missing numbers count as 0, as in the simulator. */
  const num = v => (Number.isFinite(v) ? v : 0);

  function required(rules, key) {
    if (!rules || !rules[key]) throw new Error("rules." + key + " is missing");
    return rules[key];
  }

  // ------------------------------------------------------------- engine

  function create(rules) {
    const R = required(rules, "resolution");
    const resistanceBands = required(rules, "resistance").resistance;
    const C = required(rules, "combat");
    const H = required(rules, "recovery");
    const T = required(rules, "threatLevel");
    const A = () => required(rules, "advancement");   // only needed for advancement
    const E = () => required(rules, "encumbrance");   // only needed for encumbrance

    // Success tiers from best to worst; ladder index 0 = Basic Success.
    const successTiers = R.successTiers;                 // basic .. exceptional
    const topStep = successTiers.length - 1;

    function d100(rng) {
      return Math.floor(rng() * R.die) + 1;
    }

    /** Resistance (0-3) a defender's skill gives. */
    function resistance(skill) {
      return band(resistanceBands, Math.max(0, num(skill)), "min", "max").tiers;
    }

    /**
     * Resolve a roll against a skill. Pure: pass the roll in.
     *   skill          the skill value
     *   roll           d100 result
     *   difficulty     easy | normal | difficult | extreme (default normal)
     *   tierModifier   environment / equipment / trait tiers, capped at +-maxTierAdjustment
     *   resistance     opponent's Resistance (0-3)
     * Tier modifiers and Resistance move a success along the success ladder.
     * Pushed below Basic Success it becomes a failure ("pushedDown").
     * A failed roll keeps its failure tier; modifiers do not change it.
     */
    function resolve({ skill, roll, difficulty = "normal", tierModifier = 0, resistance: res = 0 }) {
      if (!(difficulty in R.difficultyModifiers)) throw new Error("Unknown difficulty " + difficulty);
      const effectiveSkill = num(skill) + R.difficultyModifiers[difficulty];
      const success = roll <= effectiveSkill;
      if (!success) {
        const margin = roll - effectiveSkill;
        const tier = band(R.failureTiers, margin, "minMargin", "maxMargin");
        return { roll, effectiveSkill, success: false, margin, tier: tier.id, step: -1 };
      }
      const margin = effectiveSkill - roll;
      const rolled = successTiers.indexOf(band(successTiers, margin, "minMargin", "maxMargin"));
      const cap = R.maxTierAdjustment;
      const mod = Math.max(-cap, Math.min(cap, tierModifier));
      const step = Math.min(topStep, rolled + mod - res);
      if (step < 0) {
        return { roll, effectiveSkill, success: false, margin, tier: "failure", step: -1, pushedDown: true };
      }
      return { roll, effectiveSkill, success: true, margin, tier: successTiers[step].id, step };
    }

    /** Roll d100 and resolve. Same options as resolve(), without roll. */
    function check(options, rng) {
      return resolve({ ...options, roll: d100(rng) });
    }

    // Attack mode -> skill: the core's melee and ranged, and firearm with the firearms module (CR-026).
    const F = rules.firearms || { attackSkills: {}, tags: {} };
    const attackSkills = { ...C.attackSkills, ...F.attackSkills };

    /** Attack skill a unit uses: Strike for melee, Throw for ranged, Shoot for a firearm. */
    function attackSkill(unit, mode = "melee") {
      return num(unit[attackSkills[mode]]);
    }

    /** The attack mode of a weapon action ("strike" -> "melee"). */
    function attackMode(action) {
      return Object.keys(attackSkills).find(m => attackSkills[m] === action) || "melee";
    }

    const tagsOf = weapon => ((weapon && weapon.tags) || []).map(t => F.tags[t]).filter(Boolean);

    /** Is the gun empty after this shot? r: the result of resolve() or attack(). */
    function emptiesGun(weapon, r) {
      return tagsOf(weapon).some(t => t.emptyAfterEveryShot ||
        (t.emptyOnFailureMargin !== undefined && !r.success && !r.hit && !r.pushedDown && r.margin >= t.emptyOnFailureMargin));
    }

    /** Does reloading this gun take the whole turn (Movement and Action), not only the Action? */
    function slowReload(weapon) {
      return tagsOf(weapon).some(t => t.fullRoundReload);
    }

    /** Damage of a hit at a given success step (0 = Basic). */
    function damageFor(attacker, defender, step) {
      const bonus = C.successTierBonus[successTiers[step].id];
      return Math.max(C.armor.minimumDamage, num(attacker.damage) + bonus - num(defender.armor));
    }

    /**
     * One attack. Only the attacker rolls; the defender's Dodge gives Resistance.
     * Returns { roll, hit, tier, damage, margin, pushedDown }.
     */
    function attack(attacker, defender, rng, options = {}) {
      const r = resolve({
        skill: attackSkill(attacker, options.mode),
        roll: d100(rng),
        difficulty: options.difficulty,
        tierModifier: options.tierModifier,
        resistance: resistance(defender[C.defenseSkill]) + num(options.resistanceModifier)
      });
      const damage = r.success ? damageFor(attacker, defender, r.step) : 0;
      return { roll: r.roll, hit: r.success, tier: r.tier, damage, margin: r.margin, pushedDown: !!r.pushedDown };
    }

    /** Exact average damage of one attack (no randomness). */
    function expectedDamage(attacker, defender, options = {}) {
      let total = 0;
      for (let roll = 1; roll <= R.die; roll++) {
        const r = resolve({
          skill: attackSkill(attacker, options.mode), roll,
          difficulty: options.difficulty, tierModifier: options.tierModifier,
          resistance: resistance(defender[C.defenseSkill])
        });
        if (r.success) total += damageFor(attacker, defender, r.step);
      }
      return total / R.die;
    }

    /** True if the attacker can ever hurt the defender. */
    function canHurt(attacker, defender, options = {}) {
      return expectedDamage(attacker, defender, options) > 0;
    }

    /**
     * Health on the 20-point table. Health states scale to max Health:
     * Health x 20 / max Health, rounded up (a 50-Health Bear at 12 reads 5,
     * Critical). A person with 20 Health is unchanged.
     */
    function scaledHealth(health, maxHealth = H.baseHealth) {
      const h = Math.round(num(health)), max = num(maxHealth) || H.baseHealth;
      if (h <= 0) return 0;
      return Math.min(H.baseHealth, Math.ceil(h * H.baseHealth / max));
    }

    /** Health state id (healthy, hurt, wounded, critical, incapacitated). */
    function healthState(health, maxHealth) {
      return band(H.healthStates, scaledHealth(health, maxHealth), "min", "max").id;
    }

    // ------------------------------------------------------ recovery
    //
    // A patient is { health, maxHealth?, dead?, firstAidDay? }. maxHealth
    // defaults to the base Health (20). These functions never change the
    // patient passed in; they return a new one.

    const maxHealthOf = p => (Number.isFinite(p.maxHealth) ? p.maxHealth : H.baseHealth);

    /** What a health value means at the table: state, movement change, limits. */
    function healthEffects(health, maxHealth) {
      const s = band(H.healthStates, scaledHealth(health, maxHealth), "min", "max");
      return {
        state: s.id,
        movementModifier: s.movementModifier || 0,
        oneActionOrMovement: !!s.oneActionOrMovement,
        cannotAct: !!s.cannotAct
      };
    }

    /**
     * Apply damage. Health stops at 0 (Incapacitated). Any damage to a patient
     * already at 0 kills. Returns { patient, died }.
     */
    function applyDamage(patient, amount) {
      const dmg = Math.max(0, num(amount));
      if (patient.dead) return { patient: { ...patient }, died: false };
      if (dmg > 0 && num(patient.health) <= 0) return { patient: { ...patient, health: 0, dead: true }, died: true };
      return { patient: { ...patient, health: Math.max(0, num(patient.health) - dmg) }, died: false };
    }

    /**
     * Natural Recovery after a full rest: +5 Health, up to max. Does nothing
     * for an Incapacitated (or dead) patient: First Aid must succeed first.
     * Returns { patient, healed, reason? }.
     */
    function naturalRecovery(patient) {
      if (patient.dead) return { patient: { ...patient }, healed: 0, reason: "dead" };
      if (num(patient.health) <= 0 && !H.naturalRecovery.worksWhenIncapacitated)
        return { patient: { ...patient }, healed: 0, reason: "incapacitated" };
      const health = Math.min(maxHealthOf(patient), num(patient.health) + H.naturalRecovery.health);
      return { patient: { ...patient, health }, healed: health - num(patient.health) };
    }

    /**
     * First Aid on a patient, once per day per patient. Pass the roll
     * (resolveFirstAid) or an rng (firstAid). Healing by success tier
     * (+1..+4), up to max. Works on an Incapacitated patient.
     *   skill          the healer's First Aid
     *   day            the current day number (for once per day)
     *   difficulty     default from recovery.yaml (normal)
     *   tierModifier   e.g. +1 for a Medical Kit (success only)
     * Returns { patient, healed, result, reason? }. result is the resolved roll.
     */
    function resolveFirstAid(patient, { skill, roll, day, difficulty, tierModifier = 0 }) {
      if (patient.dead) return { patient: { ...patient }, healed: 0, result: null, reason: "dead" };
      if (day !== undefined && patient.firstAidDay === day && H.firstAid.perDay <= 1)
        return { patient: { ...patient }, healed: 0, result: null, reason: "alreadyToday" };
      const result = resolve({ skill, roll, difficulty: difficulty || H.firstAid.difficulty || "normal", tierModifier });
      const after = { ...patient };
      if (day !== undefined) after.firstAidDay = day;
      if (!result.success) return { patient: after, healed: 0, result };
      const health = Math.min(maxHealthOf(patient), num(patient.health) + H.firstAid.healing[result.tier]);
      after.health = health;
      return { patient: after, healed: health - num(patient.health), result };
    }

    function firstAid(patient, options, rng) {
      return resolveFirstAid(patient, { ...options, roll: d100(rng) });
    }

    // --------------------------------------------------- advancement
    //
    // A character is { skills: { track: 40, ... }, practice?: { track: 3 },
    //   practiceEncounter?: { track: "enc-7" }, failedThisSession?: ["track"] }.
    // These functions return a new character; the one passed in is unchanged.

    const copyCharacter = c => ({
      ...c,
      skills: { ...(c.skills || {}) },
      practice: { ...(c.practice || {}) },
      practiceEncounter: { ...(c.practiceEncounter || {}) },
      failedThisSession: [...(c.failedThisSession || [])]
    });

    /** Practice needed to raise a skill from its current value (= next level). */
    function practiceRequired(skillValue) {
      return num(skillValue) + 1;
    }

    /**
     * Award 1 Practice for meaningful use of a skill. The GM decides what is
     * meaningful (not repetitive, trivial or risk-free). At most one per skill
     * per encounter: pass encounter (any id). ignoreLimit is for rules that
     * grant an extra point, e.g. an Exceptional crafting success.
     * Returns { character, awarded, reason? }.
     */
    function awardPractice(character, skill, { encounter, ignoreLimit = false } = {}) {
      const c = copyCharacter(character);
      const limit = A().practice.maxPerSkillPerEncounter;
      if (encounter !== undefined && !ignoreLimit && limit <= 1 && c.practiceEncounter[skill] === encounter)
        return { character: c, awarded: 0, reason: "alreadyThisEncounter" };
      c.practice[skill] = num(c.practice[skill]) + A().practice.gain;
      if (encounter !== undefined) c.practiceEncounter[skill] = encounter;
      return { character: c, awarded: A().practice.gain };
    }

    /** Note that a skill failed this session (for Learning From Failure). */
    function recordFailure(character, skill) {
      const c = copyCharacter(character);
      if (!c.failedThisSession.includes(skill)) c.failedThisSession.push(skill);
      return c;
    }

    /**
     * Raise every skill that has enough Practice, spending it and keeping the
     * leftover. Several raises are possible. Skills stop at the skill cap.
     * Returns { character, raised: [{ skill, from, to }] }.
     */
    function raiseSkills(character) {
      const c = copyCharacter(character);
      const cap = A().skillCap;
      const raised = [];
      for (const skill of Object.keys(c.practice)) {
        const from = num(c.skills[skill]);
        let value = from;
        while (value < cap && c.practice[skill] >= practiceRequired(value)) {
          c.practice[skill] -= practiceRequired(value);
          value++;
        }
        if (value > from) {
          c.skills[skill] = value;
          raised.push({ skill, from, to: value });
        }
      }
      return { character: c, raised };
    }

    /**
     * End of session: roll each skill that failed this session (roll <= skill
     * gains 1 Practice), then raise skills. Clears the session's failures and
     * the per-encounter limits. Pass rolls ({ skill: roll }) or an rng.
     * Returns { character, learned: [{ skill, roll, gained }], raised }.
     */
    function endOfSession(character, rngOrRolls) {
      let c = copyCharacter(character);
      const learned = [];
      for (const skill of c.failedThisSession) {
        const roll = typeof rngOrRolls === "function" ? d100(rngOrRolls) : rngOrRolls[skill];
        if (!Number.isFinite(roll)) throw new Error("No roll for " + skill);
        const gained = roll <= num(c.skills[skill]) ? A().learningFromFailure.gain : 0;
        c.practice[skill] = num(c.practice[skill]) + gained;
        learned.push({ skill, roll, gained });
      }
      c.failedThisSession = [];
      c.practiceEncounter = {};
      const r = raiseSkills(c);
      return { character: r.character, learned, raised: r.raised };
    }

    // --------------------------------------------------- encumbrance

    /**
     * Slots used by what a character carries (worn armor included).
     * entries: item ids, or { id, quantity } for several (e.g. 3 Prepared Hides).
     * catalog: item id -> item with slots (load-rules.js loadCatalog()).
     */
    function slotsCarried(entries, catalog) {
      let total = 0;
      for (const e of entries) {
        const id = typeof e === "string" ? e : e.id;
        const qty = typeof e === "string" ? 1 : (e.quantity === undefined ? 1 : e.quantity);
        const item = catalog[id];
        if (!item) throw new Error("Unknown item " + id);
        if (!Number.isFinite(item.slots)) throw new Error("Item " + id + " has no slots");
        total += item.slots * qty;
      }
      return total;
    }

    /** Load state for a slot total: unburdened, loaded, encumbered, overloaded. */
    function loadState(slots) {
      const s = band(E().states, Math.max(0, num(slots)), "min", "max");
      return { state: s.id, movementModifier: s.movementModifier || 0, oneActionOrMovement: !!s.oneActionOrMovement };
    }

    /**
     * Movement this turn from base Movement, Health and slots carried.
     * Health and load penalties add up; never below the minimum (0).
     * Returns { movement, oneActionOrMovement, cannotAct, healthState, loadState }.
     */
    function movementFor({ base = C.movement.base, health = H.baseHealth, maxHealth, slots = 0 } = {}) {
      const h = healthEffects(health, maxHealth), l = loadState(slots);
      const penalty = E().movementPenaltiesAdd ? h.movementModifier + l.movementModifier
                                               : Math.min(h.movementModifier, l.movementModifier);
      const movement = h.cannotAct ? 0 : Math.max(E().minimumMovement, num(base) + penalty);
      return {
        movement,
        oneActionOrMovement: h.oneActionOrMovement || l.oneActionOrMovement,
        cannotAct: h.cannotAct,
        healthState: h.state,
        loadState: l.state
      };
    }

    /**
     * Hexes a Movement covers on a terrain (normal, difficult, extreme): full blocks of 3 move the terrain's
     * hexes, leftover Movement moves all of itself on normal ground and 1 hex on harder ground.
     */
    function terrainMovement(movement, terrain = "normal") {
      const M = C.movement, m = Math.max(0, Math.floor(num(movement)));
      if (terrain === "normal" || !m) return m;
      const per = M.terrain[terrain];
      if (per === undefined) throw new Error("unknown terrain: " + terrain);
      const size = M.blockSize || M.base, blocks = Math.floor(m / size);
      return blocks * per + (m % size ? M.leftover : 0);
    }
    /** The ground a kind of water ("shallow" or "deep") counts as for a walker, or for an Aquatic creature (core rules, Water). */
    function waterGround(water, aquatic) {
      const W = C.movement.water;
      if (!(water in W) || water === "aquatic") throw new Error("unknown water: " + water);
      return aquatic ? W.aquatic : W[water];
    }

    // ------------------------------------------------------ crafting
    //
    // A recipe is an entry of settings/primitive/data/crafting/recipes.yaml:
    //   { itemId, name, materials: [{ resource, quantity }], requiredTools, difficulty, scale }
    // inventory is { resourceId: count }; tools is a list of toolkit ids.

    const CR = () => required(rules, "crafting");

    /** Material units a recipe uses, all kinds together. */
    function recipeUnits(recipe) {
      return recipe.materials.reduce((n, m) => n + m.quantity, 0);
    }

    /** Can the project be attempted? Returns { ok, missingMaterials, missingTools }. */
    function canCraft(recipe, { inventory = {}, tools = [] } = {}) {
      const missingMaterials = {};
      for (const m of recipe.materials) {
        const short = m.quantity - num(inventory[m.resource]);
        if (short > 0) missingMaterials[m.resource] = short;
      }
      const missingTools = (recipe.requiredTools || []).filter(t => !tools.includes(t));
      return { ok: !Object.keys(missingMaterials).length && !missingTools.length, missingMaterials, missingTools };
    }

    /** Take n units from the recipe's materials, in the given order (default: recipe order). */
    function pickUnits(recipe, n, order) {
      const left = {};
      recipe.materials.forEach(m => { left[m.resource] = (left[m.resource] || 0) + m.quantity; });
      const ids = [...(order || []), ...recipe.materials.map(m => m.resource)];
      const taken = {};
      for (const id of ids) {
        while (n > 0 && left[id] > 0) { left[id]--; taken[id] = (taken[id] || 0) + 1; n--; }
      }
      return taken;
    }

    /**
     * Resolve a Craft roll for a recipe (difficulty defaults to the recipe's).
     *   lossOrder  materials to lose first on a Major Failure (crafter's choice)
     *   recover    material to get back on a Great or Exceptional Success
     * Returns { result, completed, timeFactor, consumed, lost, recovered, extraPractice }.
     * consumed: materials used up (on completion: all, minus any recovered unit).
     * lost: materials lost on a failure. Both are { resourceId: count }.
     */
    function resolveCraft(recipe, { skill, roll, difficulty, tierModifier = 0, lossOrder, recover } = {}) {
      const result = resolve({ skill, roll, difficulty: difficulty || recipe.difficulty, tierModifier });
      const effect = CR().results[result.tier];
      const out = { result, completed: !!effect.completed, timeFactor: effect.timeFactor || 1,
                    consumed: {}, lost: {}, recovered: {}, extraPractice: effect.extraPractice || 0 };
      if (!effect.completed) {
        const units = recipeUnits(recipe);
        if (effect.materialsLost === "all") out.lost = pickUnits(recipe, units);
        if (effect.materialsLost === "half") out.lost = pickUnits(recipe, Math.max(1, Math.floor(units / 2)), lossOrder);
        out.consumed = { ...out.lost };
        return out;
      }
      recipe.materials.forEach(m => { out.consumed[m.resource] = (out.consumed[m.resource] || 0) + m.quantity; });
      const back = effect.materialsRecovered || 0;
      if (back > 0) {
        out.recovered = pickUnits(recipe, back, recover ? [recover] : undefined);
        for (const [id, n] of Object.entries(out.recovered)) {
          out.consumed[id] -= n;
          if (out.consumed[id] === 0) delete out.consumed[id];
        }
      }
      return out;
    }

    function craft(recipe, options, rng) {
      return resolveCraft(recipe, { ...options, roll: d100(rng) });
    }

    /**
     * What a repair needs: minor | significant | major.
     * Returns { difficulty, materials: [{ resource, quantity }] } (half of each kind, rounded up).
     */
    function repairNeeds(recipe, severity) {
      const r = CR().repair.find(x => x.severity === severity);
      if (!r) throw new Error("Unknown repair severity " + severity);
      const materials = r.materials === "half"
        ? recipe.materials.map(m => ({ resource: m.resource, quantity: Math.ceil(m.quantity / 2) }))
        : [];
      return { difficulty: r.difficulty, materials };
    }

    // ---------------------------------------------------- harvesting

    const HV = () => required(rules, "harvesting");

    /**
     * Harvest a creature. harvest is the creature's harvest: block (normal yield).
     *   skill        Track or Survival
     *   huntingKit   true adds +1 Tier (success only)
     *   bonusOrder   resources to increase first (harvester's choice; default: harvest order)
     * Returns { result, yield: { resource: count }, bonus: [resources increased] }.
     */
    function resolveHarvest(harvest, { skill, roll, difficulty, tierModifier = 0, huntingKit = false, bonusOrder } = {}) {
      const result = resolve({ skill, roll, difficulty: difficulty || HV().difficulty,
                               tierModifier: tierModifier + (huntingKit ? HV().huntingKitTierBonus : 0) });
      if (!result.success) return { result, yield: {}, bonus: [] };
      const out = { ...harvest };
      const order = [...new Set([...(bonusOrder || []), ...Object.keys(harvest)])].filter(id => id in harvest);
      const bonus = order.slice(0, HV().extraResources[result.tier]);
      bonus.forEach(id => { out[id] += 1; });
      return { result, yield: out, bonus };
    }

    function harvestCreature(harvest, options, rng) {
      return resolveHarvest(harvest, { ...options, roll: d100(rng) });
    }

    /** Is something harvested on harvestDay spoiled on today? (Raw Hides: 3 days.) */
    function isSpoiled({ harvestDay, today, spoilsAfterDays }) {
      if (!Number.isFinite(spoilsAfterDays)) return false;
      return today - harvestDay >= spoilsAfterDays;
    }

    // ------------------------------------------------------- hazards

    const HZ = () => required(rules, "hazards");

    /** A hazard by id (from hazards.yaml), or the hazard object itself. */
    function hazard(h) {
      if (typeof h !== "string") return h;
      const found = HZ().hazards.find(x => x.id === h);
      if (!found) throw new Error("Unknown hazard " + h);
      return found;
    }

    /**
     * Difficulty and tier penalty of a hazard. aid = true: an aid that suits
     * the hazard (log, rope, raft) lowers the difficulty one step; the tier
     * penalty stays. Returns { difficulty, tierModifier }.
     */
    function hazardDifficulty(h, { aid = false } = {}) {
      h = hazard(h);
      // Difficulties from hardest to easiest: extreme, difficult, normal, easy.
      const steps = Object.keys(R.difficultyModifiers)
        .sort((a, b) => R.difficultyModifiers[a] - R.difficultyModifiers[b]);
      let i = steps.findIndex(d => R.difficultyModifiers[d] === h.difficultyModifier);
      if (i < 0) throw new Error(`Hazard ${h.id}: no difficulty with modifier ${h.difficultyModifier}`);
      if (aid) i = Math.min(steps.length - 1, i + HZ().aid.difficultySteps);
      return { difficulty: steps[i], tierModifier: h.tierModifier };
    }

    /**
     * Resolve a hazard check (ordinary skill check; consequences come from the
     * failure tiers and are the GM's call).
     *   skill          the skill used (see the hazard's suggestedSkills)
     *   aid            true if the character has a suitable aid
     *   tierModifier   other tier modifiers (equipment, traits), added to the hazard's
     * Returns { hazard (id), difficulty, tierModifier, result }.
     */
    function resolveHazard(h, { skill, roll, aid = false, tierModifier = 0 } = {}) {
      h = hazard(h);
      const d = hazardDifficulty(h, { aid });
      const total = d.tierModifier + tierModifier;
      const result = resolve({ skill, roll, difficulty: d.difficulty, tierModifier: total });
      return { hazard: h.id, difficulty: d.difficulty, tierModifier: total, result };
    }

    function hazardCheck(h, options, rng) {
      return resolveHazard(h, { ...options, roll: d100(rng) });
    }

    // ------------------------------------------------------- world: travel and encounters
    // The world (settings/primitive/data/world/<id>.yaml) is passed in, like a creature: the
    // engine holds no setting numbers.

    /** Difficulties from easiest to hardest: easy, normal, difficult, extreme. */
    function difficultySteps() {
      return Object.keys(R.difficultyModifiers).sort((a, b) => R.difficultyModifiers[b] - R.difficultyModifiers[a]);
    }

    /**
     * Travel difficulty (Move) for a band and season.
     *   harsh   true for a steep or wet slope, storm or deep snow: world.travel.harshSteps
     *           harder, to at most the hardest difficulty
     *   cold    null, "cold" or "storm" (the Cold rule): Move is at least
     *           world.travel.cold.difficulty, or .storm in a storm. The harder of
     *           cold and travel counts; they do not add up.
     * Returns { base, difficulty, closed (text or null), cold (difficulty or null) }.
     */
    function travelDifficulty(world, band, season, { harsh = false, cold = null } = {}) {
      const T = world.travel;
      const base = (T.difficulty[band] || {})[season];
      if (!base) throw new Error(`No travel difficulty for ${band} in ${season}`);
      const steps = difficultySteps();
      let i = steps.indexOf(base);
      if (harsh) i = Math.min(steps.length - 1, i + T.harshSteps);
      let coldDiff = null;
      if (cold) {
        if (!T.cold) throw new Error(`World ${world.id} has no cold rule`);
        coldDiff = cold === "storm" ? T.cold.storm : T.cold.difficulty;
        i = Math.max(i, steps.indexOf(coldDiff));
      }
      const closed = (T.closed || []).find(c => c.band === band && c.season === season);
      return { base, difficulty: steps[i], closed: closed ? closed.text : null, cold: coldDiff };
    }

    /** The encounter table for a band. */
    function encounterTable(world, band) {
      const t = world.encounterTables.find(x => x.bands.includes(band));
      if (!t) throw new Error(`No encounter table for band ${band}`);
      return t;
    }

    /**
     * Read the encounter table for a band and season with a roll (1-100).
     * Returns { table: {id, name}, roll, from, to, result } where result is the
     * cell: { text, creatures?, npcs?, hazard?, crossing?, check? }.
     */
    function encounterFor(world, band, season, roll) {
      const t = encounterTable(world, band);
      const row = t.rows.find(r => roll >= r.from && roll <= r.to);
      if (!row) throw new Error(`Roll ${roll} is not on the ${t.name} table`);
      const result = row.results[season];
      if (!result) throw new Error(`No ${season} result on the ${t.name} table`);
      return { table: { id: t.id, name: t.name }, roll, from: row.from, to: row.to, result };
    }

    // ------------------------------------------------------- NPC competence

    /**
     * Competence tier for a role template (npcs.md, Competence Tiers): shift the
     * template's listed skills together so the best equals the tier's primary
     * value (from core/data/npc_templates/competence.yaml, passed in). The gaps
     * stay; skills not listed ("all other skills") are not changed. Never below 0.
     */
    function competenceSkills(skills, primary) {
      const values = Object.values(skills || {}).filter(Number.isFinite);
      if (!values.length) return { ...skills };
      const shift = primary - Math.max(...values);
      const out = {};
      for (const [k, v] of Object.entries(skills)) out[k] = Math.max(0, v + shift);
      return out;
    }

    /** Is an encounter cell an actual encounter (creatures, people, a hazard, a check or a flood)? */
    function isEncounter(result) {
      return !!((result.creatures && result.creatures.length) || (result.npcs && result.npcs.length) ||
                result.hazard || result.crossing || result.check);
    }

    // -------------------------------------------------------- traits
    //
    // A unit lists trait ids (creature YAML traits:). Stat traits are already
    // in the creature's stats: these functions never apply them. Situations
    // are flags named like the trait's "when" (e.g. { attacksBeforeDetected:
    // true }); the GM or caller says which are true.

    const TR = () => required(rules, "traits");

    function traitDef(id) {
      const t = TR().traits.find(x => x.id === id);
      if (!t) throw new Error("Unknown trait " + id);
      return t;
    }

    const traitsOf = unit => (unit.traits || []).map(traitDef);

    function hasTrait(unit, id) {
      return (unit.traits || []).includes(id);
    }

    /** Conditional traits of a unit that are on in this situation. */
    function activeTraits(unit, flags = {}) {
      return traitsOf(unit).filter(t => t.kind === "conditional" && (!t.when || !!flags[t.when]));
    }

    const effectsOf = (traits, type, target) =>
      traits.flatMap(t => (t.effects || []).filter(e => e.type === type && e.target === target)
                                         .map(e => ({ trait: t, value: e.value })));

    /**
     * Trait modifiers for one attack.
     *   attackerFlags   e.g. { attacksBeforeDetected, movedAtLeast2HexesBeforeAttack }
     *   defenderFlags   e.g. { adjacentToAnotherPackHunter, firstEngagedInCombat }
     * Returns { tierModifier, resistanceModifier, traits: [ids] } to pass to attack().
     * Attacker tier bonuses (Ambusher, Charger) and the defender's penalty on
     * its enemies (Fearsome) add up; resolve() caps the total at +-2.
     */
    function attackTraitModifiers(attacker, defender, { attackerFlags = {}, defenderFlags = {} } = {}) {
      const atk = activeTraits(attacker, attackerFlags).filter(t => t.appliesTo === "attack");
      const def = activeTraits(defender, defenderFlags);
      const tiers = [...effectsOf(atk, "tierModifier", "self"), ...effectsOf(def, "tierModifier", "enemy")];
      const res = effectsOf(def.filter(t => !t.against), "resistanceModifier", "self");
      return {
        tierModifier: tiers.reduce((a, e) => a + e.value, 0),
        resistanceModifier: res.reduce((a, e) => a + e.value, 0),
        traits: [...new Set([...tiers, ...res].map(e => e.trait.id))]
      };
    }

    /** Extra Resistance a unit has against a skill used on it (e.g. intimidate: Herd Animal). */
    function traitResistance(unit, skill, flags = {}) {
      return effectsOf(activeTraits(unit, flags).filter(t => !t.against || t.against.includes(skill)),
                       "resistanceModifier", "self")
        .reduce((a, e) => a + e.value, 0);
    }

    /** Difficulty of detecting, identifying, tracking or noticing a unit (Camouflaged: difficult). */
    function detectionDifficulty(unit) {
      const ds = effectsOf(activeTraits(unit), "difficultyModifier", "enemy").map(e => e.value);
      return ds.reduce((hard, d) => (R.difficultyModifiers[d] < R.difficultyModifiers[hard] ? d : hard), "normal");
    }

    /**
     * Venom at the end of the encounter: one Survival or First Aid roll, however
     * many bites. victim is a patient { health, maxHealth? }. An Incapacitated
     * victim does not roll: the venom kills (result null, died true).
     * Returns { result, patient, healthLost, incapacitated, died }.
     */
    function venomKills(victim) {
      return !victim.dead && num(victim.health) <= 0 && !!traitDef("venomous").resolution.incapacitatedVictimDies;
    }

    function resolveVenom(victim, { skill, roll, difficulty = "normal", tierModifier = 0 } = {}) {
      const V = traitDef("venomous").resolution;
      if (venomKills(victim)) {
        return { result: null, patient: { ...victim, health: 0, dead: true }, healthLost: 0, incapacitated: false, died: true };
      }
      const result = resolve({ skill, roll, difficulty, tierModifier });
      if (result.success) return { result, patient: { ...victim }, healthLost: 0, incapacitated: false, died: false };
      const effect = V.failureTiers[result.tier] || {};
      const wasCritical = healthState(victim.health, maxHealthOf(victim)) === "critical";
      if (effect.incapacitatedIfCritical && wasCritical) {
        return { result, patient: { ...victim, health: 0 }, healthLost: num(victim.health), incapacitated: true, died: false };
      }
      const lost = Math.min(num(effect.healthLost), Math.max(0, num(victim.health)));
      const after = applyDamage(victim, effect.healthLost || 0).patient;
      return { result, patient: after, healthLost: lost, incapacitated: after.health <= 0 && !after.dead, died: !!after.dead };
    }

    function venomCheck(victim, options, rng) {
      if (venomKills(victim)) return resolveVenom(victim, options);   // no roll
      return resolveVenom(victim, { ...options, roll: d100(rng) });
    }

    // ------------------------------------------------------ behavior
    //
    // A creature names a template in behavior.type. Units here are
    // { id?, health, maxHealth?, isolated?, distance?, tl?, leader? } (plus
    // stats if tl is not given). Health words use the scaled Health States:
    // wounded = Wounded or worse, healthy = Healthy, injured = below max.

    const BH = () => required(rules, "behaviors");

    function behavior(b) {
      const id = typeof b === "string" ? b : (b.behavior ? b.behavior.type : b.id);
      const found = BH().behaviors.find(x => x.id === id);
      if (!found) throw new Error("Unknown behavior " + id);
      return found;
    }

    const stateOf = u => healthState(u.health, maxHealthOf(u));
    const isDown = u => u.dead || num(u.health) <= 0;
    const targetIs = {
      isolated: u => !!u.isolated,
      wounded: u => ["wounded", "critical", "incapacitated"].includes(stateOf(u)),
      incapacitated: u => isDown(u)
    };

    /**
     * Pick a target among enemies by the creature's behavior template.
     * Scavengers attack only wounded, incapacitated or isolated targets;
     * others skip enemies who are down. Pack Hunters keep the pack's target
     * (packTarget id) while it is valid. Ties go to the first enemy listed.
     * Returns the chosen enemy, or null if none may be attacked.
     */
    function chooseTarget(creature, enemies, { packTarget } = {}) {
      const b = behavior(creature);
      let pool = enemies.filter(e => !e.dead);
      if (b.attackOnly) pool = pool.filter(e => b.attackOnly.some(k => targetIs[k](e)));
      else pool = pool.filter(e => !isDown(e));
      if (!pool.length) return null;
      if ((b.tactics || []).includes("focusOneTarget") && packTarget !== undefined) {
        const kept = pool.find(e => e.id === packTarget);
        if (kept) return kept;
      }
      const threat = e => (Number.isFinite(e.tl) ? e.tl : threatLevel(e));
      const dist = e => (Number.isFinite(e.distance) ? e.distance : Infinity);
      const keys = {
        isolated: e => (targetIs.isolated(e) ? 0 : 1),
        wounded: e => (targetIs.wounded(e) ? 0 : 1),
        closest: dist,
        largestThreat: e => -threat(e)
      };
      const order = [...(b.targetPriority || []), "closest"];
      const ranked = pool.map((e, i) => ({ e, i })).sort((x, y) => {
        for (const k of order) {
          const d = keys[k](x.e) - keys[k](y.e);
          if (d) return d;
        }
        return x.i - y.i;
      });
      return ranked[0].e;
    }

    /**
     * Should the creature retreat (or flee)?
     *   group                 the creature's side, itself included
     *   firePresent, leaderDead, protectedThreatened   situation flags
     * Returns { retreat, reasons: [condition ids] }.
     */
    function shouldRetreat(creature, { group = [creature], firePresent = false, leaderDead, protectedThreatened = false } = {}) {
      const b = behavior(creature);
      if ((b.noRetreatWhile || []).includes("protectedThreatened") && protectedThreatened) {
        return { retreat: false, reasons: [] };
      }
      const others = group.filter(u => u !== creature && !isDown(u));
      const critical = stateOf(creature) === "critical";
      const leader = group.find(u => u.leader);
      const tests = {
        critical: () => critical,
        aloneAndCritical: () => critical && others.length === 0,
        overHalfGroupIncapacitated: () => group.filter(isDown).length * 2 > group.length,
        leaderDies: () => (leaderDead !== undefined ? leaderDead : !!leader && isDown(leader)),
        halfGroupInjured: () => group.filter(u => num(u.health) < maxHealthOf(u)).length * 2 >= group.length,
        firePresent: () => firePresent
      };
      if (isDown(creature)) return { retreat: false, reasons: [] };
      const reasons = (b.retreatWhen || []).filter(c => {
        if (!tests[c]) throw new Error("Unknown retreat condition " + c);
        return tests[c]();
      });
      return { retreat: reasons.length > 0, reasons };
    }

    // ----------------------------------------------------------- TL

    /** Unit TL by the formula. Uses the best attack skill; tags: those of the gun it fights with (a single-shot gun halves Offense). */
    function threatLevel(unit) {
      const strike = Math.max(...Object.values(attackSkills).map(s => num(unit[s])));
      const divisor = tagsOf(unit).reduce((d, t) => d * (t.offenseDivisor || 1), 1);
      const offense = Math.max(strike - T.offense.strikeOffset, 0) *
                      Math.max(num(unit.damage) - T.offense.damageOffset, 0) / divisor;
      const mult = band(T.durability.dodgeMultipliers, Math.max(0, num(unit.dodge)), "min", "max").multiplier;
      const durability = Math.max(num(unit.health), 0) * mult *
                         (T.durability.armorOffset + num(unit.armor)) / T.durability.armorDivisor;
      return Math.round(Math.sqrt(offense * durability / T.divisor));
    }

    /** Side TL = sum of unit TLs. */
    function sideThreatLevel(units) {
      return units.reduce((sum, u) => sum + threatLevel(u), 0);
    }

    /** Difficulty band for Enemy TL / Party TL (ratio, e.g. 1.3). */
    function difficulty(ratio) {
      // Compare ratios, not ratio * 100, to avoid 1.1 * 100 = 110.00000000000001.
      return T.difficultyBands.find(b => b.maxPercent === undefined || ratio <= b.maxPercent / 100);
    }

    /** Guide party win chance (percent) for a TL ratio (enemy / party). */
    function guideWinChance(ratio) {
      const pts = T.guideWinChance;
      if (ratio <= pts[0][0]) return pts[0][1];
      for (let i = 1; i < pts.length; i++) {
        if (ratio <= pts[i][0]) {
          const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
          return y0 + (y1 - y0) * (ratio - x0) / (x1 - x0);
        }
      }
      return pts[pts.length - 1][1];
    }

    // ------------------------------------------------------- mounts (the mounts module, CR-027)

    const MT = () => required(rules, "mounts");
    /** The harder of two difficulties: only the most severe applies. */
    function harder(a, b) {
      const steps = difficultySteps();
      return steps[Math.max(steps.indexOf(a), steps.indexOf(b))];
    }
    /** Ride difficulty: one step harder without a saddle or on a half-broken animal (once, also for both). */
    function rideDifficulty(difficulty = "normal", { saddle = true, halfBroken = false } = {}) {
      const steps = difficultySteps(), i = steps.indexOf(difficulty);
      if (i < 0) throw new Error("Unknown difficulty " + difficulty);
      return steps[Math.min(steps.length - 1, i + (!saddle || halfBroken ? MT().harderSteps : 0))];
    }
    /** An attack's difficulty from the saddle: a ranged one from an animal that moved this turn is Difficult at least. */
    function mountedAttackDifficulty(difficulty, { mode, moved }) {
      return moved && mode !== "melee" ? harder(difficulty, MT().movingShotDifficulty) : difficulty;
    }
    /**
     * The Ride roll when the animal is hurt, panics or goes down (down: the rider comes off anyway).
     * Returns { result, falls, damage }; damage by the Failure Tier, armor does not help.
     */
    function resolveRide({ skill, roll, difficulty, saddle, halfBroken, down = false }) {
      const result = resolve({ skill, roll, difficulty: rideDifficulty(difficulty, { saddle, halfBroken }) });
      return { result, falls: down || !result.success, damage: result.success ? 0 : MT().fallDamage[result.tier] };
    }
    /** Slots an animal carries: besides its rider (none without a saddle), or without a rider. */
    function mountCapacity({ ridden = false, saddle = true } = {}) {
      return !ridden ? MT().carries.led : saddle ? MT().carries.ridden : 0;
    }

    /**
     * What an NPC of a role has: { skills, items }. In this order: the role's other-skills value for every id in
     * skillIds, its listed skills, moved to a competence tier (primary: the tier's value), then own skills. items are
     * the role's (a Specialist's by profession), or own equipment in their place.
     *   listed   other listed skills than the role's (a Specialist's picks)
     */
    function npcSheet(template, { skillIds = [], profession, primary, listed = template.skills, skills = {}, equipment } = {}) {
      const other = Number.isFinite(template.otherSkills) ? template.otherSkills : template.skillStructure ? template.skillStructure.other : 0;
      const shifted = listed && Number.isFinite(primary) ? competenceSkills(listed, primary) : listed;
      const byRole = profession ? (template.equipmentByProfession || {})[profession] : template.equipment;
      return { skills: { ...Object.fromEntries(skillIds.map(id => [id, other])), ...shifted, ...skills }, items: [...(equipment || byRole || [])] };
    }

    /**
     * Every way a person can attack: each weapon carried and Unarmed, with each skill it uses, and the best armor.
     * [{ weapon, name, action, skill, damage, tags, armor, tl }], best first: by TL, then the skill, then the damage.
     */
    function personAttacks({ skills, items = [], health = H.baseHealth }, catalog) {
      const carried = items.map(id => catalog[id]).filter(Boolean);
      const armor = Math.max(0, ...carried.filter(i => i.type === "armor").map(i => i.armor));
      const weapons = [...new Set([catalog.unarmed, ...carried])].filter(w => w && w.type === "weapon");
      return weapons.flatMap(w => (w.actions || []).map(a => {
        const tags = a === attackSkills.firearm ? w.tags || [] : [];
        return { weapon: w.id, name: w.name, action: a, skill: num(skills[a]), damage: w.damage, tags, armor,
          tl: threatLevel({ [a]: skills[a], dodge: skills[C.defenseSkill], damage: w.damage, armor, health, tags }) };
      })).sort((x, y) => y.tl - x.tl || y.skill - x.skill || y.damage - x.damage);
    }
    /** TL of a person by the formula: the best of their attacks. */
    const personTL = (person, catalog) => Math.max(0, ...personAttacks(person, catalog).map(a => a.tl));

    // --------------------------------------------------- making a character (CR-032)
    const NEW = () => required(rules, "creation");
    const own = (o, k) => (o && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined);
    /** Skills of a new character: the affinity of the skill's category plus the points spent on it. */
    function creationSkills({ affinities, points } = {}, skills) {
      return Object.fromEntries(skills.map(s => [s.id, num(own(affinities, s.category)) + num(own(points, s.id))]));
    }
    /**
     * What is wrong with a new character by the creation rules: texts, [] when all is well.
     * choices: { name, affinities: { category: value }, points: { skillId: n }, items: [{ id, qty }] }
     */
    function creationProblems({ name, affinities = {}, points = {}, items = [] }, { skills, catalog }) {
      const out = [], { categories, values } = NEW().affinities, sorted = a => [...a].sort((x, y) => x - y).join();
      if (!String(name || "").trim()) out.push("Give the character a name.");
      if (sorted(categories.map(c => own(affinities, c))) !== sorted(values)) out.push(`Affinities must be ${values.map(v => "one +" + v).join(", ")}.`);
      const ids = new Set(skills.map(s => s.id));
      for (const [id, n] of Object.entries(points)) {
        if (!ids.has(id)) { if (n) out.push(`This setting has no skill "${id}".`); }
        else if (!Number.isInteger(n) || n < 0) out.push(`Points for ${skills.find(s => s.id === id).name} must be a whole number, 0 or more.`);
      }
      const left = NEW().skillPoints - Object.values(points).reduce((a, n) => a + num(n), 0);
      if (left) out.push(`Spend exactly ${NEW().skillPoints} skill points (${left > 0 ? left + " left" : -left + " too many"}).`);
      for (const it of items) if (!own(catalog, it.id)) out.push(`This setting has no item "${it.id}".`);
      return out;
    }
    /** What a new character comes to: { skills, armor, health, slots, load, effect, movement, oneActionOrMovement, tl }. Unknown items are left out. */
    function characterSummary({ affinities, points, items = [] }, { skills, catalog }) {
      const known = items.filter(it => own(catalog, it.id)), ids = known.map(it => it.id), values = creationSkills({ affinities, points }, skills);
      const slots = slotsCarried(known.map(it => ({ id: it.id, quantity: it.qty })), catalog), m = movementFor({ slots }), load = loadState(slots).state;
      return { skills: values, armor: Math.max(0, ...ids.map(id => catalog[id]).filter(i => i.type === "armor").map(i => i.armor)), health: H.baseHealth, slots, load,
        effect: E().states.find(s => s.id === load).effect, movement: m.movement, oneActionOrMovement: m.oneActionOrMovement, tl: personTL({ skills: values, items: ids }, catalog) };
    }

    return {
      rules, d100, resistance, resolve, check, attackSkills, attackSkill, attackMode, emptiesGun, slowReload, attack, damageFor,
      expectedDamage, canHurt, healthState, scaledHealth,
      healthEffects, applyDamage, naturalRecovery, resolveFirstAid, firstAid,
      practiceRequired, awardPractice, recordFailure, raiseSkills, endOfSession,
      slotsCarried, loadState, movementFor, terrainMovement, waterGround,
      recipeUnits, canCraft, resolveCraft, craft, repairNeeds,
      resolveHarvest, harvestCreature, isSpoiled,
      hazard, hazardDifficulty, resolveHazard, hazardCheck,
      difficultySteps, travelDifficulty, encounterTable, encounterFor, isEncounter, competenceSkills, npcSheet, personAttacks, personTL,
      harder, rideDifficulty, mountedAttackDifficulty, resolveRide, mountCapacity,
      creationSkills, creationProblems, characterSummary,
      traitDef, hasTrait, activeTraits, attackTraitModifiers, traitResistance, detectionDifficulty,
      venomKills, resolveVenom, venomCheck, behavior, chooseTarget, shouldRetreat,
      threatLevel, sideThreatLevel, difficulty, guideWinChance,
      baseline: { ...T.baseline }
    };
  }

  return { create, seededRng, version: "0.17.0" };
});
