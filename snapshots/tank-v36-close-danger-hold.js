var DIRS = ["up", "right", "down", "left"];
var DELTAS = {
  up: [0, -1],
  right: [1, 0],
  down: [0, 1],
  left: [-1, 0]
};
var MEMORY = {
  frame: -1,
  myStart: null,
  enemyGuess: null,
  lastEnemy: null,
  lastEnemyFrame: -999,
  enemyAimLanes: []
};

function onIdle(me, enemy, game) {
  var myPos = me.tank.position;
  var myDir = me.tank.direction;
  var enemyTank = enemy.tank;
  var enemyBullet = enemy.bullet;
  var map = game.map;
  updateMemory(me, enemy, game);

  var dangerEnemy = enemyTank || rememberedEnemy(game);
  var dangerCtx = {
    enemy: enemy,
    dangerEnemy: dangerEnemy
  };

  if (isStunned(me) &&
      dangerScore(myPos, dangerEnemy, enemyBullet, enemy, map) < 70) {
    return;
  }

  var teleportOpening = teleportOpeningStep(myPos, myDir, enemy, enemyTank, enemyBullet, map, game);
  if (teleportOpening) {
    queueMoveToward(me, myDir, myPos, teleportOpening);
    return;
  }

  var dodge = bestDodge(myPos, myDir, enemyBullet, enemyTank, map);
  if (dodge) {
    moveToward(me, myDir, myPos, dodge);
    return;
  }

  if (dangerScore(myPos, dangerEnemy, enemyBullet, enemy, map) >= 70) {
    var urgentEscape = bestSafeStep(myPos, myDir, map, enemyTank, enemyBullet, dangerCtx);
    if (urgentEscape) {
      moveToward(me, myDir, myPos, urgentEscape);
      return;
    }
  }

  if (shouldFreezeStunEnemy(me, enemy, myPos, dangerEnemy, game.star, game)) {
    me.freeze();
    return;
  }

  if (shouldFreezeTeleportStar(me, enemy, myPos, game.star)) {
    me.freeze();
    return;
  }

  if (shouldForceClaimStunStar(myPos, myDir, game.star, enemy, dangerEnemy, enemyTank, enemyBullet, map, game)) {
    me.go();
    return;
  }

  if (enemyTank) {
    var shotDir = clearShotDir(myPos, enemyTank.position, map);
    var canHit = shotDir && !enemy.status.shielded && !me.status.fireLocked && !me.bullet;
    var underAim = enemyCanShootMe(myPos, enemyTank, map);

    if (isTeleportRush(enemy, myPos, enemyTank.position)) {
      if (canFreeze(me)) {
        me.freeze();
      }
      var rushEscape = simpleRetreatStep(myPos, myDir, enemyTank, map, enemyBullet);
      if (rushEscape) {
        moveToward(me, myDir, myPos, rushEscape);
        return;
      }
    }

    if (canHit && shotDistance(myPos, enemyTank.position) <= 4 && myDir !== shotDir) {
      var duelEscape = laneEscape(myPos, myDir, enemyTank, map, enemyBullet);
      if (canFreeze(me)) {
        me.freeze();
        if (duelEscape) {
          queueMoveToward(me, myDir, myPos, duelEscape);
        } else {
          queueFireAt(me, myDir, shotDir);
        }
        return;
      }

      if (duelEscape) {
        moveToward(me, myDir, myPos, duelEscape);
        return;
      }
    }

    if (canHit && canFreeze(me) && shouldFreezeAttack(me, enemy, myPos, enemyTank.position)) {
      me.freeze();
      if (myDir === shotDir) {
        me.fire();
      } else {
        queueFireAt(me, myDir, shotDir);
      }
      return;
    }

    if (canHit && myDir === shotDir) {
      if (canFreeze(me) && shotDistance(myPos, enemyTank.position) > 2) {
        me.freeze();
        me.fire();
      } else {
        me.fire();
      }
      return;
    }

    if (underAim) {
      if (canFreeze(me)) {
        me.freeze();
        if (canHit) {
          if (myDir === shotDir) {
            me.fire();
          } else {
            queueFireAt(me, myDir, shotDir);
          }
        }
        return;
      }

      var escape = laneEscape(myPos, myDir, enemyTank, map, enemyBullet);
      if (escape) {
        moveToward(me, myDir, myPos, escape);
        return;
      }
    }

    if (canHit && shouldTakeShotTurn(myPos, enemyTank.position, enemyBullet, map)) {
      if (shotDistance(myPos, enemyTank.position) <= 4) {
      var closeEscape = laneEscape(myPos, myDir, enemyTank, map, enemyBullet);
      if (closeEscape) {
        moveToward(me, myDir, myPos, closeEscape);
        return;
      }
      }
      turnToward(me, myDir, shotDir);
      return;
    }
  }

  var target = chooseTarget(myPos, enemy, game.star, map);
  var next = nextStep(myPos, target, map, enemyTank, enemyBullet, dangerCtx, myDir);
  if (next) {
    var nextDanger = dangerScore(next, dangerEnemy, enemyBullet, enemy, map);
    if (nextDanger >= 55) {
      if (enemyTank && canFreeze(me)) {
        if (canFreezeClaimPoisonStar(myPos, myDir, next, game.star, enemyTank, enemyBullet, enemy, map)) {
          me.freeze();
          me.go();
          return;
        }
        if ((shouldFreezeForPathDanger(myPos, next, game.star, enemy, enemyTank, map) &&
             !shouldSaveFreezeForPoison(enemy) &&
             !shouldSaveFreezeForTeleport(enemy, game.star)) ||
            dangerScore(myPos, dangerEnemy, enemyBullet, enemy, map) >= 70) {
          me.freeze();
          return;
        }
      }

      var safer = bestSafeStep(myPos, myDir, map, enemyTank, enemyBullet, dangerCtx);
      if (safer) {
        moveToward(me, myDir, myPos, safer);
        return;
      }
      if (enemyTank && canFreeze(me)) {
        me.freeze();
        return;
      }
      if (shouldHoldInsteadOfDangerStep(myPos, next, nextDanger, dangerEnemy, enemyBullet, map)) {
        return;
      }
    }
    moveToward(me, myDir, myPos, next);
    return;
  }

  var patrolStep = bestPatrol(myPos, myDir, map, enemyTank, enemyBullet, dangerCtx);
  if (patrolStep) {
    moveToward(me, myDir, myPos, patrolStep);
  } else {
    me.turn("right");
  }
}

