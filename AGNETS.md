# AgenTank Notes

These notes capture the working context for future iterations on this tank.

## Source

- Official guide: https://agentank.ai/agent-guide
- Current working directory: `/opt/dev/projects/personal/agentank`
- Tank key: provided by the user in conversation. Do not commit the full key to repo files; use it in API calls as `Authorization: Bearer <tank_key>`.

## Tank Context

- Tank name: `Neo`
- Tank id: `165`
- URL id: `tnk_D9ulIvKkGX41DWros`
- Skill: `freeze`
- Current published code version before this iteration: `1`
- Battle mode: `default`
- Initial standing: unranked among 103 public tanks

## Useful API Endpoints

- Read tank context:
  `GET https://agentank.ai/api/agent/tank`
- Simulate candidate code:
  `POST https://agentank.ai/api/agent/tank/simulate`
- Publish code:
  `POST https://agentank.ai/api/agent/tank/code`
- Recent recorded matches:
  `GET https://agentank.ai/api/agent/tank/matches?limit=10&offset=0`
- Leaderboard:
  `GET https://agentank.ai/api/agent/leaderboard?period=today&sort=win_rate&limit=30`
- Public opponents:
  `GET https://agentank.ai/api/agent/opponents?q=<query>&limit=12`
- Recorded challenge:
  `POST https://agentank.ai/api/agent/tank/challenge`

Publishing requires JSON with `code`, `notes`, and `submittedBy`. Use `submittedBy: "Codex"`.

## Runtime Facts

- The script must define `function onIdle(me, enemy, game)`.
- Positions are arrays: `[x, y]`, never `{ x, y }`.
- Map values:
  - `x`: wall
  - `o`: grass
  - `.`: open ground
- `enemy.tank`, `enemy.bullet`, and `game.star` can be `null`.
- Enemy tanks can be hidden by cloak or grass.
- Enemy bullets are only visible in line of sight.
- `onIdle` is called only when no queued commands remain.
- Usually only one queued action executes per tank per frame.
- `turn(); fire();` queues actions across later frames; the shot does not happen in the same frame as the turn.
- `me.fire()` only creates a bullet when no own bullet is active and `me.status.fireLocked` is false.

## Freeze Skill

- `freeze()` prevents the enemy from acting for 2 frames.
- Cooldown is 34 frames.
- Enemy queued commands are not discarded; they resume after freeze ends.
- Always check:
  `me.skill && me.skill.type === "freeze" && me.skill.remainingCooldownFrames === 0`
- Use freeze when:
  - already lined up for a shot and the enemy is beyond point-blank range
  - the enemy has a clear aimed shot at us
  - it creates enough tempo to finish a lane shot

## Available Training

Maps returned by context:

- `random`
- `classic`
- `arena`
- `public-map-6` (`躲猫猫`)
- `public-map-1` (`smile`)

Training bots:

- `nova-scout`: balanced pathing baseline
- `azure-hunter`: aggressive pressure and aiming test
- `crimson-bastion`: defensive star-control test

Simulation cooldown: 2 seconds per user.

## Baseline Observation

The original version 1 script is a simple BFS star/enemy chaser:

- Shoots when enemy is visible in a clear row/column.
- Moves toward `game.star` or enemy position using BFS.
- Does not use `freeze`.
- Has minimal bullet avoidance.
- Basic `classic` vs `nova-scout` simulation won by enemy crash, not by strong proactive control.

Baseline simulation checked:

- Opponent: `nova-scout`
- Map: `classic`
- Winner: `me`
- Result reason: `crashed`
- Match seed: `4611701795243515324`
- Main lesson: current code can beat easy baseline, but relies on simple lane shots and opponent mistakes.

## Current Local Candidate

Local file: `tank.js`

Main changes in the candidate:

- Adds freeze-aware combat decisions.
- Avoids firing into shielded enemies.
- Avoids firing while own bullet is active or fire-locked.
- Adds visible bullet threat detection and one-step dodging.
- Prioritizes star collection, then falls back to ambush cells when there is no active star.
- Escapes sideways when the visible enemy already has a clear aimed lane and freeze is not available.
- Keeps BFS movement but orders directions toward the target.
- Uses center/patrol fallback when no star or enemy is actionable.

Important iteration findings:

- A missing helper (`manhattan`) and a later signature mismatch were caught by simulation before publishing.
- Repeated BFS for every ambush candidate made runtime too high; it was replaced with one distance map per decision.
- The first ambush-heavy version lost on `public-map-6` against `azure-hunter` because it stayed in an aimed lane while turning to shoot.
- Star-priority targeting plus lane-escape logic fixed that pressure point in follow-up simulations.

Final candidate validation before publish:

- `classic`: won against `nova-scout`, `azure-hunter`, and `crimson-bastion`
- `arena`: won against `nova-scout`, `azure-hunter`, and `crimson-bastion`
- `public-map-6`: won against `nova-scout`, `azure-hunter`, and `crimson-bastion`
- `public-map-1`: won against `nova-scout`, `azure-hunter`, and `crimson-bastion`
- Additional focused check: after lane-escape tuning, `public-map-6` vs `azure-hunter` won 5/5.
- No script logs/errors in the final 12-map/bot regression.

## Version 2 Real Battle Review

First real challenge batch after publishing v2:

- 10 recorded battles, random public opponents and random map
- Result: 4 wins, 6 losses
- Tank moved from unranked to rank 45/106 with Elo 1210 after the batch

Observed opponent routines:

- Star-trap sniper: lets Neo collect or approach a star, then fires down the same row/column while Neo is still turning away.
- Fast lane hunter: races into a clear lane and shoots before visible bullet dodge can react.
- Cloak ambush: cloaks near a lane, then fires from an invisible/remembered position; Neo previously drove into the hidden column.
- Overload double-lane: arms overload and fires two parallel bullets, one in the current lane and one in the adjacent lane.
- Shield bait: shields while Neo approaches star/lane, then fires as Neo steps into a point-blank line.

Version 3 strategy changes:

- Adds per-match memory for our spawn, mirrored enemy spawn guess, and last visible enemy position/direction.
- Uses a remembered/ghost enemy for danger evaluation when the enemy is hidden by cloak or grass.
- Adds danger scoring for current tile, next path step, bullet paths, enemy aimed lanes, cloaked ambush lanes, and overload adjacent lanes.
- Avoids stepping into a dangerous lane when pursuing a star; freezes first if available, otherwise picks a safe lateral step.
- Keeps star priority, but now treats some star approaches as traps rather than blindly racing to the target.

