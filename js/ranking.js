// =====================================
// SURVIVAL 60 ランキング
// =====================================

const Ranking = {

    // 自分のベストスコアを取得（端末保存）
    getBestScore() {

        return Number(localStorage.getItem("bestScore")) || 0;

    },


    // スコアを保存
    async saveScore(playerName, score) {

        // 端末内のベストスコアを更新
        const bestScore = this.getBestScore();

        if (score > bestScore) {

            localStorage.setItem("bestScore", score);

        }

        // Supabaseへ送信
        try {

            const { data, error } = await window.supabaseClient
                .from("scores")
                .insert([
                    {
                        player_name: playerName,
                        score: Number(score.toFixed(2)),
                        game_id: "SURVIVAL-60"
                    }
                ])
                .select();

            if (error) throw error;

            console.log("オンラインスコア保存成功！", data);

            return true;

        } catch (error) {

            console.error("オンラインスコア保存エラー:", error);

            return false;

        }

    },


    // オンラインランキング取得
    async getRanking() {

        try {

            const { data, error } = await window.supabaseClient
                .from("scores")
                .select("player_name, score, created_at")
                .eq("game_id", "SURVIVAL-60")
                .order("score", { ascending: false })
                .limit(10);

            if (error) throw error;

            return data;

        } catch (error) {

            console.error("ランキング取得エラー:", error);

            return [];

        }

    }

};