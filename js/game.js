const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");

const titleScreen = document.getElementById("title-screen");
const gameScreen = document.getElementById("game-screen");
const resultScreen = document.getElementById("result-screen");

const timerText = document.getElementById("timer");
const finalTime = document.getElementById("final-time");
const bestScoreText = document.getElementById("best-score-text");
const hpValueText = document.getElementById("hp-value");
const hpFill = document.getElementById("hp-fill");
const hpBar = document.getElementById("hp-bar");

const ENEMY_SPAWN_INTERVAL_START = 1800;
const ENEMY_SPAWN_INTERVAL_END = 1200;
const DIFFICULTY_RAMP_SECONDS = 60;
const SURVIVAL_TARGET_SECONDS = 60;
const RECOVERY_ITEM_SPAWN_INTERVAL = 15000;
const RECOVERY_AMOUNT = 25;

let player;
let enemies = [];
let recoveryItem = null;
let lastRecoveryItemTime = 0;
let recoveryNotice = null;
const playerNameInput = document.getElementById("player-name");

let playerName = "";

const DEBUG_MODE = new URLSearchParams(window.location.search).get("debug") === "1";

let gameRunning = false;
let debugInvincible = false;
let debugRunUsed = false;

let startTime = 0;
let elapsedTime = 0;
let lastEnemyTime = 0;

let animationId = null;

const keys = {};

// スマホ操作用の入力値
let joystickX = 0;
let joystickY = 0;

// ==============================
// 60 SERIES ANALYTICS
// ==============================

const ANALYTICS_GAME_ID = "SURVIVAL-60";
const ANALYTICS_PLAYER_KEY = "60series_player_id";

let analyticsSessionId = null;
let analyticsFinishSent = false;

// 匿名プレイヤーIDを取得
function getAnalyticsPlayerId() {

    let playerId = localStorage.getItem(ANALYTICS_PLAYER_KEY);

    if (!playerId) {
        playerId = crypto.randomUUID();
        localStorage.setItem(ANALYTICS_PLAYER_KEY, playerId);
    }

    return playerId;
}

// 分析データをSupabaseへ送信
async function sendAnalyticsEvent(
    eventType,
    durationSeconds = null,
    result = null
) {

    if (!window.supabaseClient || !analyticsSessionId) {
        console.warn("分析データを送信できませんでした。");
        return;
    }

    const { error } = await window.supabaseClient
        .from("game_analytics_events")
        .insert({
            game_id: ANALYTICS_GAME_ID,
            player_id: getAnalyticsPlayerId(),
            session_id: analyticsSessionId,
            event_type: eventType,
            duration_seconds: durationSeconds,
            result: result
        });

    if (error) {
        console.error("分析データ送信エラー:", error);
    }
}

// ゲーム終了データを記録
function finishAnalyticsSession(result) {

    if (analyticsFinishSent || !analyticsSessionId) {
        return;
    }

    analyticsFinishSent = true;

    const duration = Math.max(
        0,
        Math.floor(elapsedTime)
    );

    sendAnalyticsEvent(
        "finish",
        duration,
        result
    );
}

// キャンバスサイズ調整
function resizeCanvas() {

    const rect = canvas.getBoundingClientRect();

    const dpr = window.devicePixelRatio || 1;

    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}


// 画面サイズ変更
window.addEventListener("resize", () => {

    if (!gameRunning) return;

    resizeCanvas();

});