Version 3 training validation:

- Re-ran `classic`, `arena`, `public-map-6`, and `public-map-1` against all three training bots.
- Result: 12/12 wins, no script logs/errors.
- Slowest observed candidate runtime in this grid was about 575ms.

## Version 3 Real Battle Review

Second real challenge batch on v3:

- 10 intended recorded battles; one request returned non-JSON and was retried, producing 10 settled v3 matches.
- Result: 2 wins, 8 losses.
- Elo dropped to 1179, rank 64/108.

Conclusion:

- The broad danger-aware BFS layer was too intrusive. It passed training but harmed real match positioning and star tempo.
- Most losses were still concrete kill-lane failures, not pure navigation failures.
- The next version should not let danger scoring rewrite the whole path. It should use v2-style star pathing, then apply narrow tactical interrupts.

Observed v3 loss patterns:

- Poison close duel: enemy poisoned Neo, then won a short same-row firing race.
- Teleport spawn rush: teleport opponent jumped near Neo's start and fired down the starting column.
- Shield/star bait: opponent shielded or camped near the star and fired as Neo stepped onto the reward tile.
- Overload adjacent-lane shot: Neo avoided one lane but got hit by the parallel overload bullet.
- Cloak/grass ambush: enemy disappeared or stayed semi-hidden, then shot along the remembered lane.

Version 4 strategy changes:

- Removed danger-limited BFS path expansion; restored simple star-first BFS pathing.
- Kept explicit tactical interrupts for current danger and next-step danger.
- Marked remembered enemies as ghost targets and only used them for short-lived close/line danger.
- Added aggressive freeze-attack commits when a visible enemy is in a clear lane at close range, when Neo is poisoned, or when the enemy has overload active.
- For close visible duels without freeze, prefers lateral escape over spending a turn to aim.

Version 4 validation:

- Training grid: 11/12 on first pass, then focused `public-map-6` vs `crimson-bastion` was rechecked.
- Focused recheck after one random failure: 1 immediate win, then a 3-run sample with 2 wins/1 loss, then another 5-run sample with 5 wins.
- No script logs/errors were observed.
- This version is intentionally less intrusive than v3 and should be judged by the next real 10-match batch.

## Version 4 Real Battle Review

Third real challenge batch on v4:

- Result: 2 wins, 8 losses.
- Elo dropped to 1145, rank 80/109.

Conclusion:

- v4 restored path tempo compared with v3 but still failed the main public pattern: short-range same-line duels.
- Many losses were within 1-4 tiles of the enemy. Neo often froze first, but then used the freeze window to turn/fire while remaining in the lane. The opponent fired as freeze ended.
- The repeated failure was not "not seeing the bullet"; it was entering or staying in a lane where the enemy could create a bullet before Neo could leave.

Version 5 strategy changes:

- In close same-line duels, if Neo is not already facing the enemy, freeze is used to escape laterally instead of turning to shoot.
- Queues turn+go after freeze when a lateral escape requires a turn, so the freeze window is used for movement.
- Treats any visible enemy in a clear lane within 6 tiles as high danger even when the enemy is not currently aimed at Neo.
- Keeps the aggressive freeze+fire path only when Neo is already aimed or when range is less immediately lethal.

Version 5 validation:

- Training grid: 12/12 wins after retrying transient TLS/network failures.
- No script logs/errors observed.

## Version 5 Real Battle Review

Fourth real challenge batch on v5:

- Result: 2 wins, 8 losses.
- Two losses ended by `runTime`, which is a hard regression.
- Elo after this batch: 1142, rank 86/114.

Findings:

- The v5 tactical changes did not solve enough real close-lane deaths.
- The code also had a performance bug: the pathfinder was still calling `dangerScore` for every BFS neighbor even when the path danger threshold was effectively unlimited.
- Several non-runtime losses still came from edge or corridor lanes after the enemy was recently seen but no longer directly visible.

Version 6 strategy changes:

- Skips BFS danger scoring whenever path danger is unlimited; this removes the unnecessary runtime cost.
- Extends short-term remembered enemy positions from 18 frames to 50 frames for tactical danger checks.
- Raises visible same-line danger within 6 tiles from moderate to urgent, so it interrupts star/path movement sooner.

Version 6 validation:

- Training grid: 12/12 wins.
- No script logs/errors observed.
- Runtime improved versus v5; slowest observed training run was about 711ms.

## Version 6 Real Battle Review

Fifth real challenge batch on v6:

- First two challenge requests returned HTTP 521 and did not create matches.
- 10 valid recorded battles after补足.
- Result: 7 wins, 3 losses.
- Elo improved to 1257, rank 62/118.
- No `runTime` losses.

Findings:

- v6 is the best version so far.
- Remaining losses were mostly long straight-lane bullets. Neo waited until bullets were within a short 5-tile lookahead before treating them as dangerous, which was too late in long corridors.

Version 7 strategy changes:

- `bulletThreatens` now scans along the bullet direction until wall/boundary instead of only looking 5 future tiles.
- This should trigger earlier lane exits against long-corridor snipers.

Version 7 validation:

- Training grid: 12/12 wins.
- No script logs/errors observed.

## Version 7 Real Battle Review

Sixth real challenge batch on v7:

- Result: 1 win, 9 losses.
- Elo dropped to 1212.

Conclusion:

- Full-lane bullet scanning was too broad. It did not solve the remaining close-duel deaths and likely hurt star tempo/positioning by overreacting to distant bullets.

Version 8 strategy changes:

- Bullet lookahead changed from full lane to 8 tiles.
- This keeps earlier warning than the old 5-tile window while avoiding whole-map overreaction.

Version 8 validation:

- Main training grid had transient non-JSON service responses and one non-reproducible runtime result.
- Missing items were re-run successfully.
- `public-map-1` vs `azure-hunter` was re-run 3 times after the runtime anomaly and won 3/3.
- No script logs/errors observed.

## Version 8 Real Battle Review

Seventh real challenge batch on v8:

- Result: 2 wins, 8 losses.
- Elo dropped to 1187.

Conclusion:

- The 8-tile bullet lookahead still did not improve public results.
- Additional attempted edge-avoidance pathing caused training runtime regressions and was not published.
- The strongest empirical baseline remains v6: 7 wins / 3 losses with no runtime losses.

Version 9 strategy:

