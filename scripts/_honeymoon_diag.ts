import { start, next } from '../packages/core/src/index.ts'
import { seedRandom } from '../packages/vitex/index.ts'
import type { ProfileState } from '../packages/core/src/state.ts'

const N = Number(process.argv[2] ?? 300)
const watch = [54055,54056,54097,54098,54099,10391,10409,1048,10001,10002]
const hit = new Map<number, number>()
let honeySum = 0, honey100 = 0, bothDao = 0, ascend = 0, maxAge = 0, dead = 0
const hist = { honey: [0,0,0,0,0], age: [0,0,0,0,0] }
for (let i = 0; i < N; i++) {
    const seed = `honey-${i}`
    const profile: ProfileState = { times: 0, talents: new Set(), events: new Set(), achievements: new Set() }
    let state = start(profile, { charm: 4, intelligence: 2, strength: 2, money: 2, spirit: 5 }, [9333]).state
    const rng = seedRandom(seed), cr = seedRandom(`${seed}:chance`), tr = seedRandom(`${seed}:timing`), fr = seedRandom(`${seed}:flavor`)
    const local = new Set<number>()
    for (let g = 0; g < 600; g++) {
        const r = next(state, profile, rng, cr, tr, fr)
        state = r.state
        for (const e of r.events) { local.add(e); hit.set(e, (hit.get(e) ?? 0) + 1) }
        if (r.end) { dead++; break }
    }
    const h = state.flags.get('F_HONEY') ?? 0
    honeySum += h
    if (h >= 100) honey100++
    if (local.has(54097) && local.has(54098)) bothDao++
    if (local.has(10409)) ascend++
    maxAge = Math.max(maxAge, state.props.highest.age)
    hist.honey[Math.min(4, Math.floor(h / 50))]++
    hist.age[Math.min(4, Math.floor(state.props.highest.age / 100))]++
}
console.log('games', N, 'avg F_HONEY', (honeySum/N).toFixed(1), '>=100', honey100, 'bothDao', bothDao, '10409飞升', ascend, 'maxAge', maxAge, 'dead', dead)
console.log('watch', Object.fromEntries(watch.map(id => [id, hit.get(id) ?? 0])))
console.log('honey buckets [0-49,50-99,100-149,150-199,200+]', hist.honey)
console.log('age buckets [0-99,100-199,200-299,300-399,400+]', hist.age)