// ゲーム開始
function startGame() {

// プレイヤー名を取得
playerName = playerNameInput.value.trim().slice(0, 12);

    // 名前が未入力の場合
    if (!playerName) {
        playerName = "PLAYER";
        playerNameInput.value = playerName;
    }

    cancelAnimationFrame(animationId);

    titleScreen.classList.add("hidden");
    resultScreen.classList.add("hidden");
    gameScreen.classList.remove("hidden");

    resizeCanvas();

    const width = canvas.clientWidth;
    const height = canvas.clientHeight;

    player = new Player(width / 2, height / 2);
    updateHpDisplay();
    gameScreen.classList.remove("damage-flash");
    debugInvincible = false;
    debugRunUsed = false;
    updateDebugControls();
    document.getElementById("debug-panel").classList.add("hidden");
    document.getElementById("debug-toggle").setAttribute("aria-expanded", "false");

    enemies = [];
    recoveryItem = null;
    recoveryNotice = null;

    joystickX = 0;
    joystickY = 0;

    resetJoystick();

    Object.keys(keys).forEach(key => {
        keys[key] = false;
    });

    startTime = performance.now();

    elapsedTime = 0;

    lastEnemyTime = startTime;
    lastRecoveryItemTime = startTime;

gameRunning = true;

// 分析データ：新しいセッションを開始
analyticsSessionId = crypto.randomUUID();
analyticsFinishSent = false;

sendAnalyticsEvent("start");

update();

}


// 敵の出現
function spawnEnemy() {

    const width = canvas.clientWidth;
    const height = canvas.clientHeight;

    const side = Math.floor(Math.random() * 4);

    let x;
    let y;

    if (side === 0) {

        x = Math.random() * width;
        y = -15;

    } else if (side === 1) {

        x = width + 15;
        y = Math.random() * height;

    } else if (side === 2) {

        x = Math.random() * width;
        y = height + 15;

    } else {

        x = -15;
        y = Math.random() * height;

    }

    // 時間経過で高速型・タンク型の出現率を上げる
    const difficulty = Math.min(elapsedTime / DIFFICULTY_RAMP_SECONDS, 1);
    const roll = Math.random();
    let type = "normal";
    const speedThreshold = 0.15 + (0.25 * difficulty);
    const tankThreshold = 0.05 + (0.20 * difficulty);

    if (roll < tankThreshold) {
        type = "tank";
    } else if (roll < tankThreshold + speedThreshold) {
        type = "speed";
    }

    const baseSpeed = 1.2 + Math.min(elapsedTime / 40, 2);
    enemies.push(new Enemy(x, y, player, baseSpeed, type));

}


// 回復アイテムを画面内のランダムな位置に出現させる
function spawnRecoveryItem() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const margin = 28;
    let x = width / 2;
    let y = height / 2;

    // プレイヤーのすぐ近くに出ないように位置を選ぶ
    for (let attempt = 0; attempt < 20; attempt++) {
        x = margin + Math.random() * Math.max(1, width - margin * 2);
        y = margin + Math.random() * Math.max(1, height - margin * 2);
        if (Math.hypot(player.x - x, player.y - y) >= 100) break;
    }

    recoveryItem = new RecoveryItem(x, y);
}


// 当たり判定
function checkCollision(enemy) {

    const distance = Math.hypot(
        player.x - enemy.x,
        player.y - enemy.y
    );

    return distance < player.radius + enemy.radius;

}