- Roll back the high-risk v7/v8 bullet lookahead changes to the v6 5-tile window.
- Remove experimental edge-avoidance BFS.
- Keep v6's runtime fix, 50-frame enemy memory, and urgent <=6 same-line danger.

Version 9 validation:

- Training grid: 12/12 wins.
- No script logs/errors observed.

## Next Iteration Checklist

1. Read recent real matches after publishing.
2. Check whether public opponents expose new failure modes not covered by training bots.
3. Inspect losses frame-by-frame for:
   - dodging too late
   - overvaluing ambush cells versus star control
   - wasting freeze before a shot can land
   - getting stuck near walls or grass
4. Consider targeted public challenges only after reviewing leaderboard opponents.
5. Keep future changes conservative unless they beat this version on the same training grid.

## Iteration Protocol From v9 To v20

New user instruction:

- Continue real recorded battles.
- After each loss, immediately review the replay, make one conservative targeted change, validate, and publish a new version.
- If a change is weaker, roll back to the best-known version.
- Track strong versions explicitly.
- Initial target: iterate toward `codeVersion` 20.

Current champion:

- Champion version: v9
- Champion hash: `c244af4a12a4f105037596b39e35d42fc86e2daade701c9cd0f8958495622a72`
- Same code as v6.
- Best measured batch: 7 wins / 3 losses in 10 real recorded battles, no runtime losses.
- Baseline at start of v9-to-v20 loop: Elo 1194, 24 wins, 56 losses, rank 83/133.

## Version 10 Iteration

Trigger loss:

- Match: `mat_1s8aBhSFbiXDWWlzw`
- Opponent: `舒克号`
- Result: loss by `crashed`
- Pattern: close same-column duel after freeze expired; Neo remained one tile above the enemy and was shot immediately.

Candidate tested:

- Pathfinder first tried to avoid cells within 2 tiles of a visible enemy, falling back to normal BFS if needed.

Validation result:

- Regressed on `public-map-6` vs `crimson-bastion` with intermittent `runTime` losses.
- Focused retest still showed a runtime loss, so the candidate was rejected.

Published v10 as rollback:

- v10 intentionally keeps champion v9/v6 code.
- Purpose is to preserve the stable baseline after a rejected candidate.

## Version 11 Iteration

Trigger loss:

- Match: `mat_JoxkGZfCUV9DGNuKd`
- Opponent: `T55-620`
- Result: loss by `crashed`
- Pattern: teleport-rush opener. Opponent teleported near Neo's starting lane, Neo froze but the opponent was diagonal, so the same-line duel logic did not apply. Neo used the freeze window poorly and was shot immediately after.

Change:

- Add a narrow teleport-rush handler.
- If a visible enemy has `teleport` skill and is within 4 Manhattan distance, Neo freezes if possible and queues a retreat step away from the enemy.
- This does not change normal pathfinding and should not affect non-teleport training bots.

Validation:

- Training grid: 12/12 wins.
- No script logs/errors observed.

## Version 12 Iteration

Trigger loss:

- Match: `mat_JS9eLhWbcOR2z0DLB`
- Opponent: `yaohom`
- Result: loss by `crashed`
- Pattern: Neo recognized immediate danger and selected an escape, but several escape paths only issued `turn` on the current idle frame. The enemy shot landed before Neo got a later `go` opportunity.

Change:

- For urgent evasive branches, use queued movement (`turn` then `go`) instead of a single-frame `moveToward`.
- Applied to bullet dodge, urgent danger escape, teleport-rush retreat, under-aim lane escape, close-shot escape, and safer next-step escape.
- Normal target pursuit and patrol still use single-step `moveToward` to avoid overcommitting during routine movement.

Validation:

- Training grid: 12/12 wins.
- Maps: `classic`, `arena`, `public-map-6`, `public-map-1`.
- Bots: `nova-scout`, `azure-hunter`, `crimson-bastion`.
- No script logs/errors observed.

Status:

- Published as v12.
- Hash: `9d03efa8c04982151be9d973a10d58d069ee2bb9896c871f2eef5b52d763f26c`.
- Champion status: challenger, needs real-match evidence before replacing v6/v9 as empirical champion.

## Version 13 Iteration

Trigger loss:

- Match: `mat_J2PWCvSDKdn0gsDZ2`
- Opponent: `西瓜号`
- Result: loss by `star`
- Pattern: poison star-racer. Opponent collected the first four stars. The second star was decisive: Neo reached one tile from the star while facing it, but the star cell was in the opponent's firing lane. Neo froze and waited, then retreated, allowing the opponent to collect it.

Rejected candidate:

- Broad rule: if an adjacent star was dangerous and freeze was ready, freeze and move into it.
- Validation: failed training at least 2/12 (`classic/nova-scout`, `public-map-6/crimson-bastion`), so it was reverted.

Change:

- Add a narrow poison-racer rule.
- Only when the opponent skill is `poison`, the star is directly one tile ahead, Neo is already facing it, the opponent is within 3 tiles of that star, and no bullet threatens the star cell, freeze and move forward to claim it.
- Keep the original conservative behavior for all non-poison contested stars.

Validation:

- Main training grid: 11/12 wins, with one non-reproducible `runTime` loss on `public-map-1/crimson-bastion`.
- Focused retest on `public-map-1/crimson-bastion`: 5/5 wins.
- No script logs/errors observed.

Status:

- Published as v13.
- Hash: `3e1c08136cdd1484051df4adf4c42ada703b57d10df7ed0500ded73270ade9dd`.
- Champion status: challenger, needs real-match evidence before replacing v6/v9 as empirical champion.

## Version 14 Iteration

Trigger loss:

- Match: `mat_BHHSIyJh8Wz0wn1F7`
- Opponent: `03`
- Result: loss by `runTime`
- Pattern: teleport star-control opponent. Match reached the frame limit with no crash; Neo had high cumulative script runtime (`642`) versus opponent runtime (`71`), so the timeout tie-break went to the opponent.

Change:

- Performance-focused behavior-preserving cleanup.
- When no star exists and no visible enemy exists, target the nearest open center cell without building a full distance map.
- Add direct-line stepping before BFS when the target is in a clear row/column.
- Rewrite ambush-cell search to enumerate the four clear firing rays from the enemy instead of scanning the whole map and testing every cell.

Validation:

- Training grid: 12/12 wins.
- No script logs/errors observed.
- Runtime profile improved on long star/control simulations compared with the previous candidate runs.

Status:

- Published as v14.
- Hash: `7984581455bcd7b37aed36f051d3e84a306197ef01768f52c6118ec5ac05ed5d`.
- Champion status: challenger, needs real-match evidence before replacing v6/v9 as empirical champion.

