
"use strict";

// ========================================
// SUPERNOVA DATA CENTER TYCOON
// 저장 및 복구 시스템
// ========================================

const STORAGE = {

    bestKey: "supernova_tycoon_best_v1",

    // 저장 데이터 유효성 검사
    validate(record) {
        if (!record || typeof record !== "object") {
            return false;
        }

        if (record.version !== CONFIG.version) {
            return false;
        }

        if (
            !Number.isFinite(record.savedAt) ||
            record.savedAt <= 0 ||
            record.savedAt > Date.now()
        ) {
            return false;
        }

        const data = record.state;

        if (!data || typeof data !== "object") {
            return false;
        }

        const numericFields = [
            "totalData",
            "money",
            "level",
            "xp",
            "playTime",
            "totalClicks",
            "totalEarned",
            "productionBuffer",
            "prestige"
        ];

        for (const field of numericFields) {
            if (
                !Number.isFinite(data[field]) ||
                data[field] < 0 ||
                data[field] > Number.MAX_SAFE_INTEGER
            ) {
                return false;
            }
        }

        if (
            !Number.isInteger(data.level) ||
            data.level < 1 ||
            data.level > CONFIG.experience.maxLevel ||
            data.totalData > CONFIG.goal ||
            data.productionBuffer >= 1
        ) {
            return false;
        }

        const groups = [
            ["servers", CONFIG.servers],
            ["research", CONFIG.research],
            ["power", CONFIG.power],
            ["cooling", CONFIG.cooling],
            ["securityItems", CONFIG.security]
        ];

        for (const [name, items] of groups) {
            if (
                !data[name] ||
                typeof data[name] !== "object"
            ) {
                return false;
            }

            for (const item of items) {
                const count = data[name][item.id];

                if (
                    !Number.isSafeInteger(count) ||
                    count < 0 ||
                    count > 10000
                ) {
                    return false;
                }

                if (
                    item.maxLevel !== undefined &&
                    count > item.maxLevel
                ) {
                    return false;
                }
            }
        }

        if (
            !Array.isArray(data.completedMissions) ||
            !Array.isArray(data.achievements)
        ) {
            return false;
        }

        if (
            data.completedMissions.some(index =>
                !Number.isInteger(index) ||
                index < 0 ||
                index >= CONFIG.missions.length
            )
        ) {
            return false;
        }

        if (
            new Set(data.completedMissions).size !==
            data.completedMissions.length
        ) {
            return false;
        }

        if (
            data.achievements.length > 100 ||
            data.achievements.some(id =>
                typeof id !== "string"
            )
        ) {
            return false;
        }

        if (
            typeof data.paused !== "boolean" ||
            typeof data.completed !== "boolean" ||
            data.testMode !== false
        ) {
            return false;
        }

        if (
            data.completed !==
            (data.totalData >= CONFIG.goal)
        ) {
            return false;
        }

        if (
            !data.settings ||
            typeof data.settings.muted !== "boolean" ||
            typeof data.settings.reducedMotion !== "boolean"
        ) {
            return false;
        }

        return true;
    },

    // 저장 데이터 읽기
    read(key) {
        try {
            const raw = localStorage.getItem(key);

            if (!raw) return null;

            const record = JSON.parse(raw);

            return this.validate(record)
                ? record
                : null;

        } catch {
            return null;
        }
    },

    // 게임 저장
    save(gameState) {
        if (gameState.testMode) return false;

        try {
            const record = {
                version: CONFIG.version,
                savedAt: Date.now(),
                state: JSON.parse(
                    JSON.stringify(gameState)
                )
            };

            if (!this.validate(record)) {
                return false;
            }

            const previous =
                this.read(CONFIG.storage.key);

            // 정상 저장본만 백업
            if (previous) {
                localStorage.setItem(
                    CONFIG.storage.backupKey,
                    JSON.stringify(previous)
                );
            }

            localStorage.setItem(
                CONFIG.storage.key,
                JSON.stringify(record)
            );

            this.updateBest(gameState);

            return true;

        } catch {
            return false;
        }
    },

    // 게임 불러오기
    load() {
        const primary =
            this.read(CONFIG.storage.key);

        if (primary) {
            return {
                record: primary,
                recovered: false
            };
        }

        const backup =
            this.read(CONFIG.storage.backupKey);

        if (backup) {
            return {
                record: backup,
                recovered: true
            };
        }

        return null;
    },

    // 최고 기록 읽기
    getBest() {
        const defaults = {
            highestData: 0,
            highestLevel: 1,
            fastestClear: null
        };

        try {
            const raw =
                localStorage.getItem(this.bestKey);

            if (!raw) return defaults;

            const data = JSON.parse(raw);

            if (
                !data ||
                !Number.isFinite(data.highestData) ||
                data.highestData < 0 ||
                data.highestData > CONFIG.goal ||
                !Number.isInteger(data.highestLevel) ||
                data.highestLevel < 1 ||
                data.highestLevel > 100
            ) {
                return defaults;
            }

            if (
                data.fastestClear !== null &&
                (
                    !Number.isFinite(data.fastestClear) ||
                    data.fastestClear < 0
                )
            ) {
                return defaults;
            }

            return data;

        } catch {
            return defaults;
        }
    },

    // 최고 기록 갱신
    updateBest(gameState) {
        if (gameState.testMode) return;

        try {
            const best = this.getBest();

            best.highestData = Math.max(
                best.highestData,
                gameState.totalData
            );

            best.highestLevel = Math.max(
                best.highestLevel,
                gameState.level
            );

            if (
                gameState.completed &&
                gameState.totalData >= CONFIG.goal
            ) {
                if (
                    best.fastestClear === null ||
                    gameState.playTime < best.fastestClear
                ) {
                    best.fastestClear =
                        gameState.playTime;
                }
            }

            localStorage.setItem(
                this.bestKey,
                JSON.stringify(best)
            );

        } catch {
            // 저장 불가 상태에서도 게임은 계속 실행
        }
    },

    // 현재 게임 데이터만 삭제
    clearGame() {
        try {
            localStorage.removeItem(
                CONFIG.storage.key
            );

            localStorage.removeItem(
                CONFIG.storage.backupKey
            );

            return true;

        } catch {
            return false;
        }
    }
};
