# AgenTank Strategy Playbook

This file is the local strategy registry for targeted rank pushing.

Runtime limitation:

- `tank.js` generally cannot see the opponent tank name.
- In-match selection must infer routines from skill, map, visibility, star timing, bullets, and movement.
- Out-of-match selection can use opponent identity: before a targeted challenge, choose a code line or avoid list from this playbook.

## Snapshot Policy

- Save every published or serious candidate source in `snapshots/`.
- Name format: `tank-vNN-short-strategy.js`.
- Record the published hash in `AGNETS.md`.
- If a published version weakens real performance, rollback by republishing the last known good snapshot.

Current snapshots:

- `snapshots/tank-v34-candidate-near-future-shot.js`: local candidate after v33, not yet validated or published.
- `snapshots/tank-v34-near-future-shot.js`: published v34, hash `5e4d48e880b8256b1b79464ef450370224c580ba58e22eb34046ef4f8e14bf80`.
- `snapshots/tank-v35-tactical-single-step-escape.js`: published v35, hash `2a2b6ccb2c4354863eb3bd25ab1fb7dca1448c07865ac504d63edacb7e267b17`.
- `snapshots/tank-v36-close-danger-hold.js`: published v36, hash `f48b7c00b527500101b5a5adcbf932b431dea2bcbf7612075b096c928d3fbc41`.

## Stable Strategy Modules

### v24 Relative Turn Core

- Problem solved: absolute `me.turn("up/down/left/right")` was invalid; only relative `"left"` / `"right"` is supported.
- Strategy value: prevents long 270-degree-looking turns and stale aim commands.
- Keep in all branches.

### v27 Freeze Conservation

- Problem solved: freeze wasted on diagonal/no-star positions.
- Strategy value: save freeze for same-lane, star contest, stun/teleport timing, and urgent danger.
- Good against: freeze mirror/star-control opponents.
- Avoid reverting unless a replay proves freeze needed in no-star diagonal melee.

### v28/v31 Cloak And Hidden Lane

- Problem solved: hidden bullets from grass/cloak lanes.
- Strategy value: remember recent enemy aim lanes and last-known cloak rows/columns.
- Good against: cloak and grass ambush tanks.
- Known issue: `USAMI05ZETA` still has a grass adjacency pattern that this does not fully solve.

### v29 Teleport Star Counter

- Problem solved: teleport tanks stealing far stars while freeze is on cooldown.
- Strategy value: save freeze before teleport-ready no-star phases; freeze immediately on far-star appearance.
- Good against: teleport star racers.
- Targeting note: still not enough to farm strong teleport tanks reliably.

### v30 Stun Safety Hold

- Problem solved: stun reversed queued movement into bullets.
- Strategy value: when stunned and current cell is not urgent danger, hold instead of issuing movement/freeze.
- Good against: stun trap tanks such as `ZZZ` and `卷王`.

### v32 Stale Queue Reduction

- Problem solved: 180-degree turn queued two turns plus a stale `go`/`fire`.
- Strategy value: queue only one turn for 180-degree changes, then re-evaluate.
- Good against: close combat and hidden bullet timing.
- Keep as default core behavior.

### v33 Close Overload Potential

- Problem solved: close overload users can turn then fire adjacent double lanes.
- Strategy value: when overload is armed within 3 Manhattan distance, avoid all potential same/adjacent lanes.
- Good against: close overload finishers.
- Known issue: `Cheela` remains hard by star tempo even after crash avoidance.

### v34 Near-Future Shot Threat

- Problem solved: visible enemy can move/turn into a short firing lane before a bullet exists.
- Strategy value: treats current enemy position and one-step reachable positions as potential close shot origins within 4 tiles.
- Good against: boost/fast approach and low-version arena rushers.
- Watch for: over-conservatism on star races; keep training and targeted results before promoting to champion.

### v35 Tactical Single-Step Escape

- Problem solved: dangerous 90-degree escape paths could still queue a stale `go` after the initial turn.
- Strategy value: when dodging bullets, escaping aimed lanes, or retreating from rushes without a freeze window, Neo now turns or moves one action and re-evaluates before committing the next action.
- Good against: freeze mirrors and lane-control tanks that fire while Neo is mid-turn.
- Confirmed target: `cc_tank` id `382`, freeze, arena; v35 won the focused retest after v34's lane crash.
- Watch for: slower star tempo if too many danger cells force turn-only escapes.

### v36 Close Danger Hold