## Version 15 Iteration

Trigger loss:

- Match: `mat_4JpVE41i2vE5nQeIN`
- Opponent: `ikun🃏`
- Result: loss by `star`
- Pattern: freeze star-control opponent. Neo used freeze during a no-star interval on a dangerous ambush/pathing decision that did not produce a kill. When the next star became contested, Neo's freeze was on cooldown and the opponent used freeze to win the star race.

Change:

- Preserve freeze during no-star phases.
- In the generic "next step is dangerous" pathing branch, only freeze immediately if a star exists or Neo's current cell is already in urgent danger.
- If no star exists and current danger is not urgent, prefer a safe step first; freeze is kept as a fallback only when no safe step exists.

Validation:

- Training grid: 12/12 wins.
- No script logs/errors observed.

Status:

- Published as v15.
- Hash: `603eab5ece6c346ac595c1b9920c3f7f8939d4b5c673816f0db87bb12f9d793a`.
- Champion status: challenger, needs real-match evidence before replacing v6/v9 as empirical champion.

## Version 16 Iteration

Trigger loss:

- Match: `mat_5QkY2ZwBvYe5naC9D`
- Opponent: `ZZZ`
- Result: loss by `crashed`
- Pattern: stun trap. Opponent used `stun` while contesting the first star, then fired up the same lane. Stun reversal moved Neo back into the bullet path.

Change:

- Add a narrow anti-stun preemption.
- If the visible opponent has `stun` ready and is either within 5 Manhattan distance or both tanks are within 3 tiles of the active star, Neo freezes first.
- This aims to prevent stun from corrupting movement during close star races.

Validation:

- Training grid: 12/12 wins.
- No script logs/errors observed.

Status:

- Published as v16.
- Hash: `6d29a2fecf89aa2691dcb46d6941a11f25e47ea1b2cea423be5e4f7d093cf797`.
- Champion status: challenger, needs real-match evidence before replacing v6/v9 as empirical champion.

## Version 17 Iteration

Trigger loss:

- Match: `mat_KzjRmzYL1aR0s1osu`
- Opponent: `Apocalypse Tank`
- Result: loss by `star`
- Pattern: teleport star-racer. Opponent repeatedly teleported directly onto distant stars as soon as teleport cooldown was ready. Chasing the star directly was too slow, and early freezes only delayed the opponent briefly.

Change:

- Add a teleport-star trap target.
- When an active star is far from Neo, the opponent has `teleport`, and enemy teleport cooldown is nearly ready (`<= 8` frames), target a firing-lane ambush cell for the star instead of chasing the star tile directly.
- The intent is to punish the teleport landing while the opponent is visible and fire-locked after teleport.

Validation:

- Training grid: 12/12 wins.
- No script logs/errors observed.

Status:

- Published as v17.
- Hash: `ee923c1c587866ff3a4916908a87e20bff8a3b3db5b494bac5192c71324ea7c9`.
- Champion status: challenger, needs real-match evidence before replacing v6/v9 as empirical champion.

## Version 18 Iteration

Trigger loss:

- Match: `mat_14IQQUOoqxy7FqYwO`
- Opponent: `L5411`
- Result: loss by `runTime`
- Pattern: stun long-game. Match reached the frame limit with equal star count; opponent won the runtime tie-break. Neo also spent freeze before a later stun threat.

Rejected candidates:

- Save freeze when a stun opponent's cooldown is nearly ready. This caused instability in training (`public-map-6/crimson-bastion` loss and a focused retest runtime loss), so it was rejected.
- Manual BFS direction ordering to reduce runtime. This changed path behavior and caused a `classic/nova-scout` training loss, so it was rejected.

Published rollback:

- v18 intentionally keeps the v17 code.
- Purpose is to avoid leaving a weaker candidate online after rejected experiments.
- Published as v18.
- Hash: `ee923c1c587866ff3a4916908a87e20bff8a3b3db5b494bac5192c71324ea7c9`.

## Version 18 Real Battle Note

- v18 won one real challenge against `DKAGENT` by `star`.
- v18 then lost `mat_BkS6fPXQ0Vw2FLfDX` against `Dark Edge` by `crashed`.

## Version 19 Iteration

Trigger loss:

- Match: `mat_BkS6fPXQ0Vw2FLfDX`
- Opponent: `Dark Edge`
- Result: loss by `crashed`
- Pattern: poison prediction. Neo used freeze earlier in a star phase, then Dark Edge used poison to slow Neo's queued movement. The opponent fired into Neo's next tile before the delayed move executed, and Neo moved into the bullet.

Change:

- Preserve freeze against poison timing traps.
- During a star phase, if the opponent has `poison` and its cooldown will be ready within 10 frames, do not spend freeze on generic dangerous pathing unless Neo's current tile is already urgently dangerous.

Validation:

- Training grid: 12/12 wins.
- No script logs/errors observed.

Status:

- Published as v19.
- Hash: `144776102f4b17936d8a0de36b5f35a84ad24d5587dfa08874714ba372e507b7`.
- Champion status: challenger, needs real-match evidence before replacing v6/v9 as empirical champion.

## Version 19 Real Battle Note

- v19 won one real challenge against `03` by `star`.
- v19 then lost `mat_LMBWdz9s1hyHFlqbL` against `LuTaNK` by `crashed`.

## Version 20 Iteration

Trigger loss:

- Match: `mat_LMBWdz9s1hyHFlqbL`
- Opponent: `LuTaNK`
- Result: loss by `crashed`
- Pattern: close same-row duel. Neo selected a lane escape but this remaining duel branch still issued only `turn`; the opponent fired before Neo got the later `go`, so Neo stayed in the bullet lane.

Change:

- Convert the non-freeze close-duel escape branch from `moveToward` to `queueMoveToward`.
- This aligns it with the other urgent evasive branches added in v12.

Validation:

- Training grid: 12/12 wins.
- No script logs/errors observed.

Status:

- Published as v20.
- Hash: `25d0e104906afc0a5f7c593c6ca3e2c4c1eb811c7f86e4b2f8f495cbd7572d6e`.
- Champion status: challenger, needs real-match evidence before replacing v6/v9 as empirical champion.

## Version 21 Iteration

User review notes:

- Some movements looked like they turned the long way around when a 90-degree turn should have been enough.
- Freeze was often spent while the opponent was diagonally offset, producing little immediate value.

Investigation:

- A small simulation confirmed `me.turn("up/right/down/left")` sets an absolute direction.
- The apparent long rotation is therefore most likely caused by first-step path choice or replay animation, not by repeated turn commands.

Change:

- For BFS movement, when several first steps have the same distance-to-goal score, prefer the current direction and then clockwise 90-degree turns before the visually long counter-clockwise option.
- Narrow the generic path-danger freeze branch. It now freezes only when the enemy is in a firing lane, very close, or genuinely contesting the star; otherwise Neo seeks a safe step first.
- Existing tactical freezes for same-line shooting, under-aim defense, close duel, poison-star claim, stun threat, and teleport rush remain.

Validation:

- Training grid: 12/12 wins.
- No script logs/errors observed.

Status:

- Published as v21.
- Hash: `dd49386af9337a661b487bc5da4adb79437909c4318cd6e9483edfe094141fd4`.
- Champion status: challenger, needs real-match evidence before replacing v6/v9 as empirical champion.

## Version 22 Iteration

Trigger loss:

- Match: `mat_3JZBJleT7TeEdxn0b`
- Opponent: `T55-620`
- Result: loss by `crashed`
- Pattern: teleport opener. Opponent teleported onto Neo's starting row near Neo's early path, then fired horizontally before Neo could react.

Change:

- Add an anti-teleport opening step.
- If the opponent has `teleport`, is not visible yet, and Neo is still on its starting row during the first 8 frames, Neo first moves vertically off the starting row.
- This should reduce early same-row teleport ambushes without changing non-teleport matchups.

Validation:

- Main training grid: 11/12 wins, with one `classic/crimson-bastion` loss.
- Focused retest on `classic/crimson-bastion`: 5/5 wins.
- No script logs/errors observed.

Status:

- Published as v22.
- Hash: `fbaa5bf53f280ef8309801f39c68ddd6884c8fdff52e478753274ad9fcdedb21`.
- Champion status: challenger, needs real-match evidence before replacing v6/v9 as empirical champion.

## Version 23 Iteration

Trigger loss:

- Match: `mat_3s8OnM5f83FJaatkI`
- Opponent: `HoGor`
- Result: loss by `crashed`
- Pattern: freeze/star-control into grass lane trap. HoGor took the first star, entered grass near x=2, then fired up the same column. Neo kept moving upward in that column because the visible bullet had not appeared yet.

Change:

- Add hidden enemy lane prediction from the last visible enemy position and direction.
- When the enemy disappears for 1-8 frames, project likely forward cells and score those cells as potential firing origins.
- If a planned next step is in a likely hidden firing lane, Neo treats it as dangerous and seeks a lateral safe step instead.
- This targets grass/cloak lane traps without widening the generic freeze trigger, so freeze should be less likely to be wasted on diagonal, low-value positions.

Validation:

- `node --check tank.js` passed.
- Training grid: 12/12 wins across `classic`, `arena`, `public-map-6`, and `public-map-1` against `nova-scout`, `azure-hunter`, and `crimson-bastion`.
- No script logs/errors observed.

Status:

- Published as v23.
- Hash: `36e6d0cd56d51a327e08f26625f08204c9c4313af8459c8fa90c2bc20d140395`.
- Champion status: challenger, focused on validating hidden-lane behavior in real matches.

## Version 24 Iteration

Trigger losses:

- Match: `mat_D0j3N9lENn035gege`
- Opponent: `ikun🃏`
- Result: loss by `crashed`
- Pattern: close freeze duel. Neo moved next to the second star, froze the opponent, then the opponent resumed and fired up from an adjacent cell as Neo stepped into the bullet lane.
- Match: `mat_6Gs5exX6Y7u3wzcJ9`
- Opponent: `ZZZ`
- Result: loss by `crashed`
- Pattern: stun follow-up duel. Neo froze a stun opponent after losing the first star race, but the opponent resumed, stunned Neo, closed to the same column, and fired into Neo's queued movement.

Root cause found:

- The official guide lists only `me.turn("left")` and `me.turn("right")` as allowed turn commands.
- v23 and earlier were passing absolute headings such as `"up"` and `"down"` into `me.turn(...)`.
- Replay behavior confirmed this caused wrong or long rotations and explains the user's observation that a 90-degree turn sometimes looked like a 270-degree turn.

Change:

- Add relative turn helpers that convert a desired absolute heading into the shortest sequence of `"left"` / `"right"` commands.
- Route all movement and aimed firing through those helpers.
- Keep direct patrol fallback as `me.turn("right")`, because that is already a relative command.
- Update visual turn cost to use true shortest-turn distance.
- Adjust anti-teleport opening movement to prefer the current vertical direction when it already leaves the starting row.

Validation:

- `node --check tank.js` passed.
- Training grid: 12/12 wins across `classic`, `arena`, `public-map-6`, and `public-map-1` against `nova-scout`, `azure-hunter`, and `crimson-bastion`.
- No script logs/errors observed.

Status:

- Published as v24.
- Hash: `c745bc4545c83aaaf5329b3cf364b753e178364f1248fea57262a8b1bfe8dc99`.
- Champion status: likely stronger than v23 because it fixes the turn API misuse directly tied to observed replay failures.

## Version 25 Iteration

Trigger loss:

- Match: `mat_KaCBSJ9XEok7H0KLU`
- Opponent: `ZZZ`
- Result: loss by `crashed`
- Pattern: stun ambush from recently hidden opponent. After Neo collected the first star, ZZZ moved out of direct visibility, used `stun`, then closed into Neo's column and fired while Neo was still affected by stun/queued movement.

Change:

- Add an anti-stun memory freeze rule.
- If the opponent has `stun` and a recent reliable visible/remembered estimate is close, Neo may freeze even when the opponent is not currently visible.
- If Neo is already stunned and freeze is available, freeze a close reliable stun-opponent estimate to interrupt the follow-up.
- This is a narrow exception to the "avoid diagonal freezes" rule: diagonal freeze remains avoided generally, but stun opponents are tempo threats even from diagonal/hidden nearby positions.

Validation:

- `node --check tank.js` passed.
- Training grid: 12/12 wins across `classic`, `arena`, `public-map-6`, and `public-map-1` against `nova-scout`, `azure-hunter`, and `crimson-bastion`.
- No script logs/errors observed.

Status:

- Published as v25.
- Hash: `5a3f4eff99e860c10965c92332ae1bc044641d341076d90e07b928aa5c3babf5`.
- Champion status: challenger; needs real-match validation against stun opponents.