// ゲーム更新
function update() {

    if (!gameRunning) return;

    const now = performance.now();

    elapsedTime = (now - startTime) / 1000;

    // 60秒生存でゲームクリア
    if (elapsedTime >= SURVIVAL_TARGET_SECONDS) {
        elapsedTime = SURVIVAL_TARGET_SECONDS;
        timerText.textContent = elapsedTime.toFixed(2);
        endGame(true);
        return;
    }

    timerText.textContent = elapsedTime.toFixed(2);


    // PCキーボード操作
    let keyboardX = 0;
    let keyboardY = 0;

    if (keys["ArrowUp"] || keys["w"]) keyboardY -= 1;
    if (keys["ArrowDown"] || keys["s"]) keyboardY += 1;

    if (keys["ArrowLeft"] || keys["a"]) keyboardX -= 1;
    if (keys["ArrowRight"] || keys["d"]) keyboardX += 1;


    // PCとスマホの入力を合成
    player.dx = keyboardX + joystickX;
    player.dy = keyboardY + joystickY;


    // 斜め移動の速度調整
    const length = Math.hypot(player.dx, player.dy);

    if (length > 1) {

        player.dx /= length;
        player.dy /= length;

    }


    // プレイヤー移動
    player.update(
        canvas.clientWidth,
        canvas.clientHeight
    );


    // 敵の出現
    const difficulty = Math.min(elapsedTime / DIFFICULTY_RAMP_SECONDS, 1);
    const currentSpawnInterval = ENEMY_SPAWN_INTERVAL_START
        - (ENEMY_SPAWN_INTERVAL_START - ENEMY_SPAWN_INTERVAL_END) * difficulty;

    if (now - lastEnemyTime > currentSpawnInterval) {
        spawnEnemy();
        lastEnemyTime = now;
    }

    // 回復アイテムは15秒ごとに出現（画面上に同時に1個まで）
    if (!recoveryItem && now - lastRecoveryItemTime >= RECOVERY_ITEM_SPAWN_INTERVAL) {
        spawnRecoveryItem();
        lastRecoveryItemTime = now;
    }


    // 画面描画
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;

    ctx.clearRect(0, 0, width, height);


    // 背景グリッド
    ctx.strokeStyle = "#1c2b46";
    ctx.lineWidth = 1;

    for (let x = 0; x < width; x += 40) {

        ctx.beginPath();

        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);

        ctx.stroke();

    }

    for (let y = 0; y < height; y += 40) {

        ctx.beginPath();

        ctx.moveTo(0, y);
        ctx.lineTo(width, y);

        ctx.stroke();

    }


    // 回復アイテムの描画と取得判定
    if (recoveryItem) {
        recoveryItem.draw(ctx, now);

        const itemDistance = Math.hypot(
            player.x - recoveryItem.x,
            player.y - recoveryItem.y
        );

        if (itemDistance < player.radius + recoveryItem.radius) {
            const recoveredHp = Math.min(RECOVERY_AMOUNT, player.maxHp - player.hp);
            player.hp = Math.min(player.maxHp, player.hp + RECOVERY_AMOUNT);
            updateHpDisplay();
            recoveryNotice = {
                text: recoveredHp > 0 ? `+${recoveredHp} HP` : "HP FULL",
                x: recoveryItem.x,
                y: recoveryItem.y,
                startedAt: now
            };
            recoveryItem = null;
        }
    }

    // 回復取得メッセージ
    if (recoveryNotice) {
        const noticeAge = now - recoveryNotice.startedAt;
        if (noticeAge < 900) {
            ctx.save();
            ctx.globalAlpha = 1 - noticeAge / 900;
            ctx.fillStyle = "#55f29b";
            ctx.font = "bold 16px Arial, sans-serif";
            ctx.textAlign = "center";
            ctx.shadowBlur = 8;
            ctx.shadowColor = "#35df83";
            ctx.fillText(recoveryNotice.text, recoveryNotice.x, recoveryNotice.y - 22 - noticeAge * 0.025);
            ctx.restore();
        } else {
            recoveryNotice = null;
        }
    }

    // 敵の移動と描画
    for (const enemy of enemies) {

        enemy.update();

        enemy.draw(ctx);


        // 衝突判定
        if (checkCollision(enemy)) {

            // 接触時にHPを減らす。無敵時間中の連続ダメージは防止。
            if (!debugInvincible && player.takeDamage(enemy.damage, now)) {
                updateHpDisplay();
                gameScreen.classList.remove("damage-flash");
                // クラスの再付与で被弾演出を毎回発生させる
                void gameScreen.offsetWidth;
                gameScreen.classList.add("damage-flash");
                window.setTimeout(() => gameScreen.classList.remove("damage-flash"), 180);
            }

            if (player.hp <= 0) {
                endGame();
                return;
            }

        }

    }


    // プレイヤー描画
    player.draw(ctx, now);


    // 次のフレーム
    animationId = requestAnimationFrame(update);

}


