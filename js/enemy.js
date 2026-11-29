// 敵キャラクターの種類ごとの基本性能
const ENEMY_TYPES = {
    normal: {
        name: "NORMAL",
        radius: 10,
        speedMultiplier: 1.0,
        damage: 25,
        color: "#ff4757",
        glow: "#ff4757"
    },
    speed: {
        name: "SPEED",
        radius: 7,
        speedMultiplier: 1.65,
        damage: 20,
        color: "#ffc857",
        glow: "#ffc857"
    },
    tank: {
        name: "TANK",
        radius: 15,
        speedMultiplier: 0.65,
        damage: 35,
        color: "#b56bff",
        glow: "#b56bff"
    }
};

class Enemy {
    constructor(x, y, target, baseSpeed = 1.5, type = "normal") {
        const settings = ENEMY_TYPES[type] || ENEMY_TYPES.normal;

        this.x = x;
        this.y = y;
        this.type = type;
        this.name = settings.name;
        this.radius = settings.radius;
        this.speed = baseSpeed * settings.speedMultiplier;
        this.damage = settings.damage;
        this.color = settings.color;
        this.glow = settings.glow;
        this.target = target;
    }

    update() {
        const dx = this.target.x - this.x;
        const dy = this.target.y - this.y;
        const distance = Math.hypot(dx, dy) || 1;

        this.x += (dx / distance) * this.speed;
        this.y += (dy / distance) * this.speed;
    }

    draw(ctx) {
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fillStyle = this.color;
        ctx.shadowBlur = 12;
        ctx.shadowColor = this.glow;
        ctx.fill();
        ctx.shadowBlur = 0;
    }
}