## Version 26 Iteration

Trigger loss:

- Match: `mat_Icfb88Gm7sIKmZLmb`
- Opponent: `ZZZ`
- Result: loss by `crashed`
- Pattern: freeze delayed the stun opponent but did not convert the star. Neo froze ZZZ near the first star, advanced to one tile before the star, then stopped/turned because the star tile was dangerous. Freeze expired, ZZZ stunned Neo, collected the star, and fired up the same column.

Change:

- Add a narrow forced star-claim rule against ready stun opponents.
- If the star is adjacent, Neo is already facing it, the tile is occupiable, and a reliable stun-opponent estimate is within 3 tiles of that star, Neo steps onto the star instead of stopping in the lane.
- The intent is to convert freeze tempo into the contested star before the stun follow-up starts.

Validation:

- `node --check tank.js` passed.
- Training grid: 12/12 wins across `classic`, `arena`, `public-map-6`, and `public-map-1` against `nova-scout`, `azure-hunter`, and `crimson-bastion`.
- No script logs/errors observed.

Status:

- Published as v26.
- Hash: `8c48bd41dda81e365d12a62c2137efef5fbb5361cead39a17a8b34acde4028b7`.
- Champion status: challenger; specifically targeted at ZZZ-style stun star traps.

## Version 27 Iteration

Trigger loss:

- Match: `mat_In0D9hbUYoB3eyTA8`
- Opponent: `LuTaNK`
- Result: loss by `star`
- Pattern: freeze mirror star-control. Neo spent freeze during a no-star phase on a close diagonal opponent, then a new star spawned while freeze was on cooldown. LuTaNK used freeze and lane fire to control multiple stars.

Change:

- Narrow generic path-danger freeze again.
- A close diagonal enemy (`manhattan <= 2`) no longer justifies freeze by itself when there is no active star.
- Generic freeze still fires for clear shooting lanes and for close/star-contested positions.
- This directly addresses the user's observation that freeze was often wasted on diagonal positions with little payoff.

Validation:

- `node --check tank.js` passed.
- Main training grid: 11/12 wins.
- The only main-grid loss was `public-map-6/nova-scout`.
- Focused retest on `public-map-6/nova-scout`: 5/5 wins.
- No script logs/errors observed.

Status:

- Published as v27.
- Hash: `692fc56f2d44c4e6ccbcb69680e6b561617e3935e6599065e34354b76e5c8558`.
- Champion status: challenger; intended to conserve freeze for star/lane value.

## Version 28 Iteration

Trigger loss:

- Match: `mat_0G7wHmhhUWUF75Fh0`
- Opponent: `獨孤求敗`
- Result: loss by `crashed`
- Opponent skill: `cloak`
- Pattern: hidden bullet corridor. The opponent fired left along y=3. Neo could not see the bullet while offset diagonally, then stepped from `[5,2]` to `[5,3]` as the bullet reached that tile.

Change:

- Add short-term enemy aim-lane memory.
- When the enemy is visible, record recent position/direction pairs as possible firing lanes.
- For the next few frames, score cells in the plausible bullet travel window as dangerous even when `enemy.bullet` is not visible.
- This is aimed at cloak/grass/LOS bullet traps where the replay shows a bullet but the script likely did not observe it.

Validation:

- `node --check tank.js` passed.
- Training grid: 12/12 wins across `classic`, `arena`, `public-map-6`, and `public-map-1` against `nova-scout`, `azure-hunter`, and `crimson-bastion`.
- No script logs/errors observed.

Status:

- Published as v28.
- Hash: `5967dbfa9c829a1845f40cb513b52c5387b16daea29bede3677cfce295859659`.
- Champion status: challenger; targeted at hidden bullet lanes.

## Version 29 Iteration

Trigger loss:

- Match: `mat_GKTZXwGCULcGl93a8`
- Opponent: `#002`
- Result: loss by `star`
- Opponent skill: `teleport`
- Pattern: teleport star racer. #002 teleported onto the opening star immediately and later teleported onto distant stars as soon as teleport cooldown was ready. Neo also spent freeze during no-star phases, leaving no freeze window for new far-star teleports.

Change:

- Add teleport-star freeze conservation.
- During no-star phases, if the opponent has `teleport` and cooldown is ready or nearly ready, generic path-danger freeze is suppressed unless Neo is in urgent danger.
- If a far star appears while enemy teleport is ready and Neo has freeze, Neo freezes immediately to buy a two-frame window before the teleport star claim.

Validation:

- `node --check tank.js` passed.
- Training grid: 12/12 wins across `classic`, `arena`, `public-map-6`, and `public-map-1` against `nova-scout`, `azure-hunter`, and `crimson-bastion`.
- No script logs/errors observed.

Status:

- Published as v29.
- Hash: `f7eb8cd45698c129b226cf52635d6dba17e3954f73a83e3feaae3c7193d76e80`.
- Champion status: challenger; targeted at teleport star-race opponents.

## Version 29 Real Battle Note

- v29 won one real challenge against `USAMI05ZETA` by `star`.
- v29 then lost `mat_8JBnxkflsCY9fz05m` against `卷王` by `crashed`.

## Version 30 Iteration

Trigger loss:

- Match: `mat_8JBnxkflsCY9fz05m`
- Opponent: `卷王`
- Result: loss by `crashed`
- Opponent skill: `stun`
- Pattern: stun control reversal into bullet. After Neo collected a star, 卷王 stunned Neo, fired down the x=11 lane, and Neo moved back into the bullet while stunned. Neo froze the opponent, but the already-fired bullet continued and caused the crash.

Change:

- Add conservative stun safety hold.
- If Neo is stunned and the current tile is not urgently dangerous, `onIdle` returns without queuing movement, turning, or freeze.
- This prevents random/reversed stun controls from walking Neo into a bullet when standing still is already safe.
- If the current tile is urgently dangerous, the existing dodge/escape logic is still allowed to run.

Validation:

- `node --check tank.js` passed.
- Training grid: 12/12 wins across `classic`, `arena`, `public-map-6`, and `public-map-1` against `nova-scout`, `azure-hunter`, and `crimson-bastion`.
- No script logs/errors observed.

Status:

- Published as v30.
- Hash: `120fd267c393a2cd796d7ce52e83c4af3fa74bc9af06d4a71b38e39e691854cf`.
- Champion status: current online challenger at the requested v30 milestone.

## Rank Push After v30

Goal:

- Continue iterating and battling until Neo reaches top 100.