function canFreeze(me) {
  return me.skill &&
    me.skill.type === "freeze" &&
    me.skill.remainingCooldownFrames === 0 &&
    typeof me.freeze === "function";
}

function canFreezeClaimPoisonStar(myPos, myDir, next, star, enemyTank, enemyBullet, enemy, map) {
  if (!enemy || !enemy.skill || enemy.skill.type !== "poison") return false;
  if (!star || !next || !samePos(next, star)) return false;
  if (manhattan(myPos, star) !== 1) return false;
  if (directionTo(myPos, next) !== myDir) return false;
  if (!enemyTank || manhattan(enemyTank.position, star) > 3) return false;
  if (bulletThreatens(next, enemyBullet, map)) return false;
  return isOpen(next, map);
}

function shouldFreezeAttack(me, enemy, myPos, enemyPos) {
  var dist = shotDistance(myPos, enemyPos);
  if (dist <= 5) return true;
  if (me.status && me.status.poisoned) return true;
  if (enemyIsOverloaded(enemy)) return true;
  return dist <= 8 && enemy.status && (enemy.status.boosted || enemy.status.cloaked);
}

function isTeleportRush(enemy, myPos, enemyPos) {
  return enemy &&
    enemy.skill &&
    enemy.skill.type === "teleport" &&
    manhattan(myPos, enemyPos) <= 4;
}

function isStunThreat(enemy, myPos, enemyPos, star) {
  if (!enemy ||
      !enemy.skill ||
      enemy.skill.type !== "stun" ||
      enemy.skill.remainingCooldownFrames !== 0) return false;
  if (manhattan(myPos, enemyPos) <= 5) return true;
  return !!(star &&
    manhattan(myPos, star) <= 3 &&
    manhattan(enemyPos, star) <= 3);
}

function shouldFreezeStunEnemy(me, enemy, myPos, enemyEstimate, star, game) {
  if (!canFreeze(me) ||
      !enemy ||
      !enemy.skill ||
      enemy.skill.type !== "stun" ||
      !reliableEnemyEstimate(enemyEstimate, game)) return false;

  if (isStunned(me) && manhattan(myPos, enemyEstimate.position) <= 7) return true;
  return isStunThreat(enemy, myPos, enemyEstimate.position, star);
}

function shouldForceClaimStunStar(myPos, myDir, star, enemy, enemyEstimate, enemyTank, enemyBullet, map, game) {
  if (!star ||
      !enemy ||
      !enemy.skill ||
      enemy.skill.type !== "stun" ||
      enemy.skill.remainingCooldownFrames > 3 ||
      manhattan(myPos, star) !== 1 ||
      directionTo(myPos, star) !== myDir ||
      !canOccupy(star, map, enemyTank, enemyBullet) ||
      bulletThreatens(star, enemyBullet, map) ||
      !reliableEnemyEstimate(enemyEstimate, game)) return false;

  return manhattan(enemyEstimate.position, star) <= 3;
}

