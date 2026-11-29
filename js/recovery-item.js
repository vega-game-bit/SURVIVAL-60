class RecoveryItem {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.radius = 11;
    }

    draw(ctx, now = performance.now()) {
        const pulse = 1 + Math.sin(now / 180) * 0.08;
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.scale(pulse, pulse);

        // 緑色の発光する回復マーク
        ctx.shadowBlur = 16;
        ctx.shadowColor = "#35df83";
        ctx.fillStyle = "#35df83";
        ctx.beginPath();
        ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.shadowBlur = 0;
        ctx.fillStyle = "#103323";
        ctx.fillRect(-3, -7, 6, 14);
        ctx.fillRect(-7, -3, 14, 6);
        ctx.restore();
    }
}