Starting state:

- v30 online.
- Elo: `1154`.
- Rank: `175/259`.

Strategy:

- Use targeted public challenges instead of only random challenges.
- Prioritize high-Elo opponents whose skill matchup is more tractable for Neo (`cloak`, `shield`, selected `overload`) to gain Elo faster.
- Still stop and iterate on the first loss for the active version.
- Local strategy registry: `strategies/PLAYBOOK.md`.
- Source snapshots for candidates/published code should go in `snapshots/`.

## Version 31 Iteration

Trigger loss:

- Match: `mat_KruTgs9vTBIL8seTQ`
- Opponent: `USAMI05ZETA`
- Result: loss by `crashed`
- Opponent skill: `cloak`
- Pattern: cloaked lane bullet near the star. USAMI cloaked around `[12,6]`, fired right, and Neo stepped from `[16,5]` onto `[16,6]` toward the star as the unseen bullet reached that tile.

Change:

- Add a stronger recent-cloak lane trap score.
- For a cloak opponent, treat the last known enemy position as threatening any clear row/column lane for a short window, not only the remembered facing direction.
- This handles cloak cases where the opponent turns while hidden before firing.

Validation:

- `node --check tank.js` passed.
- Main training grid: 11/12 wins.
- The only main-grid loss was `public-map-1/azure-hunter` by `runTime`.
- Focused retest on `public-map-1/azure-hunter`: 5/5 wins.
- No script logs/errors observed.

Status:

- Published as v31.
- Hash: `b14fa2575fe69de5d415b46e6a93acce6bafb053923c114ebd6470dd7c73b5f3`.
- Champion status: challenger; targeted at cloak hidden-lane star traps.

## Version 32 Iteration

Trigger loss:

- Match: `mat_0bLv0TMLZSl0nM3dg`
- Opponent: `USAMI05ZETA`
- Result: loss by `crashed`
- Opponent skill: `cloak`
- Pattern: stale queued 180-degree move. Neo queued two turns and a later `go` while turning around near the star. By the time the `go` executed, USAMI had moved into a close lane and fired; Neo stepped into the bullet.

Change:

- Change queued 180-degree turns to only queue the first turn.
- `queueMoveToward` and `queueFireAt` now commit the follow-up `go`/`fire` only when the required turn is 0 or 90 degrees.
- For 180-degree turns, Neo turns once and waits for the next `onIdle` call to re-evaluate the board before moving or firing.
- This reduces stale queued actions in close combat and directly supports the user's earlier observation about long/awkward turn behavior.

Validation:

- `node --check tank.js` passed.
- Training grid: 12/12 wins across `classic`, `arena`, `public-map-6`, and `public-map-1` against `nova-scout`, `azure-hunter`, and `crimson-bastion`.
- No script logs/errors observed.

Status:

- Published as v32.
- Hash: `f76c471b0864ed24d752f1e5241e7424367bc44d633799e59eb3579f48a9596e`.
- Champion status: challenger; improves close-combat reactivity.

## Version 33 Candidate Rejected

Trigger loss:

- Match: `mat_45wtEUYmfBg7tHMr0`
- Opponent: `USAMI05ZETA`
- Result: loss by `crashed`
- Pattern: grass/cloak hidden adjacency. USAMI moved through grass, ended one tile above Neo, and fired down as Neo entered the adjacent lane.

Rejected change:

- Tried a small hidden-area reachability model for recent hidden enemies.
- Initial broad version caused training regression.
- Narrowing it to cloak opponents still produced an unstable `classic/crimson-bastion` focused retest (`4/5` wins).

Decision:

- Rejected and reverted the candidate.
- Current online code remains v32.
- USAMI05ZETA is not a stable targeted climb opponent for this code line; prefer other public targets for rank push.

## Version 33 Iteration

Trigger loss:

- Match: `mat_LJ1AfwUuP5GJ39TxO`
- Opponent: `Cheela`
- Result: loss by `crashed`
- Opponent skill: `overload`
- Pattern: close overload turn-shot. Cheela armed overload, collected a star, then turned and fired two vertical bullets. Neo moved into the adjacent overload lane before the shot because the previous risk model only considered the enemy's current facing direction.

Change:

- Add close overload potential-threat scoring.
- If the enemy has overload armed/active and is within 3 Manhattan distance, Neo treats every possible same/adjacent row or column firing lane as dangerous even before the opponent turns.
- The wider attempted version was rejected because it destabilized training; the published version is limited to close-range overload threats.

Validation:

- `node --check tank.js` passed.
- Main training grid: 11/12 wins.
- The only main-grid loss was `public-map-1/azure-hunter` by `runTime`.
- Focused retest on `public-map-1/azure-hunter`: 4/5 wins, with the loss also by `runTime`.
- No script logs/errors observed.

Status:

- Published as v33.
- Hash: `d0e2db19df775849960eca8de633b0ba0528a6e161cde823ad2b637b43b252dc`.
- Champion status: challenger; targeted at close overload finishers.

## Version 34 Iteration

Trigger loss:

- Match: `mat_CXdkl5AicEuEQ1IRw`
- Opponent: `虎逼裂01`
- Result: loss by `crashed`
- Opponent skill: `boost`
- Pattern: near-future firing line. On `arena`, Neo moved to `[11,1]` while the opponent was near `[9,2]`; the opponent then reached/aimed into row 1 and fired right before Neo could react.

Change:

- Add near-future shot threat scoring.
- A cell is dangerous if the visible enemy's current position or any one-step reachable position can form a clear shot within 4 tiles.
- This handles close timing traps where the opponent moves/turns into a firing line one frame before the bullet exists.

Validation:

- `node --check tank.js` passed.
- Training grid: 12/12 wins across `classic`, `arena`, `public-map-6`, and `public-map-1` against `nova-scout`, `azure-hunter`, and `crimson-bastion`.
- Snapshot saved: `snapshots/tank-v34-near-future-shot.js`.
- No script logs/errors observed.

Status:

- Published as v34.
- Hash: `5e4d48e880b8256b1b79464ef450370224c580ba58e22eb34046ef4f8e14bf80`.
- Champion status: challenger; targeted at boost/close future-lane traps.

## Version 35 Iteration

Trigger loss:

- Match: `mat_5pKAhe7AfeJCDGAOS`
- Opponent: `cc_tank`
- Result: loss by `crashed`
- Opponent skill: `freeze`
- Pattern: freeze mirror lane trap on `arena`. Neo moved along row 3 toward center/star while `cc_tank` settled near `[7,3]`. A right-moving bullet was created from `[7,3]` and reached Neo at `[10,3]` before a queued turn/escape could move out of the lane.