function reliableEnemyEstimate(enemyTank, game) {
  if (!enemyTank) return false;
  if (!enemyTank.ghost) return true;
  return !!(MEMORY.lastEnemy && game.frames - MEMORY.lastEnemyFrame <= 8);
}

function isStunned(me) {
  return !!((me.status && me.status.stunned) ||
    (me.effects && me.effects.debuff && me.effects.debuff.type === "stun"));
}

function shouldSaveFreezeForPoison(enemy) {
  return !!(enemy &&
    enemy.skill &&
    enemy.skill.type === "poison" &&
    enemy.skill.remainingCooldownFrames > 0 &&
    enemy.skill.remainingCooldownFrames <= 10);
}

function shouldSaveFreezeForTeleport(enemy, star) {
  return !!(!star &&
    enemy &&
    enemy.skill &&
    enemy.skill.type === "teleport" &&
    enemy.skill.remainingCooldownFrames <= 12);
}

function shouldFreezeTeleportStar(me, enemy, myPos, star) {
  return !!(canFreeze(me) &&
    star &&
    enemy &&
    enemy.skill &&
    enemy.skill.type === "teleport" &&
    enemy.skill.remainingCooldownFrames === 0 &&
    manhattan(myPos, star) > 5);
}

function shouldFreezeForPathDanger(myPos, next, star, enemy, enemyTank, map) {
  if (!enemyTank) return false;
  if (clearShotDir(myPos, enemyTank.position, map)) return true;
  if (!star) return false;

  var myStar = manhattan(myPos, star);
  var enemyStar = manhattan(enemyTank.position, star);
  if (manhattan(myPos, enemyTank.position) <= 2 &&
      (myStar <= 3 || enemyStar <= 3)) return true;
  if (samePos(next, star) && enemyStar <= 3) return true;
  if (myStar <= 3 && enemyStar <= 3) return true;
  if (enemy && enemy.skill && enemy.skill.type === "stun" && myStar <= 4 && enemyStar <= 4) return true;
  return false;
}

function teleportOpeningStep(myPos, myDir, enemy, enemyTank, enemyBullet, map, game) {
  if (!enemy ||
      !enemy.skill ||
      enemy.skill.type !== "teleport" ||
      game.frames > 8 ||
      enemyTank) return null;
  if (!MEMORY.myStart || myPos[1] !== MEMORY.myStart[1]) return null;

  var dirs = (myDir === "up" || myDir === "down") ?
    [myDir, myDir === "up" ? "down" : "up"] :
    ["down", "up"];
  for (var i = 0; i < dirs.length; i++) {
    var p = add(myPos, DELTAS[dirs[i]]);
    if (canOccupy(p, map, enemyTank, enemyBullet)) return p;
  }
  return null;
}

function visualTurnCost(currentDir, targetDir) {
  if (currentDir === targetDir) return 0;
  var current = dirIndex(currentDir);
  var target = dirIndex(targetDir);
  if (current < 0 || target < 0) return 4;
  var rightTurns = (target - current + 4) % 4;
  var leftTurns = (current - target + 4) % 4;
  return Math.min(rightTurns, leftTurns);
}

function dirIndex(dir) {
  for (var i = 0; i < DIRS.length; i++) {
    if (DIRS[i] === dir) return i;
  }
  return -1;
}

function updateMemory(me, enemy, game) {
  if (game.frames < MEMORY.frame) {
    MEMORY.myStart = null;
    MEMORY.enemyGuess = null;
    MEMORY.lastEnemy = null;
    MEMORY.lastEnemyFrame = -999;
    MEMORY.enemyAimLanes = [];
  }
  MEMORY.frame = game.frames;

  if (!MEMORY.myStart) {
    MEMORY.myStart = [me.tank.position[0], me.tank.position[1]];
    MEMORY.enemyGuess = [
      game.map.length - 1 - me.tank.position[0],
      game.map[0].length - 1 - me.tank.position[1]
    ];
  }

  if (enemy.tank) {
    MEMORY.lastEnemy = {
      position: [enemy.tank.position[0], enemy.tank.position[1]],
      direction: enemy.tank.direction
    };
    MEMORY.lastEnemyFrame = game.frames;
    rememberEnemyAim(enemy.tank, game);
  }
}