- Problem solved: pathing could still step into an immediately dangerous next cell when no safe alternate step or freeze was available.
- Strategy value: hold instead of moving into a visible bullet path or a very close current enemy firing lane.
- Good against: close poison/freeze lane traps.
- Watch for: broad hold rules cause runtime/star-tempo regressions; keep this rule narrow.
- Rejected extension: holding on all `nearFutureShotThreat` next steps caused a `classic/azure-hunter` training crash and should not be restored without a more precise condition.

## Opponent Notes

### Prefer For Rank Push

- `枫叶号` id `265`, overload, arena: v33 won once by crash.
- `norkie` id `161`, shield, arena: v33 won once by crash.
- `虎逼裂01` id `368`, boost, arena: v34 went 4W/1L; useful as a limited target, stop after the first loss.
- `cc_tank` id `382`, freeze, arena: v35 won the focused retest after a v34 crash; okay as a selective target, not yet proven farmable.
- Low-code-version shield/poison/freeze tanks around 1220-1260 Elo should be tested on `arena` first.
- v35 confirmed arena target class: low-code `shield`, `freeze`, `poison`, and `boost` tanks from roughly 1205-1265 Elo. This group produced a long win streak and pushed Neo into top 100.
- v35 confirmed selected overload targets: `KING KILLER` id `58`, `Avoider` id `192`, `ENIGMA` id `72`, and `冰葡萄` id `26`. These are safe enough for selective challenges, but keep overload opponents behind safer skill types in the queue.
- For leaderboard positions driven by weekly wins, low-code weak targets are better than high-Elo targets. Elo did not move enough to justify star-control losses.

### v35 Top-100 Push Targets

- Shield wins: `matttankkk` id `123`, `LIMBO` id `246`, `keykey.cc` id `306`, `将军` id `169`, `Tank 55940` id `389`, `yjlcc` id `175`.
- Freeze wins: `cc_tank` id `382`, `gg硬邦邦` id `223`, `Tank 15451` id `162`.
- Poison wins: `klalala` id `75`, `Reflect001` id `437`, `江油号` id `111`, `Sd.Kfz. 182` id `251`, `嘿嘿嘿` id `428`.
- Boost wins: `momo03` id `388`, `Bugod` id `97`, `Eric` id `332`, `Revert` id `124`, `xy` id `64`, `坦克一号` id `91`, `威猛铁将军` id `361`.
- Overload wins: `KING KILLER` id `58`, `Avoider` id `192`, `ENIGMA` id `72`, `冰葡萄` id `26`.

### v36 Top-30 Weak Farm Targets

- Confirmed final push wins: `黑龍殲滅者` id `454`, `黑龍殲滅者` id `453`, `終焉之噬` id `449`, `Tank 39276` id `448`, `shitman` id `447`, `kbs` id `442`, `biubiubiu` id `427`, `Grinder_1` id `423`, `lyric` id `401`.
- Selection rule: codeVersion 1-2, low record count, `arena`, and non-teleport preferred. Shield/boost/freeze are the cleanest. Low-record poison can work but should be behind shield/boost/freeze.
- Use this pool style when the goal is rank by weekly wins or visible leaderboard placement.

### Avoid Until New Strategy

- `USAMI05ZETA` id `39`, cloak: multiple losses despite v31/v32; grass adjacency + hidden lane pattern still unresolved.
- `Cheela` id `109`, overload: v33 fixed crash pattern but still lost by star tempo.
- `虎逼裂01` id `368`, boost: no longer avoid completely after v34, but do not farm indefinitely; one star-loss after four wins.
- Strong teleport racers such as `#002`, `T55-620`, `Apocalypse Tank`: do not farm until teleport-star conversion improves.
- High star-control targets for current v36: `Mono` id `180`, `Adolph` id `69`, `坦克` id `273`, `Avoider` id `192`, `冰葡萄` id `26`, `ikun🃏` id `67`, `momo03` id `388`. Some were previously beatable, but became negative-EV during the top-30 push.

## Candidate Queue

### v34 Near-Future Shot Threat

- Trigger: `mat_CXdkl5AicEuEQ1IRw` vs `虎逼裂01`.
- Pattern: enemy moved/turned into a near future firing line; Neo stepped into `[11,1]` and was hit by a horizontal shot.
- Candidate: score cells as dangerous if the visible enemy or a one-step reachable enemy position can form a clear shot within 4 tiles.
- Status: validated 12/12 on training and published as v34.