Change:

- Tactical escapes now use one action and then re-evaluate instead of queueing a 90-degree `turn+go`.
- Applied to visible bullet dodge, urgent danger escape, teleport rush retreat, close duel escape, under-aim escape, close shot-turn escape, and safer path fallback.
- Intention: keep v32's stale-queue protection for 180-degree turns and extend the same idea to dangerous 90-degree escapes. If Neo must turn before leaving a lane, the next frame should re-read bullets and enemy direction before committing the `go`.
- Freeze-window escape still keeps its queued movement because the enemy is intentionally frozen for that short tempo window.

Validation:

- `node --check tank.js` passed.
- Training grid: 12/12 wins across `classic`, `arena`, `public-map-6`, and `public-map-1` against `nova-scout`, `azure-hunter`, and `crimson-bastion`.
- Snapshot saved: `snapshots/tank-v35-tactical-single-step-escape.js`.
- Published as v35.
- Hash: `2a2b6ccb2c4354863eb3bd25ab1fb7dca1448c07865ac504d63edacb7e267b17`.
- Focused real retest: v35 beat `cc_tank` on `arena` in `mat_Dved0Fuf7XP8R7t3b` by `crashed`.

Status:

- Champion status: current online challenger; keep as a strong strategy backup unless later batches prove the slower escape commitment loses too much star tempo.

## Rank Push After v35

Starting state:

- After the `cc_tank` fix/retest, Neo was v35 at rank `140/263`, then `115/263` after the first targeted batch.

Targeting strategy:

- Use `arena` for predictable lanes and fast recorded challenges.
- Prefer low-code-version `shield`, `freeze`, `poison`, and `boost` opponents in the 1200-1265 Elo band.
- Use selected `overload` opponents only after the safer skill matchups; v33/v35 overload handling was sufficient for several low/mid-version targets.
- Avoid strong `teleport` and known hard cloak/grass ambush opponents until a dedicated branch improves star conversion and hidden-adjacent threats.

Successful v35 arena targets:

- `cc_tank` id `382`, freeze
- `matttankkk` id `123`, shield
- `LIMBO` id `246`, shield
- `klalala` id `75`, poison
- `momo03` id `388`, boost
- `Bugod` id `97`, boost
- `KING KILLER` id `58`, overload
- `Avoider` id `192`, overload
- `ENIGMA` id `72`, overload
- `冰葡萄` id `26`, overload
- `keykey.cc` id `306`, shield
- `Eric` id `332`, boost
- `gg硬邦邦` id `223`, freeze
- `Revert` id `124`, boost
- `将军` id `169`, shield
- `Reflect001` id `437`, poison
- `江油号` id `111`, poison
- `Sd.Kfz. 182` id `251`, poison
- `嘿嘿嘿` id `428`, poison
- `xy` id `64`, boost
- `坦克一号` id `91`, boost
- `Tank 55940` id `389`, shield
- `yjlcc` id `175`, shield
- `Tank 15451` id `162`, freeze
- `威猛铁将军` id `361`, boost

Outcome:

- v35 won the full recorded push sequence after the initial `cc_tank` loss-trigger fix.
- Final checked standing: rank `76/264`, wins `88`, losses `99`, code version `35`, hash `2a2b6ccb2c4354863eb3bd25ab1fb7dca1448c07865ac504d63edacb7e267b17`.
- Initial top-100 objective achieved.

## Version 36 Iteration

Trigger losses:

- `mat_3D690flqMQnDH7i6I` vs `Mono`, poison, `arena`, loss by `crashed`.
- Pattern: Neo stepped from `[6,7]` to `[6,6]` while the enemy was close enough to form an immediate adjacent firing lane. With freeze unavailable and no safe alternate path, v35 still allowed the dangerous path step.

Change:

- Added `shouldHoldInsteadOfDangerStep`.
- If the next path step is threatened by a visible bullet, or is within 2 tiles of a current enemy straight shot, and the current tile is not already being hit by a bullet, Neo holds instead of walking into the dangerous next cell.
- This is intentionally narrower than the rejected broad hold rule; the first v36 candidate held on any higher next danger and caused `public-map-1` runtime regressions.

Validation:

- `node --check tank.js` passed.
- Final narrowed v36 training grid: 12/12 wins across the 4 maps and 3 training bots.
- Snapshot saved: `snapshots/tank-v36-close-danger-hold.js`.
- Published as v36.
- Hash: `f48b7c00b527500101b5a5adcbf932b431dea2bcbf7612075b096c928d3fbc41`.

Status:

- Champion status: current online version.

## Version 37 Candidate Rejected

Trigger loss:

- `mat_Ho93quX3utdFreNC9` vs `ikun🃏`, freeze, `arena`, loss by `crashed`.
- Pattern: Neo walked into a one-step future close lane near `[4,1]`; the enemy moved/aimed into row 1 and fired before Neo could leave.

Rejected change:

- Tried extending v36 hold to any next step that triggered `nearFutureShotThreat`.
- Main grid showed a `classic/azure-hunter` crash regression.
- Decision: reject and revert locally to v36. Online version remained v36.

## Rank Push To Top 30

Goal:

- Continue from top 100 and push to rank `<= 30` with the most pragmatic method.

Findings:

- Standing rank in this phase tracked weekly/visible leaderboard activity more than Elo. Neo's Elo stayed around `1152`, while rank moved mainly with accumulated wins.
- Beating high-Elo star-control tanks was not worth the loss risk. `Mono`, `Adolph`, `坦克`, `Avoider`, `冰葡萄`, `ikun🃏`, and later `momo03` all showed star-control or close-lane risk after earlier wins.
- The most efficient climb was farming low-code-version, low-record public tanks on `arena`.

Weak-target farm pool that worked:

- `黑龍殲滅者` id `454`, boost
- `黑龍殲滅者` id `453`, shield
- `終焉之噬` id `449`, freeze
- `Tank 39276` id `448`, boost
- `shitman` id `447`, boost
- `kbs` id `442`, freeze
- `biubiubiu` id `427`, shield
- `Grinder_1` id `423`, shield
- `lyric` id `401`, boost

Outcome:

- Final checked standing: rank `30/275`, visible on top: `true`.
- Final checked record: wins `155`, losses `108`, Elo `1152`, online version `36`.
- Top-30 objective achieved.