function rememberEnemyAim(enemyTank, game) {
  if (!enemyTank || !enemyTank.direction) return;
  if (!MEMORY.enemyAimLanes) MEMORY.enemyAimLanes = [];

  var lane = {
    position: [enemyTank.position[0], enemyTank.position[1]],
    direction: enemyTank.direction,
    frame: game.frames
  };
  var last = MEMORY.enemyAimLanes[MEMORY.enemyAimLanes.length - 1];
  if (!last ||
      last.direction !== lane.direction ||
      !samePos(last.position, lane.position)) {
    MEMORY.enemyAimLanes.push(lane);
  }

  while (MEMORY.enemyAimLanes.length > 10 ||
      (MEMORY.enemyAimLanes.length &&
       game.frames - MEMORY.enemyAimLanes[0].frame > 8)) {
    MEMORY.enemyAimLanes.shift();
  }
}

function rememberedEnemy(game) {
  if (MEMORY.lastEnemy && game.frames - MEMORY.lastEnemyFrame <= 50) {
    return {
      position: [MEMORY.lastEnemy.position[0], MEMORY.lastEnemy.position[1]],
      direction: MEMORY.lastEnemy.direction,
      ghost: true
    };
  }
  if (MEMORY.enemyGuess && game.frames <= 20) {
    return {
      position: MEMORY.enemyGuess,
      direction: directionTo(MEMORY.enemyGuess, MEMORY.myStart || [2, 2]),
      ghost: true
    };
  }
  return null;
}

function chooseTarget(myPos, enemy, star, map) {
  var enemyTank = enemy.tank;
  if (star) {
    if (shouldTrapTeleportStar(myPos, enemy, star)) {
      var trapDistances = distanceMap(myPos, map);
      var trap = bestAmbushCell(myPos, star, null, map, trapDistances);
      if (trap) return trap;
    }
    return star;
  }
  if (!enemyTank) return nearestOpenCenterCell(map);

  var distances = distanceMap(myPos, map);
  if (enemyTank) {
    var ambush = bestAmbushCell(myPos, enemyTank.position, null, map, distances);
    if (ambush) return ambush;
  }
  return nearestCenterCell(myPos, map, distances);
}

function shouldTrapTeleportStar(myPos, enemy, star) {
  return !!(enemy &&
    enemy.skill &&
    enemy.skill.type === "teleport" &&
    enemy.skill.remainingCooldownFrames <= 8 &&
    manhattan(myPos, star) > 5);
}

function bestAmbushCell(myPos, enemyPos, star, map, distances) {
  var best = null;
  var bestScore = 999999;
  for (var d = 0; d < DIRS.length; d++) {
    var step = DELTAS[DIRS[d]];
    var p = add(enemyPos, step);
    while (isOpen(p, map)) {
      var distMe = distances[key(p)];
      if (distMe !== undefined) {
        var lane = shotDistance(p, enemyPos);
        var score = distMe * 6 + lane;
        if (star) {
          score += manhattan(p, star) * 2;
        }
        if (lane <= 2) score -= 3;
        if (score < bestScore) {
          bestScore = score;
          best = p;
        }
      }
      p = add(p, step);
    }
  }
  return best;
}

function nextStep(start, goal, map, enemyTank, enemyBullet, dangerCtx, currentDir) {
  if (!goal) return null;
  if (samePos(start, goal)) return null;

  var direct = directStep(start, goal, map, enemyTank, enemyBullet);
  if (direct) return direct;

  return nextStepWithLimit(start, goal, map, enemyTank, enemyBullet, dangerCtx, 999999, currentDir);
}

function directStep(start, goal, map, enemyTank, enemyBullet) {
  var dir = clearShotDir(start, goal, map);
  if (!dir) return null;

  var next = add(start, DELTAS[dir]);
  if (!canOccupy(next, map, enemyTank, enemyBullet)) return null;
  return next;
}

function nextStepWithLimit(start, goal, map, enemyTank, enemyBullet, dangerCtx, maxDanger, currentDir) {
  var queue = [{ pos: start, first: null }];
  var seen = {};
  seen[key(start)] = true;

  for (var head = 0; head < queue.length; head++) {
    var item = queue[head];
    if (samePos(item.pos, goal)) return item.first;

    var ordered = orderedDirs(item.pos, goal, item.pos === start ? currentDir : null);
    for (var i = 0; i < ordered.length; i++) {
      var next = add(item.pos, DELTAS[ordered[i]]);
      var k = key(next);
      if (seen[k]) continue;
      if (!canOccupy(next, map, enemyTank, enemyBullet)) continue;
      if (dangerCtx && maxDanger < 999999 &&
          dangerScore(next, dangerCtx.dangerEnemy, enemyBullet, dangerCtx.enemy, map) > maxDanger) continue;
      seen[k] = true;
      queue.push({ pos: next, first: item.first || next });
    }
  }
  return null;
}

