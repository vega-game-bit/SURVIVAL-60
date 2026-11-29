class Player {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.radius = 13;
        this.speed = 4;
        this.dx = 0;
        this.dy = 0;

        // HPシステム（VER.1.1.0）
        this.maxHp = 100;
        this.hp = this.maxHp;
        this.invulnerableUntil = 0;
        this.invulnerabilityDuration = 1000;
    }

    update(width, height) {
        this.x += this.dx * this.speed;
        this.y += this.dy * this.speed;

        this.x = Math.max(this.radius, Math.min(width - this.radius, this.x));
        this.y = Math.max(this.radius, Math.min(height - this.radius, this.y));
    }

    takeDamage(amount, now = performance.now()) {
        if (now < this.invulnerableUntil || this.hp <= 0) return false;

        this.hp = Math.max(0, this.hp - amount);
        this.invulnerableUntil = now + this.invulnerabilityDuration;
        return true;
    }

    isInvulnerable(now = performance.now()) {
        return now < this.invulnerableUntil;
    }

    draw(ctx, now = performance.now()) {
        // 被弾後の無敵時間中は点滅
        if (this.isInvulnerable(now) && Math.floor(now / 100) % 2 === 0) return;

        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fillStyle = "#00e5ff";
        ctx.shadowBlur = 15;
        ctx.shadowColor = "#00e5ff";
        ctx.fill();
        ctx.shadowBlur = 0;
    }
}
