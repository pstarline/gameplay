// Statuses on a duel target (enemy or player): [{id, t, stacks, power, weak?, grow?, age}].
// Ids from contract STATUSES. Effects:
//   burn/curse   DoT power/s                 poison  DoT power×stacks /s (stacks ≤ max)
//   chill/root   action speed × (1-power)    freeze/stun  action speed 0
//   wet          next spell hit × power (consumed)       shock  next hit + power×dmg chain (consumed)
//   blind        enemy moves miss with chance power      weak   outgoing damage × (1-power)
//   curse.weak   outgoing damage × (1-weak); curse.grow DoT +grow per second alive (nature)

export function findStatus(list, id) {
  for (let i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
  return null;
}

/** Apply (or refresh) a status. Returns the entry. */
export function applyStatus(list, id, power, dur, extra) {
  let s = findStatus(list, id);
  if (!s) {
    s = { id, t: dur, stacks: 1, power, age: 0 };
    list.push(s);
  } else {
    s.t = Math.max(s.t, dur);
    if (id === 'poison') s.stacks = Math.min((extra && extra.maxStacks) || 5, s.stacks + 1);
    s.power = Math.max(s.power, power);
  }
  if (extra) {
    if (extra.weak != null) s.weak = Math.max(s.weak || 0, extra.weak);
    if (extra.grow != null) s.grow = extra.grow;
  }
  return s;
}

export function clearStatus(list, id) {
  for (let i = list.length - 1; i >= 0; i--) if (list[i].id === id) list.splice(i, 1);
}

/** Tick timers; returns DoT damage for this step. */
export function tickStatuses(list, dt) {
  let dot = 0;
  for (let i = list.length - 1; i >= 0; i--) {
    const s = list[i];
    s.age += dt;
    if (s.id === 'burn') dot += s.power * dt;
    else if (s.id === 'poison') dot += s.power * s.stacks * dt;
    else if (s.id === 'curse') dot += s.power * (1 + (s.grow || 0) * s.age) * dt;
    s.t -= dt;
    if (s.t <= 0) list.splice(i, 1);
  }
  return dot;
}

/** Action speed multiplier (enemy timers). */
export function speedMul(list) {
  let m = 1;
  for (let i = 0; i < list.length; i++) {
    const s = list[i];
    if (s.id === 'freeze' || s.id === 'stun') return 0;
    if (s.id === 'chill' || s.id === 'root') m *= 1 - s.power;
  }
  return m;
}

/** Outgoing damage multiplier of the target (weak, curse weaken). */
export function outMul(list) {
  let m = 1;
  for (let i = 0; i < list.length; i++) {
    const s = list[i];
    if (s.id === 'weak') m *= 1 - s.power;
    else if (s.id === 'curse' && s.weak) m *= 1 - s.weak;
  }
  return m;
}

export function missChance(list) {
  const b = findStatus(list, 'blind');
  return b ? b.power : 0;
}