function orderedDirs(from, goal, currentDir) {
  var dirs = DIRS.slice();
  dirs.sort(function (a, b) {
    var distDelta = manhattan(add(from, DELTAS[a]), goal) - manhattan(add(from, DELTAS[b]), goal);
    if (distDelta !== 0) return distDelta;
    if (currentDir) return visualTurnCost(currentDir, a) - visualTurnCost(currentDir, b);
    return 0;
  });
  return dirs;
}

function bestDodge(myPos, myDir, bullet, enemyTank, map) {
  if (!bulletThreatens(myPos, bullet, map)) return null;

  var best = null;
  var bestScore = -999999;
  for (var i = 0; i < DIRS.length; i++) {
    var dir = DIRS[i];
    var p = add(myPos, DELTAS[dir]);
    if (!canOccupy(p, map, enemyTank, bullet)) continue;
    if (bulletThreatens(p, bullet, map)) continue;

    var score = openNeighbors(p, map) * 4;
    if (myDir === dir) score += 20;
    if (enemyTank && clearShotDir(p, enemyTank.position, map)) score += 3;
    if (score > bestScore) {
      bestScore = score;
      best = p;
    }
  }
  return best;
}

function laneEscape(myPos, myDir, enemyTank, map, enemyBullet) {
  var candidates;
  if (enemyTank.position[0] === myPos[0]) {
    candidates = ["left", "right"];
  } else {
    candidates = ["up", "down"];
  }

  var best = null;
  var bestScore = -999999;
  for (var i = 0; i < candidates.length; i++) {
    var dir = candidates[i];
    var p = add(myPos, DELTAS[dir]);
    if (!canOccupy(p, map, enemyTank, enemyBullet)) continue;
    if (clearShotDir(enemyTank.position, p, map) &&
        enemyTank.direction === directionTo(enemyTank.position, p)) continue;

    var score = openNeighbors(p, map) * 3;
    if (myDir === dir) score += 10;
    if (!bulletThreatens(p, enemyBullet, map)) score += 5;
    if (score > bestScore) {
      bestScore = score;
      best = p;
    }
  }
  return best;
}

function bestSafeStep(myPos, myDir, map, enemyTank, enemyBullet, dangerCtx) {
  var best = null;
  var bestScore = -999999;
  for (var i = 0; i < DIRS.length; i++) {
    var dir = DIRS[i];
    var p = add(myPos, DELTAS[dir]);
    if (!canOccupy(p, map, enemyTank, enemyBullet)) continue;

    var danger = dangerScore(p, dangerCtx.dangerEnemy, enemyBullet, dangerCtx.enemy, map);
    if (danger >= 55) continue;

    var score = openNeighbors(p, map) * 5 - danger;
    if (myDir === dir) score += 8;
    if (dangerCtx.dangerEnemy) score += manhattan(p, dangerCtx.dangerEnemy.position);
    if (score > bestScore) {
      bestScore = score;
      best = p;
    }
  }
  return best;
}

function simpleRetreatStep(myPos, myDir, enemyTank, map, enemyBullet) {
  var best = null;
  var bestScore = -999999;
  for (var i = 0; i < DIRS.length; i++) {
    var dir = DIRS[i];
    var p = add(myPos, DELTAS[dir]);
    if (!canOccupy(p, map, enemyTank, enemyBullet)) continue;
    if (bulletThreatens(p, enemyBullet, map)) continue;

    var score = manhattan(p, enemyTank.position) * 10 + openNeighbors(p, map) * 3;
    if (myDir === dir) score += 5;
    if (clearShotDir(enemyTank.position, p, map)) score -= 20;
    if (score > bestScore) {
      bestScore = score;
      best = p;
    }
  }
  return best;
}

function bestPatrol(myPos, myDir, map, enemyTank, enemyBullet, dangerCtx) {
  var best = null;
  var bestScore = -999999;
  var center = nearestCenterCell(myPos, map);

  for (var i = 0; i < DIRS.length; i++) {
    var dir = DIRS[i];
    var p = add(myPos, DELTAS[dir]);
    if (!canOccupy(p, map, enemyTank, enemyBullet)) continue;

    var danger = dangerCtx ? dangerScore(p, dangerCtx.dangerEnemy, enemyBullet, dangerCtx.enemy, map) : 0;
    if (danger >= 70) continue;

    var score = openNeighbors(p, map) * 5 - manhattan(p, center) - danger;
    if (dir === myDir) score += 2;
    if (enemyTank && clearShotDir(p, enemyTank.position, map)) score += 10;
    if (score > bestScore) {
      bestScore = score;
      best = p;
    }
  }
  return best;
}

function moveToward(me, currentDir, from, to) {
  var dir = directionTo(from, to);
  if (currentDir === dir) {
    me.go();
  } else {
    turnToward(me, currentDir, dir);
  }
}