// HPゲージと数値を更新
function updateHpDisplay() {
    if (!player) return;

    const hp = Math.max(0, player.hp);
    const percentage = (hp / player.maxHp) * 100;

    hpValueText.textContent = `${hp} / ${player.maxHp}`;
    hpFill.style.width = `${percentage}%`;
    hpBar.setAttribute("aria-valuenow", String(hp));
    hpBar.setAttribute("aria-valuemax", String(player.maxHp));

    hpFill.classList.toggle("low", percentage <= 30);
    hpFill.classList.toggle("medium", percentage > 30 && percentage <= 60);
}

// ゲーム終了
function endGame(isClear = false) {

    gameRunning = false;

    // 分析データ：ゲーム終了
    finishAnalyticsSession(
        isClear ? "clear" : "gameover"
    );

    cancelAnimationFrame(animationId);

    resetJoystick();

    const score = Math.min(elapsedTime, SURVIVAL_TARGET_SECONDS);

    // デバッグ機能を使ったプレイはランキングに登録しない
    if (!debugRunUsed) {
        Ranking.saveScore(playerName, score)
            .then(() => {
                updateBestScoreDisplay();
                displayRanking();
            });
    }

    // 結果を表示（60秒到達ならGAME CLEAR）
    const resultTitle = document.getElementById("result-title");
    const resultMessage = document.getElementById("result-message");
    resultTitle.textContent = isClear ? "GAME CLEAR!" : "GAME OVER";
    resultTitle.classList.toggle("clear", isClear);
    resultMessage.textContent = debugRunUsed
        ? (isClear ? "DEBUG CLEAR - NOT RANKED" : "DEBUG RUN - NOT RANKED")
        : (isClear ? "60 SECONDS SURVIVED! YOU DID IT!" : "YOUR TIME");
    finalTime.textContent = score.toFixed(2);

    // ベストスコアを表示
    gameScreen.classList.add("hidden");

    resultScreen.classList.remove("hidden");

}


// デバッグ機能：F2キーまたは画面上のボタンで操作パネルを開閉
const debugToggle = document.getElementById("debug-toggle");
const debugPanel = document.getElementById("debug-panel");
const debugInvincibleButton = document.getElementById("debug-invincible");

// 通常公開時はデバッグUIを非表示にし、?debug=1 のときだけ有効化する。
if (!DEBUG_MODE) {
    debugToggle.classList.add("hidden");
    debugPanel.classList.add("hidden");
}

function updateDebugControls() {
    debugInvincibleButton.textContent = `無敵：${debugInvincible ? "ON" : "OFF"}`;
    debugInvincibleButton.classList.toggle("active", debugInvincible);
}

debugToggle.addEventListener("click", () => {
    if (!DEBUG_MODE) return;
    const isOpening = debugPanel.classList.contains("hidden");
    debugPanel.classList.toggle("hidden", !isOpening);
    debugToggle.setAttribute("aria-expanded", String(isOpening));
});

debugInvincibleButton.addEventListener("click", () => {
    if (!DEBUG_MODE || !gameRunning) return;
    debugInvincible = !debugInvincible;
    debugRunUsed = true;
    updateDebugControls();
});

document.getElementById("debug-heal").addEventListener("click", () => {
    if (!DEBUG_MODE || !gameRunning || !player) return;
    player.hp = player.maxHp;
    player.invulnerableUntil = 0;
    debugRunUsed = true;
    updateHpDisplay();
});

document.getElementById("debug-clear").addEventListener("click", () => {
    if (!DEBUG_MODE || !gameRunning) return;
    debugRunUsed = true;
    elapsedTime = SURVIVAL_TARGET_SECONDS;
    timerText.textContent = elapsedTime.toFixed(2);
    endGame(true);
});

// キーボード操作
window.addEventListener("keydown", (e) => {
    if (e.key === "F2") {
        if (!DEBUG_MODE) return;
        e.preventDefault();
        debugToggle.click();
        return;
    }

    const key = e.key.toLowerCase();

    if ([
        "arrowup",
        "arrowdown",
        "arrowleft",
        "arrowright",
        " "
    ].includes(key)) {

        e.preventDefault();

    }

    keys[key] = true;

});


