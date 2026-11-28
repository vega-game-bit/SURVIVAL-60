class Enemy {
    constructor(x, y, target, speed = 1.5) {
        this.x = x;
        this.y = y;
        this.radius = 10;
        this.speed = speed;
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
        ctx.fillStyle = "#ff4757";
        ctx.shadowBlur = 12;
        ctx.shadowColor = "#ff4757";
        ctx.fill();
        ctx.shadowBlur = 0;
    }
}