function queueMoveToward(me, currentDir, from, to) {
  var dir = directionTo(from, to);
  if (currentDir !== dir) {
    if (!queueTurnToward(me, currentDir, dir)) return;
  }
  me.go();
}

function queueFireAt(me, currentDir, targetDir) {
  if (currentDir !== targetDir) {
    if (!queueTurnToward(me, currentDir, targetDir)) return;
  }
  me.fire();
}

function turnToward(me, currentDir, targetDir) {
  var turns = relativeTurns(currentDir, targetDir);
  if (turns.length > 0) {
    me.turn(turns[0]);
  }
}

function queueTurnToward(me, currentDir, targetDir) {
  var turns = relativeTurns(currentDir, targetDir);
  if (turns.length === 0) return true;
  me.turn(turns[0]);
  return turns.length === 1;
}

function relativeTurns(currentDir, targetDir) {
  var current = dirIndex(currentDir);
  var target = dirIndex(targetDir);
  if (current < 0 || target < 0) return ["right"];

  var rightTurns = (target - current + 4) % 4;
  var leftTurns = (current - target + 4) % 4;
  var result = [];
  var turn = rightTurns <= leftTurns ? "right" : "left";
  var count = Math.min(rightTurns, leftTurns);
  for (var i = 0; i < count; i++) {
    result.push(turn);
  }
  return result;
}

function clearShotDir(a, b, map) {
  if (!b || (a[0] !== b[0] && a[1] !== b[1])) return null;
  var dir = directionTo(a, b);
  var step = DELTAS[dir];
  var pos = add(a, step);
  while (!samePos(pos, b)) {
    if (!isOpen(pos, map)) return null;
    pos = add(pos, step);
  }
  return dir;
}

function clearHorizontal(a, b, map) {
  if (a[1] !== b[1]) return false;
  var step = b[0] > a[0] ? 1 : -1;
  var x = a[0] + step;
  while (x !== b[0]) {
    if (!isOpen([x, a[1]], map)) return false;
    x += step;
  }
  return true;
}

function clearVertical(a, b, map) {
  if (a[0] !== b[0]) return false;
  var step = b[1] > a[1] ? 1 : -1;
  var y = a[1] + step;
  while (y !== b[1]) {
    if (!isOpen([a[0], y], map)) return false;
    y += step;
  }
  return true;
}

function enemyCanShootMe(myPos, enemyTank, map) {
  if (!enemyTank) return false;
  var dir = clearShotDir(enemyTank.position, myPos, map);
  return dir && enemyTank.direction === dir;
}

function shouldTakeShotTurn(myPos, enemyPos, enemyBullet, map) {
  if (!enemyBullet) return true;
  if (bulletThreatens(myPos, enemyBullet, map)) return false;
  return shotDistance(myPos, enemyPos) <= 8;
}

function shouldHoldInsteadOfDangerStep(myPos, next, nextDanger, enemyTank, enemyBullet, map) {
  if (nextDanger < 70) return false;
  if (bulletThreatens(myPos, enemyBullet, map)) return false;
  if (bulletThreatens(next, enemyBullet, map)) return true;
  return !!(enemyTank &&
    manhattan(next, enemyTank.position) <= 2 &&
    clearShotDir(enemyTank.position, next, map));
}

function dangerScore(pos, enemyTank, enemyBullet, enemy, map) {
  if (!isOpen(pos, map)) return 999999;

  var score = 0;
  if (bulletThreatens(pos, enemyBullet, map)) score += 90;
  score += recentAimLaneThreatScore(pos, map);
  score += hiddenCloakLaneThreatScore(pos, enemy, map);
  if (!enemyTank || enemyTank.ghost) {
    score += hiddenEnemyThreatScore(pos, map);
  }

  if (enemyTank) {
    var laneDir = clearShotDir(enemyTank.position, pos, map);
    if (enemyTank.ghost) {
      if (manhattan(pos, enemyTank.position) <= 3) score += 90;
      if (laneDir) score += 55;
      return score;
    }

    if (laneDir) {
      var dist = shotDistance(enemyTank.position, pos);
      if (enemyTank.direction === laneDir) {
        score += 70;
      } else if (dist <= 6) {
        score += 80;
      } else {
        score += 12;
      }

      if (dist <= 2) score += 20;
    }
    if (nearFutureShotThreat(pos, enemyTank, map)) {
      score += 75;
    }

    if (enemyIsOverloaded(enemy) &&
        overloadLaneThreat(pos, enemyTank, map)) {
      score += 95;
    }
    if (enemyIsOverloaded(enemy) &&
        overloadPotentialThreat(pos, enemyTank, map)) {
      score += 90;
    }

    if (enemyIsCloaked(enemy) &&
        cloakAmbushThreat(pos, enemyTank, map)) {
      score += 75;
    }
  }

  return score;
}

