class Player {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.radius = 13;
        this.speed = 4;
        this.dx = 0;
        this.dy = 0;
    }

    update(width, height) {
        this.x += this.dx * this.speed;
        this.y += this.dy * this.speed;

        // âÊñ äOÇ…èoÇ»Ç¢ÇÊÇ§Ç…Ç∑ÇÈ
        this.x = Math.max(this.radius,
            Math.min(width - this.radius, this.x));

        this.y = Math.max(this.radius,
            Math.min(height - this.radius, this.y));
    }

    draw(ctx) {
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fillStyle = "#00e5ff";
        ctx.shadowBlur = 15;
        ctx.shadowColor = "#00e5ff";
        ctx.fill();
        ctx.shadowBlur = 0;
    }
}