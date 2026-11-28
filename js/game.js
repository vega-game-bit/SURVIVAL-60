const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");

const titleScreen = document.getElementById("title-screen");
const gameScreen = document.getElementById("game-screen");
const resultScreen = document.getElementById("result-screen");

const timerText = document.getElementById("timer");
const finalTime = document.getElementById("final-time");

let player;
let enemies = [];
const playerNameInput = document.getElementById("player-name");

let playerName = "";

let gameRunning = false;

let startTime = 0;
let elapsedTime = 0;
let lastEnemyTime = 0;

let animationId = null;

const keys = {};

// スマホ操作用の入力値
let joystickX = 0;
let joystickY = 0;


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

    enemies = [];

    joystickX = 0;
    joystickY = 0;

    resetJoystick();

    Object.keys(keys).forEach(key => {
        keys[key] = false;
    });

    startTime = performance.now();

    elapsedTime = 0;

    lastEnemyTime = startTime;

    gameRunning = true;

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

    const speed = 1.2 + Math.min(elapsedTime / 40, 2);

    enemies.push(new Enemy(x, y, player, speed));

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
    if (now - lastEnemyTime > 1800) {

        spawnEnemy();

        lastEnemyTime = now;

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


    // 敵の移動と描画
    for (const enemy of enemies) {

        enemy.update();

        enemy.draw(ctx);


        // 衝突判定
        if (checkCollision(enemy)) {

            endGame();

            return;

        }

    }


    // プレイヤー描画
    player.draw(ctx);


    // 次のフレーム
    animationId = requestAnimationFrame(update);

}


// ゲーム終了
function endGame() {

    gameRunning = false;

    cancelAnimationFrame(animationId);

    resetJoystick();

    const score = elapsedTime;

    // Supabaseへスコアを送信
    Ranking.saveScore(playerName, score)
           .then(() => {
                 displayRanking();
           });

    // 結果を表示
    finalTime.textContent = score.toFixed(2);

    // ベストスコアを表示
    gameScreen.classList.add("hidden");

    resultScreen.classList.remove("hidden");

}


// キーボード操作
window.addEventListener("keydown", (e) => {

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

    bestScoreText.textContent = Ranking.getBestScore().toFixed(2);

});


// ベストスコア表示
bestScoreText.textContent = Ranking.getBestScore().toFixed(2);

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