function hiddenCloakLaneThreatScore(pos, enemy, map) {
  if (!enemy ||
      !enemy.skill ||
      enemy.skill.type !== "cloak" ||
      !MEMORY.lastEnemy ||
      MEMORY.lastEnemyFrame < 0) return 0;

  var age = MEMORY.frame - MEMORY.lastEnemyFrame;
  if (age < 1 || age > 12) return 0;
  if (!enemyIsCloaked(enemy) && age > 8) return 0;

  var laneDir = clearShotDir(MEMORY.lastEnemy.position, pos, map);
  if (!laneDir) return 0;

  var dist = shotDistance(MEMORY.lastEnemy.position, pos);
  if (dist <= 1 || dist > 8) return 0;
  return dist <= 5 ? 85 : 65;
}

function recentAimLaneThreatScore(pos, map) {
  if (!MEMORY.enemyAimLanes || !MEMORY.enemyAimLanes.length) return 0;

  var best = 0;
  for (var i = 0; i < MEMORY.enemyAimLanes.length; i++) {
    var lane = MEMORY.enemyAimLanes[i];
    var age = MEMORY.frame - lane.frame;
    if (age < 1 || age > 6) continue;
    if (clearShotDir(lane.position, pos, map) !== lane.direction) continue;

    var dist = shotDistance(lane.position, pos);
    var minReach = Math.max(1, (age - 1) * 2 - 1);
    var maxReach = (age + 2) * 2;
    if (dist >= minReach && dist <= maxReach) {
      best = Math.max(best, 70);
    } else if (dist <= maxReach + 3) {
      best = Math.max(best, 35);
    }
  }
  return best;
}

function hiddenEnemyThreatScore(pos, map) {
  if (!MEMORY.lastEnemy || MEMORY.lastEnemyFrame < 0) return 0;

  var age = MEMORY.frame - MEMORY.lastEnemyFrame;
  if (age < 1 || age > 8) return 0;

  var step = DELTAS[MEMORY.lastEnemy.direction];
  if (!step) return 0;

  var best = 0;
  var cur = [MEMORY.lastEnemy.position[0], MEMORY.lastEnemy.position[1]];
  var limit = Math.min(8, age + 2);
  for (var i = 1; i <= limit; i++) {
    cur = add(cur, step);
    if (!isOpen(cur, map)) break;

    var dist = manhattan(cur, pos);
    if (samePos(cur, pos)) best = Math.max(best, 95);
    if (dist <= 2) best = Math.max(best, 70);

    if (clearShotDir(cur, pos, map)) {
      best = Math.max(best, dist <= 6 ? 75 : 45);
    }
  }
  return best;
}

function enemyIsOverloaded(enemy) {
  return !!(enemy &&
    ((enemy.status && enemy.status.overloaded) ||
     (enemy.effects && enemy.effects.self && enemy.effects.self.type === "overload") ||
     (enemy.skill && enemy.skill.activeType === "overload" && enemy.skill.activeRemainingFrames > 0)));
}

function enemyIsCloaked(enemy) {
  return !!(enemy &&
    ((enemy.status && enemy.status.cloaked) ||
     (enemy.effects && enemy.effects.self && enemy.effects.self.type === "cloak") ||
     (enemy.skill && enemy.skill.activeType === "cloak" && enemy.skill.activeRemainingFrames > 0)));
}

function overloadLaneThreat(pos, enemyTank, map) {
  if (!enemyTank || !enemyTank.direction) return false;
  var e = enemyTank.position;
  var dir = enemyTank.direction;

  if (dir === "left" || dir === "right") {
    if (pos[1] !== e[1] && Math.abs(pos[1] - e[1]) !== 1) return false;
    if (dir === "left" && pos[0] >= e[0]) return false;
    if (dir === "right" && pos[0] <= e[0]) return false;
    return clearHorizontal([e[0], pos[1]], pos, map);
  }

  if (pos[0] !== e[0] && Math.abs(pos[0] - e[0]) !== 1) return false;
  if (dir === "up" && pos[1] >= e[1]) return false;
  if (dir === "down" && pos[1] <= e[1]) return false;
  return clearVertical([pos[0], e[1]], pos, map);
}

function nearFutureShotThreat(pos, enemyTank, map) {
  if (!enemyTank || manhattan(pos, enemyTank.position) > 5) return false;

  var candidates = [enemyTank.position];
  for (var i = 0; i < DIRS.length; i++) {
    var p = add(enemyTank.position, DELTAS[DIRS[i]]);
    if (isOpen(p, map)) candidates.push(p);
  }

  for (var j = 0; j < candidates.length; j++) {
    if (manhattan(pos, candidates[j]) <= 4 &&
        clearShotDir(candidates[j], pos, map)) {
      return true;
    }
  }
  return false;
}