window.addEventListener("keyup", (e) => {

    keys[e.key.toLowerCase()] = false;

});


// ウィンドウからフォーカスが外れたとき
window.addEventListener("blur", () => {

    Object.keys(keys).forEach(key => {
        keys[key] = false;
    });

    resetJoystick();

});


// スマホのジョイスティック
const joystickArea = document.getElementById("joystick-area");

const joystick = document.getElementById("joystick");

let joystickPointer = null;


// ジョイスティック初期化
function resetJoystick() {

    joystickX = 0;
    joystickY = 0;

    joystick.style.transform = "translate(0px, 0px)";

    joystickPointer = null;

}


// タッチ開始
joystickArea.addEventListener("pointerdown", (e) => {

    if (!gameRunning) return;

    joystickPointer = e.pointerId;

    joystickArea.setPointerCapture(e.pointerId);

    moveJoystick(e);

});


// タッチ移動
joystickArea.addEventListener("pointermove", (e) => {

    if (joystickPointer !== e.pointerId) return;

    moveJoystick(e);

});


// ジョイスティック移動処理
function moveJoystick(e) {

    const rect = joystickArea.getBoundingClientRect();

    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;

    let dx = e.clientX - centerX;
    let dy = e.clientY - centerY;

    const maxDistance = 32;

    const distance = Math.hypot(dx, dy);

    if (distance > maxDistance) {

        dx = dx / distance * maxDistance;
        dy = dy / distance * maxDistance;

    }


    // スティックの見た目を移動
    joystick.style.transform = `translate(${dx}px, ${dy}px)`;


    // 入力方向を保存
    joystickX = dx / maxDistance;
    joystickY = dy / maxDistance;

}


// タッチ終了
joystickArea.addEventListener("pointerup", resetJoystick);

joystickArea.addEventListener("pointercancel", resetJoystick);

joystickArea.addEventListener("lostpointercapture", resetJoystick);


// ボタン操作
document.getElementById("start-button").addEventListener("click", startGame);

document.getElementById("retry-button").addEventListener("click", startGame);


// タイトルへ戻る
document.getElementById("title-button").addEventListener("click", () => {

    cancelAnimationFrame(animationId);

    gameRunning = false;

    resetJoystick();

    gameScreen.classList.add("hidden");

    resultScreen.classList.add("hidden");

    titleScreen.classList.remove("hidden");

    updateBestScoreDisplay();

});


// ベストスコア表示を更新
function updateBestScoreDisplay() {
    if (!bestScoreText) return;
    bestScoreText.textContent = Ranking.getBestScore().toFixed(2);
}

updateBestScoreDisplay();

// =====================================
// オンラインランキング表示
// =====================================

async function displayRanking() {
    const rankingList = document.getElementById("ranking-list");

    rankingList.textContent = "LOADING RANKING...";

    const rankings = await Ranking.getRanking();

    // ランキングが存在しない場合
    if (!rankings || rankings.length === 0) {
        rankingList.textContent = "NO RECORDS YET";
        return;
    }

    // 表示内容を初期化
    rankingList.replaceChildren();

    // TOP5を表示
    rankings.slice(0, 5).forEach((item, index) => {
        const row = document.createElement("div");
        row.className = "ranking-item";

        const rank = document.createElement("span");
        rank.className = "ranking-rank";
        rank.textContent = `#${index + 1}`;

        const name = document.createElement("span");
        name.className = "ranking-name";
        name.textContent = item.player_name;

        const score = document.createElement("span");
        score.className = "ranking-score";
        score.textContent = `${Number(item.score).toFixed(2)} sec`;

        row.append(rank, name, score);
        rankingList.appendChild(row);
    });
}

// 30秒ごとにランキングを自動更新
setInterval(displayRanking, 30000);

// タイトル画面を開いたときにランキングを取得
displayRanking();