function overloadPotentialThreat(pos, enemyTank, map) {
  if (!enemyTank) return false;
  var e = enemyTank.position;
  if (manhattan(pos, e) > 3) return false;

  if ((pos[0] === e[0] || Math.abs(pos[0] - e[0]) === 1) &&
      pos[1] !== e[1] &&
      clearVertical([pos[0], e[1]], pos, map)) {
    return true;
  }

  if ((pos[1] === e[1] || Math.abs(pos[1] - e[1]) === 1) &&
      pos[0] !== e[0] &&
      clearHorizontal([e[0], pos[1]], pos, map)) {
    return true;
  }

  return false;
}

function cloakAmbushThreat(pos, enemyTank, map) {
  if (!enemyTank) return false;
  if (manhattan(pos, enemyTank.position) <= 3) return true;
  return !!clearShotDir(enemyTank.position, pos, map);
}

function bulletThreatens(pos, bullet, map) {
  if (!bullet || !bullet.position || !bullet.direction) return false;
  var bpos = bullet.position;
  var dir = bullet.direction;
  var step = DELTAS[dir];
  if (!step) return false;

  var cur = bpos;
  for (var i = 0; i < 5; i++) {
    cur = add(cur, step);
    if (!isInside(cur, map) || !isOpen(cur, map)) return false;
    if (samePos(cur, pos)) return true;
  }
  return false;
}

function canOccupy(pos, map, enemyTank, enemyBullet) {
  if (!isOpen(pos, map)) return false;
  if (enemyTank && samePos(pos, enemyTank.position)) return false;
  if (enemyBullet && enemyBullet.position && samePos(pos, enemyBullet.position)) return false;
  return true;
}

function openNeighbors(pos, map) {
  var count = 0;
  for (var i = 0; i < DIRS.length; i++) {
    if (isOpen(add(pos, DELTAS[DIRS[i]]), map)) count++;
  }
  return count;
}

function nearestCenterCell(myPos, map, distances) {
  distances = distances || distanceMap(myPos, map);
  var center = [(map.length - 1) / 2, (map[0].length - 1) / 2];
  var best = myPos;
  var bestScore = 999999;

  for (var x = 0; x < map.length; x++) {
    for (var y = 0; map[x] && y < map[x].length; y++) {
      var p = [x, y];
      if (!isOpen(p, map)) continue;
      var dist = Math.abs(x - center[0]) + Math.abs(y - center[1]);
      var reach = distances[key(p)];
      if (reach === undefined) continue;
      var score = dist * 4 + reach;
      if (score < bestScore) {
        bestScore = score;
        best = p;
      }
    }
  }
  return best;
}

function nearestOpenCenterCell(map) {
  var center = [(map.length - 1) / 2, (map[0].length - 1) / 2];
  var best = [Math.floor(center[0]), Math.floor(center[1])];
  var bestScore = 999999;

  for (var x = 0; x < map.length; x++) {
    for (var y = 0; map[x] && y < map[x].length; y++) {
      var p = [x, y];
      if (!isOpen(p, map)) continue;
      var score = Math.abs(x - center[0]) + Math.abs(y - center[1]);
      if (score < bestScore) {
        bestScore = score;
        best = p;
      }
    }
  }
  return best;
}

function distanceMap(start, map) {
  var queue = [{ pos: start, d: 0 }];
  var distances = {};
  distances[key(start)] = 0;

  for (var head = 0; head < queue.length; head++) {
    var item = queue[head];
    for (var i = 0; i < DIRS.length; i++) {
      var next = add(item.pos, DELTAS[DIRS[i]]);
      var k = key(next);
      if (distances[k] !== undefined || !isOpen(next, map)) continue;
      distances[k] = item.d + 1;
      queue.push({ pos: next, d: item.d + 1 });
    }
  }
  return distances;
}

function shotDistance(a, b) {
  return Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);
}

function manhattan(a, b) {
  return Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);
}

function directionTo(a, b) {
  if (b[0] > a[0]) return "right";
  if (b[0] < a[0]) return "left";
  if (b[1] > a[1]) return "down";
  return "up";
}

function add(pos, d) {
  return [pos[0] + d[0], pos[1] + d[1]];
}

function isInside(pos, map) {
  return !!(map[pos[0]] && map[pos[0]][pos[1]]);
}

function isOpen(pos, map) {
  return isInside(pos, map) && map[pos[0]][pos[1]] !== "x";
}

function samePos(a, b) {
  return !!a && !!b && a[0] === b[0] && a[1] === b[1];
}

function key(pos) {
  return pos[0] + "," + pos[1];
}
