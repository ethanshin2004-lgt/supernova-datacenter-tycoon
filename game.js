
"use strict";

// ========================================
// SUPERNOVA DATA CENTER TYCOON
// 핵심 게임 엔진
// ========================================

// 1. 게임 상태

const state = {
    totalData: 0,
    money: CONFIG.startingMoney,
    level: CONFIG.startingLevel,
    xp: 0,
    clickPower: CONFIG.startingClickPower,
    autoPower: 0,

    powerUsed: 0,
    powerCapacity: CONFIG.startingPowerCapacity,
    temperature: CONFIG.startingTemperature,
    security: 0,

    playTime: 0,
    totalClicks: 0,
    totalEarned: 0,
    productionBuffer: 0,

    servers: {},
    research: {},
    power: {},
    cooling: {},
    securityItems: {},

    completedMissions: [],
    achievements: [],

    prestige: 0,
    paused: false,
    completed: false,
    testMode: false,

    settings: {
        muted: false,
        reducedMotion: false
    }
};

// 2. 장비 초기화

CONFIG.servers.forEach(server => {
    state.servers[server.id] = 0;
});

CONFIG.research.forEach(item => {
    state.research[item.id] = 0;
});

CONFIG.power.forEach(item => {
    state.power[item.id] = 0;
});

CONFIG.cooling.forEach(item => {
    state.cooling[item.id] = 0;
});

CONFIG.security.forEach(item => {
    state.securityItems[item.id] = 0;
});

// 3. 공통 함수

function $(id) {
    return document.getElementById(id);
}

function formatNumber(value) {
    return Math.floor(value).toLocaleString("ko-KR");
}

function formatTime(seconds) {
    const total = Math.floor(seconds);

    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;

    return [h, m, s]
        .map(value => String(value).padStart(2, "0"))
        .join(":");
}

function addLog(message, type = "INFO") {
    const log = $("eventLog");
    const line = document.createElement("p");

    const time = new Date().toLocaleTimeString("ko-KR");

    line.textContent = `[${time}] [${type}] ${message}`;

    log.prepend(line);

    // 로그가 너무 많이 쌓이지 않도록 제한
    while (log.children.length > 50) {
        log.lastElementChild.remove();
    }
}

// 4. 경험치 및 레벨업

function requiredXP() {
    return Math.floor(
        CONFIG.experience.baseRequired *
        Math.pow(
            CONFIG.experience.growthRate,
            state.level - 1
        )
    );
}

function checkLevelUp() {
    const maxLevel = CONFIG.experience.maxLevel;

    while (
        state.level < maxLevel &&
        state.xp >= requiredXP()
    ) {
        state.xp -= requiredXP();
        state.level++;

        addLog(
            `레벨업! Lv. ${state.level} 달성`,
            "LEVEL UP"
        );

        const unlocked = CONFIG.servers.filter(
            server => server.level === state.level
        );

        unlocked.forEach(server => {
            addLog(
                `${server.name} 해금 완료`,
                "UNLOCK"
            );
        });
    }

    if (state.level >= maxLevel) {
        state.xp = 0;
    }

    recalculateStats();
}

// 5. 생산량 및 인프라 계산

function recalculateStats() {
    const cpu = CONFIG.research.find(
        item => item.id === "cpu"
    );

    const prestigeBonus =
        1 + state.prestige *
        CONFIG.prestige.bonusPerPrestige;

    state.clickPower = Math.floor(
        (
            CONFIG.startingClickPower +
            (state.level - 1) *
            CONFIG.experience.clickBonusPerLevel +
            state.research.cpu * cpu.bonus
        ) * prestigeBonus
    );

    let production = 0;
    let powerUsed = 0;
    let heat = 0;
    let cooling = 0;
    let powerCapacity = CONFIG.startingPowerCapacity;
    let protection = 0;

    CONFIG.servers.forEach(server => {
        const count = state.servers[server.id];

        production += count * server.production;
        powerUsed += count * server.power;
        heat += count * server.heat;
    });

    CONFIG.power.forEach(item => {
        powerCapacity +=
            state.power[item.id] * item.capacity;
    });

    CONFIG.cooling.forEach(item => {
        cooling +=
            state.cooling[item.id] * item.cooling;
    });

    CONFIG.security.forEach(item => {
        protection +=
            state.securityItems[item.id] *
            item.protection;
    });

    let researchBonus = 1;

    CONFIG.research.forEach(item => {
        if (item.id !== "cpu") {
            researchBonus +=
                state.research[item.id] * item.bonus;
        }
    });

    state.powerUsed = powerUsed;
    state.powerCapacity = powerCapacity;

    state.temperature = Math.min(
        CONFIG.temperature.max,
        Math.max(
            CONFIG.temperature.normal,
            CONFIG.temperature.normal + heat - cooling
        )
    );

    state.security = protection;

    let efficiency = 1;

    if (powerUsed > powerCapacity) {
        efficiency *= powerCapacity / powerUsed;
    }

    if (
        state.temperature >=
        CONFIG.temperature.critical
    ) {
        efficiency *=
            CONFIG.temperature.criticalEfficiency;
    } else if (
        state.temperature >=
        CONFIG.temperature.warning
    ) {
        efficiency *=
            CONFIG.temperature.warningEfficiency;
    }

    state.autoPower = Math.floor(
        production *
        researchBonus *
        efficiency *
        prestigeBonus
    );
}

// 6. 데이터 처리

function processData(amount) {
    if (state.paused || state.completed) {
        return;
    }

    amount = Math.floor(amount);

    if (!Number.isFinite(amount) || amount <= 0) {
        return;
    }

    const goal = state.testMode
        ? CONFIG.testMode.goal
        : CONFIG.goal;

    amount = Math.min(
        amount,
        goal - state.totalData
    );

    state.totalData += amount;

    const earned =
        amount * CONFIG.economy.goldPerData;

    state.money += earned;
    state.totalEarned += earned;

    state.xp +=
        amount * CONFIG.experience.xpPerData;

    checkLevelUp();
    checkGoal();
}

// 7. 수동 처리

function manualProcess() {
    if (state.paused || state.completed) {
        return;
    }

    state.totalClicks++;

    processData(state.clickPower);

    updateUI();
}

// 8. 장비 가격 계산

function getServerPrice(server) {
    return Math.floor(
        server.price *
        Math.pow(
            CONFIG.economy.serverPriceMultiplier,
            state.servers[server.id]
        )
    );
}

function getResearchPrice(item) {
    return Math.floor(
        item.price *
        Math.pow(
            CONFIG.economy.upgradePriceMultiplier,
            state.research[item.id]
        )
    );
}

// 9. 서버 구매

function buyServer(id) {
    if (state.paused || state.completed) {
        return;
    }

    const server = CONFIG.servers.find(
        item => item.id === id
    );

    if (!server) {
        return;
    }

    if (state.level < server.level) {
        addLog(
            `Lv. ${server.level}부터 구매 가능합니다.`,
            "WARNING"
        );
        return;
    }

    const price = getServerPrice(server);

    if (state.money < price) {
        addLog("자금이 부족합니다.", "WARNING");
        return;
    }

    state.money -= price;
    state.servers[id]++;

    recalculateStats();

    addLog(
        `${server.name} 구매 완료! ` +
        `보유 ${state.servers[id]}대`,
        "PURCHASE"
    );

    updateUI();
}

// 10. 연구 업그레이드

function buyResearch(id) {
    if (state.paused || state.completed) {
        return;
    }

    const item = CONFIG.research.find(
        research => research.id === id
    );

    if (!item) {
        return;
    }

    if (state.research[id] >= item.maxLevel) {
        addLog(
            "최대 강화 단계에 도달했습니다.",
            "WARNING"
        );
        return;
    }

    const price = getResearchPrice(item);

    if (state.money < price) {
        addLog("자금이 부족합니다.", "WARNING");
        return;
    }

    state.money -= price;
    state.research[id]++;

    recalculateStats();

    addLog(
        `${item.name} 강화 성공! ` +
        `Lv. ${state.research[id]}`,
        "UPGRADE"
    );

    updateUI();
}

// 11. 목표 달성 확인

function checkGoal() {
    const goal = state.testMode
        ? CONFIG.testMode.goal
        : CONFIG.goal;

    if (
        state.totalData >= goal &&
        !state.completed
    ) {
        state.completed = true;

        addLog(
            "최종 데이터 처리 목표 달성!",
            "SUCCESS"
        );

        $("resultTitle").textContent =
            "MISSION COMPLETE";

        $("resultMessage").textContent =
            `${formatNumber(state.totalData)}건 처리 완료! ` +
            `소요 시간: ${formatTime(state.playTime)}`;

        if (!$("resultDialog").open) {
            $("resultDialog").showModal();
        }
    }
}

// 12. 일시정지

function togglePause() {
    if (state.completed) {
        return;
    }

    state.paused = !state.paused;

    addLog(
        state.paused
            ? "게임 일시정지"
            : "게임 재개",
        "SYSTEM"
    );

    updateUI();
}

// 13. 현재 시설 이름

function getFacilityName() {
    let name = "개인용 컴퓨터";

    CONFIG.servers.forEach(server => {
        if (state.servers[server.id] > 0) {
            name = server.name;
        }
    });

    return name;
}

// 14. 화면 갱신

function updateUI() {
    const goal = state.testMode
        ? CONFIG.testMode.goal
        : CONFIG.goal;

    const percent = Math.min(
        100,
        state.totalData / goal * 100
    );

    $("totalData").textContent =
        formatNumber(state.totalData);

    $("goalPercent").textContent =
        percent.toFixed(4) + "%";

    $("goalProgress").style.width =
        percent + "%";

    $("money").textContent =
        formatNumber(state.money) + " G";

    $("level").textContent =
        "Lv. " + state.level;

    $("clickPower").textContent =
        formatNumber(state.clickPower) + " / click";

    $("autoPower").textContent =
        formatNumber(state.autoPower) + " / sec";

    $("power").textContent =
        `${formatNumber(state.powerUsed)} / ` +
        `${formatNumber(state.powerCapacity)} W`;

    $("temperature").textContent =
        state.temperature + "°C";

    $("security").textContent =
        "Lv. " + state.security;

    $("playTime").textContent =
        formatTime(state.playTime);

    $("facilityName").textContent =
        getFacilityName();

    $("processBtn").textContent =
        "데이터 처리 +" +
        formatNumber(state.clickPower);

    const maxLevel =
        state.level >= CONFIG.experience.maxLevel;

    $("xpText").textContent = maxLevel
        ? "MAX LEVEL"
        : `${formatNumber(state.xp)} / ` +
          `${formatNumber(requiredXP())} XP`;

    $("xpProgress").style.width = maxLevel
        ? "100%"
        : Math.min(
            100,
            state.xp / requiredXP() * 100
        ) + "%";

    $("pauseBtn").textContent =
        state.paused ? "게임 재개" : "일시정지";

    $("processBtn").disabled =
        state.paused || state.completed;

    if (state.completed) {
        $("gameStatus").textContent =
            "최종 목표 달성";
    } else if (state.paused) {
        $("gameStatus").textContent =
            "일시정지 상태";
    } else if (
        state.powerUsed > state.powerCapacity
    ) {
        $("gameStatus").textContent =
            "전력 부족 - 처리 효율 감소";
    } else if (
        state.temperature >=
        CONFIG.temperature.warning
    ) {
        $("gameStatus").textContent =
            "온도 경고 - 냉각 장비 필요";
    } else {
        $("gameStatus").textContent =
            "시스템 정상";
    }

    // 초기 상점 버튼 가격 갱신

    const cpuButton = $("cpuUpgradeBtn");
    const serverButton = $("serverBuyBtn");

    const cpu = CONFIG.research.find(
        item => item.id === "cpu"
    );

    const linux = CONFIG.servers.find(
        item => item.id === "linux"
    );

    if (cpuButton) {
        const price = getResearchPrice(cpu);
        const maxed =
            state.research.cpu >= cpu.maxLevel;

        cpuButton.textContent = maxed
            ? "MAX"
            : formatNumber(price) + " G";

        cpuButton.disabled =
            maxed ||
            state.money < price ||
            state.paused ||
            state.completed;
    }

    if (serverButton) {
        const price = getServerPrice(linux);

        serverButton.textContent =
            formatNumber(price) + " G";

        serverButton.disabled =
            state.money < price ||
            state.paused ||
            state.completed;
    }
}

// 15. 게임 반복 실행

let lastTick = performance.now();

function gameLoop() {
    const now = performance.now();

    const delta = Math.min(
        (now - lastTick) / 1000,
        0.25
    );

    lastTick = now;

    if (
        !state.paused &&
        !state.completed &&
        !document.hidden
    ) {
        state.playTime += delta;

        state.productionBuffer +=
            state.autoPower * delta;

        const amount = Math.floor(
            state.productionBuffer
        );

        if (amount > 0) {
            state.productionBuffer -= amount;
            processData(amount);
        }
    }

    updateUI();
}

// 16. 버튼 및 키보드 이벤트

$("processBtn").addEventListener(
    "click",
    manualProcess
);

$("cpuUpgradeBtn").addEventListener(
    "click",
    () => buyResearch("cpu")
);

$("serverBuyBtn").addEventListener(
    "click",
    () => buyServer("linux")
);

$("pauseBtn").addEventListener(
    "click",
    togglePause
);

document.addEventListener("keydown", event => {
    if (
        event.code !== "Space" ||
        event.repeat ||
        event.isComposing ||
        event.ctrlKey ||
        event.altKey ||
        event.metaKey
    ) {
        return;
    }

    const target = event.target;

    if (
        target instanceof Element &&
        target.closest(
            "input, textarea, select, button, a, " +
            "[contenteditable]"
        )
    ) {
        return;
    }

    if (document.querySelector("dialog[open]")) {
        return;
    }

    event.preventDefault();

    manualProcess();
});

// 17. 기본 설정 창

$("settingsBtn").addEventListener("click", () => {
    $("settingsDialog").showModal();
});

$("closeSettingsBtn").addEventListener("click", () => {
    $("settingsDialog").close();
});

$("motionOption").addEventListener("change", event => {
    state.settings.reducedMotion =
        event.target.checked;

    document.body.classList.toggle(
        "reduced-motion",
        state.settings.reducedMotion
    );
});

$("muteOption").addEventListener("change", event => {
    state.settings.muted = event.target.checked;
});

$("closeResultBtn").addEventListener("click", () => {
    $("resultDialog").close();
});

// 아직 구현되지 않은 기능 표시

[
    "saveBtn",
    "testModeBtn",
    "resetBtn",
    "restartBtn",
    "prestigeBtn"
].forEach(id => {
    $(id).disabled = true;
});

// 18. 게임 시작

recalculateStats();
updateUI();

setInterval(
    gameLoop,
    CONFIG.timing.tickMs
);

addLog("핵심 게임 엔진 실행 완료", "SYSTEM");

console.log(
    "SUPERNOVA DATA CENTER TYCOON ENGINE ONLINE"
);

// ========================================
// STEP 6. 전체 장비 상점 및 서버실 확장
// ========================================

let currentTab = "servers";

// 19. 서버 상점 생성

function renderServerShop() {
    $("shopContent").innerHTML = CONFIG.servers
        .map(server => `
            <article class="shop-item">
                <div class="shop-info">
                    <h3>${server.name}</h3>
                    <p>${server.description}</p>
                    <p class="item-detail">
                        생산량 +${formatNumber(server.production)}/초
                        · 전력 ${server.power}W
                    </p>
                    <p class="item-detail">
                        해금 Lv. ${server.level}
                        · 보유 <span id="count-${server.id}">0</span>대
                    </p>
                </div>

                <button
                    data-buy-server="${server.id}"
                    id="buy-${server.id}">
                    구매
                </button>
            </article>
        `).join("");
}

// 20. 연구소 상점 생성

function renderResearchShop() {
    $("shopContent").innerHTML = CONFIG.research
        .map(item => `
            <article class="shop-item">
                <div class="shop-info">
                    <h3>${item.name}</h3>
                    <p>${item.description}</p>
                    <p class="item-detail">
                        강화 단계
                        <span id="research-${item.id}">0</span>
                        / ${item.maxLevel}
                    </p>
                </div>

                <button
                    data-buy-research="${item.id}"
                    id="upgrade-${item.id}">
                    강화
                </button>
            </article>
        `).join("");
}

// 21. 상점 가격 및 구매 조건 갱신

function updateShopUI() {
    if (currentTab === "servers") {
        CONFIG.servers.forEach(server => {
            const button = $("buy-" + server.id);
            const count = $("count-" + server.id);

            if (!button || !count) return;

            const price = getServerPrice(server);
            const locked = state.level < server.level;

            count.textContent = state.servers[server.id];

            button.textContent = locked
                ? `Lv. ${server.level} 필요`
                : formatNumber(price) + " G";

            button.disabled =
                locked ||
                state.money < price ||
                state.paused ||
                state.completed;

            button.closest(".shop-item")
                .classList.toggle("locked-item", locked);
        });
    }

    if (currentTab === "research") {
        CONFIG.research.forEach(item => {
            const button = $("upgrade-" + item.id);
            const count = $("research-" + item.id);

            if (!button || !count) return;

            const price = getResearchPrice(item);
            const maxed =
                state.research[item.id] >= item.maxLevel;

            count.textContent = state.research[item.id];

            button.textContent = maxed
                ? "MAX"
                : formatNumber(price) + " G";

            button.disabled =
                maxed ||
                state.money < price ||
                state.paused ||
                state.completed;
        });
    }
}

// 22. 관리 메뉴 전환

function renderShop() {
    switch (currentTab) {
        case "servers":
            renderServerShop();
            break;

        case "research":
            renderResearchShop();
            break;

        default:
            $("shopContent").innerHTML = `
                <div class="coming-soon">
                    <h3>UNDER CONSTRUCTION</h3>
                    <p>다음 개발 단계에서 구현됩니다.</p>
                </div>
            `;
    }

    updateShopUI();
}

document.querySelectorAll(".tab").forEach(tab => {
    tab.addEventListener("click", () => {
        document.querySelectorAll(".tab")
            .forEach(item => {
                item.classList.remove("active");
            });

        tab.classList.add("active");

        currentTab = tab.dataset.tab;

        renderShop();
    });
});

// 23. 상점 구매 이벤트

$("shopContent").addEventListener("click", event => {
    const serverButton =
        event.target.closest("[data-buy-server]");

    const researchButton =
        event.target.closest("[data-buy-research]");

    if (serverButton) {
        buyServer(serverButton.dataset.buyServer);
    }

    if (researchButton) {
        buyResearch(researchButton.dataset.buyResearch);
    }

    updateShopUI();
    renderServerRoom();
});

// 24. 서버실 그래픽 생성

let previousRoomSignature = "";

function renderServerRoom() {
    const totalServers = Object.values(state.servers)
        .reduce((sum, count) => sum + count, 0);

    const signature = JSON.stringify(state.servers);

    if (signature === previousRoomSignature) {
        return;
    }

    previousRoomSignature = signature;

    const visibleServers = Math.min(totalServers, 12);

    let racks = "";

    for (let i = 0; i < visibleServers; i++) {
        let units = "";

        for (let j = 0; j < 6; j++) {
            units += `
                <div class="rack-unit">
                    <span class="rack-light"></span>
                    <span class="rack-vent"></span>
                    <span class="rack-light blue"></span>
                </div>
            `;
        }

        racks += `
            <div class="server-rack">
                ${units}
            </div>
        `;
    }

    $("serverRoom").innerHTML = `
        <div class="facility-floor">

            <div class="computer">
                <div class="computer-screen">
                    SYSTEM ONLINE
                </div>
                <div class="computer-base"></div>
            </div>

            <div class="rack-grid">
                ${racks}
            </div>

        </div>

        <p id="facilityName">
            ${getFacilityName()}
        </p>

        <p class="server-count">
            운영 장비: ${formatNumber(totalServers)}대
        </p>
    `;
}

// 25. 기존 화면 갱신 함수 확장

const coreUpdateUI = updateUI;

updateUI = function () {
    coreUpdateUI();
    updateShopUI();
    renderServerRoom();
};

// 26. 전체 상점 시작

renderShop();
renderServerRoom();
updateUI();

addLog("전체 서버 상점 활성화", "SYSTEM");
addLog("데이터센터 확장 시스템 활성화", "SYSTEM");

// ========================================
// STEP 7. 전력, 냉각, 보안 관리 시스템
// ========================================

// 27. 인프라 장비 분류

const infrastructure = {
    power: {
        items: CONFIG.power,
        inventory: state.power,
        title: "POWER MANAGEMENT",
        description: "전력 공급량 확장",
        stat: "capacity",
        unit: "W"
    },

    cooling: {
        items: CONFIG.cooling,
        inventory: state.cooling,
        title: "COOLING SYSTEM",
        description: "서버 온도 감소",
        stat: "cooling",
        unit: "°C"
    },

    security: {
        items: CONFIG.security,
        inventory: state.securityItems,
        title: "SECURITY CENTER",
        description: "보안 보호 수준 증가",
        stat: "protection",
        unit: "Point"
    }
};

// 28. 인프라 장비 가격 계산

function getInfrastructurePrice(category, item) {
    const inventory =
        infrastructure[category].inventory;

    return Math.floor(
        item.price *
        Math.pow(
            CONFIG.economy.upgradePriceMultiplier,
            inventory[item.id]
        )
    );
}

// 29. 인프라 장비 구매

function buyInfrastructure(category, id) {
    if (state.paused || state.completed) {
        return;
    }

    const group = infrastructure[category];

    if (!group) return;

    const item = group.items.find(
        entry => entry.id === id
    );

    if (!item) return;

    const price =
        getInfrastructurePrice(category, item);

    if (state.money < price) {
        addLog("자금이 부족합니다.", "WARNING");
        return;
    }

    state.money -= price;
    group.inventory[id]++;

    recalculateStats();

    addLog(
        `${item.name} 설치 완료! ` +
        `보유 ${group.inventory[id]}개`,
        "INFRA"
    );

    updateUI();
}

// 30. 인프라 상점 생성

function renderInfrastructureShop(category) {
    const group = infrastructure[category];

    $("shopContent").innerHTML = `
        <div class="infra-summary">
            <h3>${group.title}</h3>
            <p>${group.description}</p>
            <strong id="infraStatus"></strong>
        </div>

        ${group.items.map(item => `
            <article class="shop-item">

                <div class="shop-info">
                    <h3>${item.name}</h3>

                    <p>
                        ${item.description ||
                        group.description}
                    </p>

                    <p class="item-detail">
                        효과:
                        ${category === "cooling" ? "-" : "+"}
                        ${formatNumber(item[group.stat])}
                        ${group.unit}
                    </p>

                    <p class="item-detail">
                        보유
                        <span id="infra-count-${item.id}">
                            0
                        </span>개
                    </p>
                </div>

                <button
                    id="infra-buy-${item.id}"
                    data-infra-category="${category}"
                    data-infra-id="${item.id}">
                    구매
                </button>

            </article>
        `).join("")}
    `;
}

// 31. 인프라 상점 실시간 갱신

function updateInfrastructureUI() {
    const group = infrastructure[currentTab];

    if (!group) return;

    group.items.forEach(item => {
        const button =
            $("infra-buy-" + item.id);

        const count =
            $("infra-count-" + item.id);

        if (!button || !count) return;

        const price =
            getInfrastructurePrice(currentTab, item);

        count.textContent =
            group.inventory[item.id];

        button.textContent =
            formatNumber(price) + " G";

        button.disabled =
            state.money < price ||
            state.paused ||
            state.completed;
    });

    const status = $("infraStatus");

    if (!status) return;

    if (currentTab === "power") {
        status.textContent =
            `전력 사용량: ` +
            `${formatNumber(state.powerUsed)} / ` +
            `${formatNumber(state.powerCapacity)} W`;
    }

    if (currentTab === "cooling") {
        status.textContent =
            `현재 서버 온도: ${state.temperature}°C`;
    }

    if (currentTab === "security") {
        status.textContent =
            `보안 보호 점수: ${state.security} Point`;
    }
}

// 32. 기존 상점 기능 확장

const step6RenderShop = renderShop;

renderShop = function () {
    if (infrastructure[currentTab]) {
        renderInfrastructureShop(currentTab);
        updateInfrastructureUI();
    } else {
        step6RenderShop();
    }
};

// 33. 인프라 구매 버튼 연결

$("shopContent").addEventListener(
    "click",
    event => {
        const button = event.target.closest(
            "[data-infra-category]"
        );

        if (!button) return;

        buyInfrastructure(
            button.dataset.infraCategory,
            button.dataset.infraId
        );
    }
);

// 34. 전력 사용률 계산

function getPowerUsagePercent() {
    return (
        state.powerUsed /
        state.powerCapacity
    ) * 100;
}

// 35. 인프라 상태 색상 표시

function updateInfrastructureStatus() {
    const powerPercent = getPowerUsagePercent();

    $("power").classList.toggle(
        "stat-danger",
        powerPercent > 100
    );

    $("power").classList.toggle(
        "stat-warning",
        powerPercent >= 80 &&
        powerPercent <= 100
    );

    $("temperature").classList.toggle(
        "stat-danger",
        state.temperature >=
        CONFIG.temperature.critical
    );

    $("temperature").classList.toggle(
        "stat-warning",
        state.temperature >=
        CONFIG.temperature.warning &&
        state.temperature <
        CONFIG.temperature.critical
    );

    $("security").textContent =
        state.security + " Point";

    $("security").classList.toggle(
        "stat-secure",
        state.security >= 100
    );

    const dot =
        document.querySelector(".status-dot");

    dot.classList.toggle(
        "warning",
        !state.paused &&
        (
            powerPercent > 100 ||
            state.temperature >=
            CONFIG.temperature.warning
        )
    );
}

// 36. 화면 갱신 기능 확장

const step6UpdateUI = updateUI;

updateUI = function () {
    step6UpdateUI();
    updateInfrastructureUI();
    updateInfrastructureStatus();
};

// 37. 인프라 시스템 시작

renderShop();
updateUI();

addLog("전력 관리 시스템 활성화", "SYSTEM");
addLog("냉각 관리 시스템 활성화", "SYSTEM");
addLog("보안 관리 시스템 활성화", "SYSTEM");

// ========================================
// STEP 8. 미션, 업적, 통계 시스템
// ========================================

// 38. 미션 이름 설정

const missionNames = [
    "첫 번째 데이터",
    "데이터 처리 입문",
    "초보 운영자",
    "서버 관리자",
    "인프라 전문가",
    "데이터센터 관리자",
    "대규모 인프라",
    "클라우드 전문가",
    "글로벌 데이터센터",
    "SUPERNOVA"
];

// 39. 전체 서버 수량

function getTotalServers() {
    return Object.values(state.servers)
        .reduce((sum, count) => sum + count, 0);
}

// 40. 업적 목록

const achievementList = [
    {
        id: "first_data",
        icon: "💻",
        name: "시스템 가동",
        description: "첫 데이터 처리",
        condition: () => state.totalData >= 1
    },
    {
        id: "first_server",
        icon: "🖥️",
        name: "서버 관리자",
        description: "첫 번째 서버 구매",
        condition: () => getTotalServers() >= 1
    },
    {
        id: "linux_admin",
        icon: "🐧",
        name: "Linux 전문가",
        description: "Linux 서버 10대 보유",
        condition: () => state.servers.linux >= 10
    },
    {
        id: "database",
        icon: "🗄️",
        name: "DB 관리자",
        description: "MySQL 서버 구매",
        condition: () => state.servers.mysql >= 1
    },
    {
        id: "docker",
        icon: "📦",
        name: "컨테이너 전문가",
        description: "Docker 클러스터 구매",
        condition: () => state.servers.docker >= 1
    },
    {
        id: "virtualization",
        icon: "🌐",
        name: "가상화 전문가",
        description: "가상화 서버 구매",
        condition: () =>
            state.servers.virtualization >= 1
    },
    {
        id: "iam",
        icon: "🔐",
        name: "IAM 관리자",
        description: "통합 IAM 시스템 구축",
        condition: () => state.securityItems.iam >= 1
    },
    {
        id: "security_master",
        icon: "🛡️",
        name: "보안 전문가",
        description: "보안 보호 점수 100 달성",
        condition: () => state.security >= 100
    },
    {
        id: "power_master",
        icon: "⚡",
        name: "전력 관리자",
        description: "전력 공급량 10,000W 달성",
        condition: () => state.powerCapacity >= 10000
    },
    {
        id: "cooling_master",
        icon: "❄️",
        name: "냉각 전문가",
        description: "서버 20대 이상 및 온도 30°C 이하",
        condition: () =>
            getTotalServers() >= 20 &&
            state.temperature <= 30
    },
    {
        id: "level50",
        icon: "⭐",
        name: "숙련된 운영자",
        description: "레벨 50 달성",
        condition: () => state.level >= 50
    },
    {
        id: "level100",
        icon: "👑",
        name: "최고 관리자",
        description: "레벨 100 달성",
        condition: () => state.level >= 100
    },
    {
        id: "million",
        icon: "💎",
        name: "밀리언 데이터",
        description: "100만 건 처리",
        condition: () => state.totalData >= 1000000
    },
    {
        id: "gpu",
        icon: "🤖",
        name: "AI 인프라 전문가",
        description: "AI GPU 클러스터 구매",
        condition: () => state.servers.gpu >= 1
    },
    {
        id: "supernova",
        icon: "🏆",
        name: "SUPERNOVA",
        description: "1억 건 데이터 처리 달성",
        condition: () => state.totalData >= CONFIG.goal
    }
];

// 41. 미션 달성 확인

function checkMissions() {
    if (state.testMode) return;

    CONFIG.missions.forEach((mission, index) => {
        if (
            state.totalData >= mission.target &&
            !state.completedMissions.includes(index)
        ) {
            state.completedMissions.push(index);

            state.money += mission.reward;
            state.totalEarned += mission.reward;

            addLog(
                `미션 달성: ${missionNames[index]} ` +
                `(+${formatNumber(mission.reward)} G)`,
                "MISSION"
            );
        }
    });
}

// 42. 업적 달성 확인

function checkAchievements() {
    if (state.testMode) return;

    achievementList.forEach(achievement => {
        if (
            achievement.condition() &&
            !state.achievements.includes(achievement.id)
        ) {
            state.achievements.push(achievement.id);

            addLog(
                `업적 해금: ${achievement.name}`,
                "ACHIEVEMENT"
            );
        }
    });
}

// 43. 미션 화면 생성

function renderMissions() {
    $("shopContent").innerHTML = `
        <div class="infra-summary">
            <h3>MISSION CENTER</h3>
            <p>데이터 처리 목표를 달성하세요.</p>
            <strong id="missionSummary"></strong>
        </div>

        ${CONFIG.missions.map((mission, index) => `
            <article class="mission-card"
                id="mission-card-${index}">

                <h3>${missionNames[index]}</h3>

                <p>
                    목표: ${formatNumber(mission.target)}건
                </p>

                <p class="mission-reward">
                    보상: ${formatNumber(mission.reward)} G
                </p>

                <div class="progress-bar">
                    <div class="mission-progress"
                        id="mission-progress-${index}">
                    </div>
                </div>

                <p class="mission-status"
                    id="mission-status-${index}">
                </p>

            </article>
        `).join("")}
    `;

    updateMissionUI();
}

// 44. 미션 화면 갱신

function updateMissionUI() {
    if (currentTab !== "missions") return;

    $("missionSummary").textContent =
        `${state.completedMissions.length} / ` +
        `${CONFIG.missions.length} 완료`;

    CONFIG.missions.forEach((mission, index) => {
        const completed =
            state.completedMissions.includes(index);

        const percent = Math.min(
            100,
            state.totalData / mission.target * 100
        );

        $("mission-progress-" + index).style.width =
            percent + "%";

        $("mission-status-" + index).textContent =
            completed
                ? "✓ 달성 및 보상 지급 완료"
                : percent.toFixed(2) + "% 진행 중";

        $("mission-card-" + index)
            .classList.toggle("mission-complete", completed);
    });
}

// 45. 업적 화면 생성

function renderAchievements() {
    $("shopContent").innerHTML = `
        <div class="infra-summary">
            <h3>ACHIEVEMENTS</h3>
            <p>데이터센터 운영 업적</p>
            <strong id="achievementSummary"></strong>
        </div>

        ${achievementList.map(item => `
            <article class="achievement-card"
                id="achievement-${item.id}">

                <div class="achievement-icon">
                    ${item.icon}
                </div>

                <div class="achievement-info">
                    <h3>${item.name}</h3>
                    <p>${item.description}</p>
                    <span id="achievement-status-${item.id}">
                    </span>
                </div>

            </article>
        `).join("")}
    `;

    updateAchievementUI();
}

// 46. 업적 화면 갱신

function updateAchievementUI() {
    if (currentTab !== "achievements") return;

    $("achievementSummary").textContent =
        `${state.achievements.length} / ` +
        `${achievementList.length} 해금`;

    achievementList.forEach(item => {
        const unlocked =
            state.achievements.includes(item.id);

        $("achievement-" + item.id)
            .classList.toggle(
                "achievement-unlocked",
                unlocked
            );

        $("achievement-status-" + item.id).textContent =
            unlocked ? "✓ 해금 완료" : "🔒 미달성";
    });
}

// 47. 통계 화면 생성

const statisticItems = [
    { id: "data", name: "누적 데이터 처리량" },
    { id: "earned", name: "총 획득 골드" },
    { id: "spent", name: "총 사용 골드" },
    { id: "clicks", name: "수동 처리 횟수" },
    { id: "servers", name: "보유 서버 수량" },
    { id: "research", name: "연구 강화 횟수" },
    { id: "power", name: "전력 장비 수량" },
    { id: "cooling", name: "냉각 장비 수량" },
    { id: "security", name: "보안 장비 수량" },
    { id: "missions", name: "완료한 미션" },
    { id: "achievements", name: "해금한 업적" },
    { id: "time", name: "누적 플레이 시간" },
    { id: "prestige", name: "환생 횟수" }
];

function renderStatistics() {
    $("shopContent").innerHTML = `
        <div class="infra-summary">
            <h3>OPERATION STATISTICS</h3>
            <p>데이터센터 운영 기록</p>
        </div>

        ${statisticItems.map(item => `
            <div class="statistic-row">
                <span>${item.name}</span>
                <strong id="statistics-${item.id}">
                    0
                </strong>
            </div>
        `).join("")}
    `;

    updateStatisticsUI();
}

// 48. 통계 갱신

function sumInventory(inventory) {
    return Object.values(inventory)
        .reduce((sum, count) => sum + count, 0);
}

function updateStatisticsUI() {
    if (currentTab !== "statistics") return;

    const values = {
        data: formatNumber(state.totalData) + "건",
        earned: formatNumber(state.totalEarned) + " G",
        spent: formatNumber(
            Math.max(0, state.totalEarned - state.money)
        ) + " G",
        clicks: formatNumber(state.totalClicks) + "회",
        servers: getTotalServers() + "대",
        research: sumInventory(state.research) + "회",
        power: sumInventory(state.power) + "개",
        cooling: sumInventory(state.cooling) + "개",
        security: sumInventory(state.securityItems) + "개",
        missions: state.completedMissions.length + "개",
        achievements: state.achievements.length + "개",
        time: formatTime(state.playTime),
        prestige: state.prestige + "회"
    };

    Object.entries(values).forEach(([id, value]) => {
        $("statistics-" + id).textContent = value;
    });
}

// 49. 관리 메뉴 확장

const step7RenderShop = renderShop;

renderShop = function () {
    switch (currentTab) {
        case "missions":
            renderMissions();
            break;

        case "achievements":
            renderAchievements();
            break;

        case "statistics":
            renderStatistics();
            break;

        default:
            step7RenderShop();
    }
};

// 50. 화면 갱신 확장

const step7UpdateUI = updateUI;

updateUI = function () {
    if (!state.paused) {
        checkMissions();
        checkAchievements();
    }

    step7UpdateUI();

    updateMissionUI();
    updateAchievementUI();
    updateStatisticsUI();
};

// 51. 시스템 시작

renderShop();
updateUI();

addLog("미션 시스템 활성화", "SYSTEM");
addLog("업적 시스템 활성화", "SYSTEM");
addLog("운영 통계 시스템 활성화", "SYSTEM");

// ========================================
// STEP 9. 저장 및 오프라인 처리 시스템
// ========================================

// 52. 초기 게임 상태 보관

const initialGameState = JSON.parse(
    JSON.stringify(state)
);

// 53. 게임 저장

function saveGame(showLog = false) {
    if (state.testMode) return false;

    const success = STORAGE.save(state);

    if (success) {
        const time =
            new Date().toLocaleTimeString("ko-KR");

        $("saveStatus").textContent =
            `마지막 저장: ${time}`;

        if (showLog) {
            addLog("게임 저장 완료", "SAVE");
        }

    } else {
        $("saveStatus").textContent =
            "저장 실패 - 브라우저 저장 공간 확인";

        if (showLog) {
            addLog("게임 저장 실패", "WARNING");
        }
    }

    return success;
}

// 54. 저장 상태 복원

function restoreState(savedState) {
    const scalarFields = [
        "totalData",
        "money",
        "level",
        "xp",
        "playTime",
        "totalClicks",
        "totalEarned",
        "productionBuffer",
        "prestige",
        "paused",
        "completed",
        "testMode"
    ];

    scalarFields.forEach(field => {
        state[field] = savedState[field];
    });

    const groups = [
        "servers",
        "research",
        "power",
        "cooling",
        "securityItems",
        "settings"
    ];

    // 기존 객체 참조 유지
    groups.forEach(group => {
        Object.keys(state[group]).forEach(key => {
            state[group][key] =
                savedState[group][key];
        });
    });

    state.completedMissions = [
        ...savedState.completedMissions
    ];

    state.achievements = [
        ...new Set(savedState.achievements)
    ];

    recalculateStats();

    $("muteOption").checked =
        state.settings.muted;

    $("motionOption").checked =
        state.settings.reducedMotion;

    document.body.classList.toggle(
        "reduced-motion",
        state.settings.reducedMotion
    );
}

// 55. 오프라인 생산량 계산

function applyOfflineProduction(savedAt) {
    if (
        state.paused ||
        state.completed ||
        state.testMode
    ) {
        return;
    }

    const elapsed = Math.max(
        0,
        Math.floor(
            (Date.now() - savedAt) / 1000
        )
    );

    if (elapsed < 5) return;

    const offlineSeconds = Math.min(
        elapsed,
        CONFIG.timing.maxOfflineSeconds
    );

    const produced = Math.min(
        CONFIG.goal - state.totalData,
        Math.floor(
            state.autoPower *
            offlineSeconds *
            CONFIG.timing.offlineEfficiency
        )
    );

    if (produced <= 0) return;

    processData(produced);

    addLog(
        `오프라인 운영 시간: ` +
        formatTime(offlineSeconds),
        "OFFLINE"
    );

    addLog(
        `오프라인 데이터 ` +
        `${formatNumber(produced)}건 처리 완료`,
        "OFFLINE"
    );
}

// 56. 게임 불러오기

function loadGame() {
    const loaded = STORAGE.load();

    if (!loaded) {
        addLog(
            "새로운 게임 상태로 시작합니다.",
            "SYSTEM"
        );

        return false;
    }

    restoreState(loaded.record.state);

    if (loaded.recovered) {
        addLog(
            "기본 저장 데이터 손상 감지",
            "WARNING"
        );

        addLog(
            "백업 데이터 복구 완료",
            "RECOVERY"
        );

    } else {
        addLog(
            "저장 데이터 불러오기 완료",
            "LOAD"
        );
    }

    applyOfflineProduction(
        loaded.record.savedAt
    );

    renderShop();
    renderServerRoom();
    updateUI();

    saveGame();

    return true;
}

// 57. 새 게임 초기화

function resetGame(keepPrestige = false) {
    const previousPrestige = state.prestige;

    const previousSettings = {
        ...state.settings
    };

    STORAGE.updateBest(state);

    if (!STORAGE.clearGame()) {
        addLog(
            "저장 데이터 삭제 실패",
            "WARNING"
        );

        return false;
    }

    restoreState(
        JSON.parse(
            JSON.stringify(initialGameState)
        )
    );

    state.prestige = keepPrestige
        ? previousPrestige
        : 0;

    Object.assign(
        state.settings,
        previousSettings
    );

    $("muteOption").checked =
        state.settings.muted;

    $("motionOption").checked =
        state.settings.reducedMotion;

    document.body.classList.toggle(
        "reduced-motion",
        state.settings.reducedMotion
    );

    if ($("settingsDialog").open) {
        $("settingsDialog").close();
    }

    if ($("resultDialog").open) {
        $("resultDialog").close();
    }

    $("eventLog").replaceChildren();

    currentTab = "servers";

    document.querySelectorAll(".tab")
        .forEach(tab => {
            tab.classList.toggle(
                "active",
                tab.dataset.tab === "servers"
            );
        });

    lastTick = performance.now();

    recalculateStats();
    renderShop();
    renderServerRoom();
    updateUI();

    addLog("새로운 데이터센터 운영 시작", "SYSTEM");

    saveGame();

    return true;
}

// 58. 최고 기록 통계 표시

statisticItems.push(
    {
        id: "best-data",
        name: "최고 데이터 처리 기록"
    },
    {
        id: "best-level",
        name: "최고 달성 레벨"
    },
    {
        id: "best-time",
        name: "최단 클리어 기록"
    }
);

const step8StatisticsUI =
    updateStatisticsUI;

updateStatisticsUI = function () {
    step8StatisticsUI();

    if (currentTab !== "statistics") {
        return;
    }

    const best = STORAGE.getBest();

    $("statistics-best-data").textContent =
        formatNumber(
            Math.max(
                best.highestData,
                state.testMode ? 0 : state.totalData
            )
        ) + "건";

    $("statistics-best-level").textContent =
        "Lv. " +
        Math.max(
            best.highestLevel,
            state.testMode ? 1 : state.level
        );

    $("statistics-best-time").textContent =
        best.fastestClear === null
            ? "미달성"
            : formatTime(best.fastestClear);
};

// 59. 저장 및 초기화 버튼 활성화

$("saveBtn").disabled = false;
$("resetBtn").disabled = false;
$("restartBtn").disabled = false;

$("saveBtn").addEventListener(
    "click",
    () => saveGame(true)
);

$("resetBtn").addEventListener(
    "click",
    () => {
        const confirmed = window.confirm(
            "현재 게임 진행 상황을 초기화할까요?\n" +
            "최고 기록과 사용자 설정은 유지됩니다."
        );

        if (confirmed) {
            resetGame();
        }
    }
);

$("restartBtn").addEventListener(
    "click",
    () => resetGame()
);

// 60. 자동 저장

setInterval(() => {
    if (!state.testMode) {
        saveGame();
    }
}, CONFIG.timing.autoSaveMs);

// 61. 브라우저 종료 및 화면 전환 저장

window.addEventListener(
    "pagehide",
    () => saveGame()
);

document.addEventListener(
    "visibilitychange",
    () => {
        if (document.hidden) {
            saveGame();
        }

        lastTick = performance.now();
    }
);

// 62. 목표 달성 시 즉시 저장

const step8CheckGoal = checkGoal;

checkGoal = function () {
    const wasCompleted = state.completed;

    step8CheckGoal();

    if (!wasCompleted && state.completed) {
        checkMissions();
        checkAchievements();
        saveGame();
    }
};

// 63. 저장 시스템 시작

loadGame();
updateUI();

addLog("자동 저장 시스템 활성화", "SYSTEM");
addLog("오프라인 처리 시스템 활성화", "SYSTEM");
addLog("최고 기록 관리 시스템 활성화", "SYSTEM");

// ========================================
// STEP 10. 이벤트, 효과음, 환생 시스템
// ========================================

// 64. 이벤트 상태

let activeEvent = null;
let nextEventAt =
    state.playTime +
    CONFIG.timing.eventIntervalMs / 1000;

// 65. 이벤트 표시 영역 생성

const eventBanner = document.createElement("div");

eventBanner.id = "eventBanner";
eventBanner.className = "event-banner";
eventBanner.hidden = true;

$("serverRoom").before(eventBanner);

// 66. 이벤트 발생

function startRandomEvent() {
    if (
        state.paused ||
        state.completed ||
        state.testMode ||
        activeEvent
    ) {
        return;
    }

    const events = CONFIG.events;

    const selected = events[
        Math.floor(Math.random() * events.length)
    ];

    let multiplier = selected.multiplier;

    // 보안 보호 점수에 따른 피해 감소
    if (selected.id === "securityAlert") {
        const protection = Math.min(
            1,
            state.security / 100
        );

        multiplier =
            1 - (1 - multiplier) * (1 - protection);
    }

    activeEvent = {
        ...selected,
        multiplier,
        endsAt: state.playTime + selected.duration
    };

    recalculateStats();

    addLog(
        `${selected.name} 발생! ` +
        `자동 처리 효율 ${Math.round(multiplier * 100)}%`,
        "EVENT"
    );

    playGameSound("event");
    updateEventUI();
}

// 67. 이벤트 종료

function endRandomEvent() {
    if (!activeEvent) return;

    addLog(
        `${activeEvent.name} 종료 - 정상 운영 복귀`,
        "EVENT"
    );

    activeEvent = null;

    nextEventAt =
        state.playTime +
        CONFIG.timing.eventIntervalMs / 1000;

    recalculateStats();
    updateEventUI();
}

// 68. 이벤트 시간 관리

function checkRandomEvents() {
    if (
        state.paused ||
        state.completed ||
        state.testMode ||
        document.hidden
    ) {
        return;
    }

    if (activeEvent) {
        if (state.playTime >= activeEvent.endsAt) {
            endRandomEvent();
        }

        return;
    }

    if (state.playTime >= nextEventAt) {
        startRandomEvent();
    }
}

// 69. 이벤트 생산량 적용

const step9RecalculateStats = recalculateStats;

recalculateStats = function () {
    step9RecalculateStats();

    if (activeEvent && !state.testMode) {
        state.autoPower = Math.floor(
            state.autoPower * activeEvent.multiplier
        );
    }
};

// 70. 이벤트 화면 갱신

function updateEventUI() {
    if (!activeEvent || state.testMode) {
        eventBanner.hidden = true;
        return;
    }

    const remaining = Math.max(
        0,
        Math.ceil(
            activeEvent.endsAt - state.playTime
        )
    );

    eventBanner.hidden = false;

    eventBanner.classList.toggle(
        "negative-event",
        activeEvent.multiplier < 1
    );

    eventBanner.textContent =
        `${activeEvent.name} | ` +
        `효율 ${Math.round(activeEvent.multiplier * 100)}%` +
        ` | 남은 시간 ${remaining}초`;
}

// 71. 효과음 시스템

let audioContext = null;
const activeSounds = new Set();

function enableGameAudio() {
    if (state.settings.muted) return;

    try {
        if (!audioContext) {
            const AudioClass =
                window.AudioContext ||
                window.webkitAudioContext;

            if (!AudioClass) return;

            audioContext = new AudioClass();
        }

        if (audioContext.state === "suspended") {
            audioContext.resume().catch(() => {});
        }
    } catch {
        // 오디오 미지원 환경에서도 게임 진행
    }
}

function stopGameSounds() {
    activeSounds.forEach(sound => {
        try {
            sound.stop();
        } catch {
            // 이미 종료된 효과음
        }
    });

    activeSounds.clear();
}

function playGameSound(type) {
    if (
        state.settings.muted ||
        !audioContext ||
        audioContext.state !== "running"
    ) {
        return;
    }

    try {
        const oscillator =
            audioContext.createOscillator();

        const gain =
            audioContext.createGain();

        const now = audioContext.currentTime;

        const sounds = {
            level: 660,
            event: 440,
            success: 880,
            prestige: 1040
        };

        oscillator.type = "sine";

        oscillator.frequency.setValueAtTime(
            sounds[type] || 440,
            now
        );

        gain.gain.setValueAtTime(0.04, now);

        gain.gain.exponentialRampToValueAtTime(
            0.001,
            now + 0.2
        );

        oscillator.connect(gain);
        gain.connect(audioContext.destination);

        activeSounds.add(oscillator);

        oscillator.onended = () => {
            activeSounds.delete(oscillator);
            oscillator.disconnect();
            gain.disconnect();
        };

        oscillator.start(now);
        oscillator.stop(now + 0.2);

    } catch {
        // 효과음 오류가 게임을 중단하지 않음
    }
}

document.addEventListener(
    "pointerdown",
    enableGameAudio
);

document.addEventListener(
    "keydown",
    enableGameAudio
);

$("muteOption").addEventListener(
    "change",
    () => {
        if (state.settings.muted) {
            stopGameSounds();
        }
    }
);

// 72. 레벨업 시각 효과

let levelEffectTimer = null;

function showLevelEffect() {
    if (state.settings.reducedMotion) {
        return;
    }

    const room = $("serverRoom");

    room.classList.remove("level-up-effect");

    void room.offsetWidth;

    room.classList.add("level-up-effect");

    clearTimeout(levelEffectTimer);

    levelEffectTimer = setTimeout(() => {
        room.classList.remove("level-up-effect");
    }, 600);
}

const step9CheckLevelUp = checkLevelUp;

checkLevelUp = function () {
    const previousLevel = state.level;

    step9CheckLevelUp();

    if (state.level > previousLevel) {
        playGameSound("level");
        showLevelEffect();
    }
};

$("motionOption").addEventListener(
    "change",
    () => {
        if (state.settings.reducedMotion) {
            clearTimeout(levelEffectTimer);

            $("serverRoom").classList.remove(
                "level-up-effect"
            );
        }
    }
);

// 73. 목표 달성 효과음

const step9GoalCheck = checkGoal;

checkGoal = function () {
    const previous = state.completed;

    step9GoalCheck();

    if (!previous && state.completed) {
        playGameSound("success");
    }
};

// 74. 초기화 시 이벤트 제거

const step9ResetGame = resetGame;

resetGame = function (keepPrestige = false) {
    const success = step9ResetGame(keepPrestige);

    if (!success) return false;

    activeEvent = null;

    nextEventAt =
        CONFIG.timing.eventIntervalMs / 1000;

    stopGameSounds();

    clearTimeout(levelEffectTimer);

    $("serverRoom").classList.remove(
        "level-up-effect"
    );

    recalculateStats();
    updateEventUI();
    updateUI();

    saveGame();

    return true;
};

// 75. 환생 가능 여부

function canPrestige() {
    return (
        !state.testMode &&
        state.completed &&
        state.totalData >=
        CONFIG.prestige.requiredData
    );
}

// 76. 환생 시스템

function performPrestige() {
    if (!canPrestige()) {
        return;
    }

    const confirmed = window.confirm(
        "환생하시겠습니까?\n" +
        "현재 진행 상황은 초기화됩니다.\n" +
        "환생 1회당 생산량 보너스 25%가 적용됩니다.\n" +
        "최고 기록은 유지됩니다."
    );

    if (!confirmed) return;

    if (!resetGame(true)) {
        return;
    }

    state.prestige++;

    recalculateStats();

    addLog(
        `환생 완료! 누적 ${state.prestige}회`,
        "PRESTIGE"
    );

    addLog(
        `생산량 보너스 +${Math.round(
            state.prestige *
            CONFIG.prestige.bonusPerPrestige *
            100
        )}%`,
        "PRESTIGE"
    );

    playGameSound("prestige");

    updateUI();
    saveGame();
}

$("prestigeBtn").addEventListener(
    "click",
    performPrestige
);

// 77. 환생 보너스 통계 추가

statisticItems.push({
    id: "prestige-bonus",
    name: "환생 생산량 보너스"
});

const step9StatsUI = updateStatisticsUI;

updateStatisticsUI = function () {
    step9StatsUI();

    if (currentTab !== "statistics") return;

    $("statistics-prestige-bonus").textContent =
        "+" + Math.round(
            state.prestige *
            CONFIG.prestige.bonusPerPrestige *
            100
        ) + "%";
};

// 78. 화면 갱신 확장

const step9UpdateUI = updateUI;

updateUI = function () {
    checkRandomEvents();

    step9UpdateUI();

    updateEventUI();

    $("prestigeBtn").disabled =
        !canPrestige();
};

// 79. 시스템 시작

renderShop();
updateUI();

addLog("랜덤 이벤트 시스템 활성화", "SYSTEM");
addLog("효과음 및 시각 효과 활성화", "SYSTEM");
addLog("환생 시스템 활성화", "SYSTEM");

// ========================================
// STEP 11. 과제 전용 검증 모드
// ========================================

// 80. 검증 모드 상태

let testDifficulty = "A";
let testTimeLimit = 60;
let normalGameSnapshot = null;
let testRecords = [];

// 81. 검증 기록 불러오기

function loadTestRecords() {
    try {
        const raw = localStorage.getItem(
            CONFIG.storage.testKey
        );

        const records = JSON.parse(raw || "[]");

        return Array.isArray(records)
            ? records.filter(record =>
                record &&
                ["A", "B"].includes(record.difficulty) &&
                ["SUCCESS", "FAIL"].includes(record.result) &&
                Number.isFinite(record.time) &&
                Number.isFinite(record.data)
            )
            : [];

    } catch {
        return [];
    }
}

testRecords = loadTestRecords();

// 82. 검증 기록 저장

function saveTestRecords() {
    try {
        localStorage.setItem(
            CONFIG.storage.testKey,
            JSON.stringify(testRecords)
        );
    } catch {
        addLog("검증 기록 저장 실패", "WARNING");
    }
}

// 83. 검증 모드 UI 생성

const testPanel = document.createElement("section");

testPanel.id = "testPanel";
testPanel.className = "panel test-panel";
testPanel.hidden = true;

testPanel.innerHTML = `
    <h2>ASSIGNMENT TEST MODE</h2>

    <p>제한 시간 안에 데이터 100건을 처리하세요.</p>

    <div class="test-controls">

        <label for="testDifficulty">
            난이도 선택
        </label>

        <select id="testDifficulty">
            <option value="A">A - 60초</option>
            <option value="B">B - 40초</option>
        </select>

        <button id="testStartBtn">
            검증 시작 / 재시작
        </button>

        <button id="testExitBtn">
            일반 게임 복귀
        </button>

        <button id="testExportBtn">
            검증 기록 다운로드
        </button>

    </div>

    <div class="test-status-grid">

        <div>
            <p>남은 시간</p>
            <strong id="testRemaining">60.0초</strong>
        </div>

        <div>
            <p>난이도 A 기록</p>
            <strong id="testCountA">0 / 10</strong>
        </div>

        <div>
            <p>난이도 B 기록</p>
            <strong id="testCountB">0 / 10</strong>
        </div>

    </div>

    <div class="progress-bar">
        <div id="testTimeProgress"></div>
    </div>

    <p id="testStatus">검증 준비 완료</p>
`;

document.querySelector(".goal-panel")
    .after(testPanel);

// 84. 목표 표시 변경

function updateGoalDisplay() {
    const panel =
        document.querySelector(".goal-panel");

    panel.querySelector("h2").textContent =
        state.testMode
            ? "TEST MISSION : 100"
            : "MISSION : 100 MILLION";

    panel.querySelector("p").textContent =
        state.testMode
            ? "제한 시간 내 100건을 처리하세요."
            : "1억 건의 데이터를 처리하세요.";

    const goalNumber =
        panel.querySelector(".goal-number");

    goalNumber.innerHTML = `
        <span id="totalData">
            ${formatNumber(state.totalData)}
        </span>
        / ${formatNumber(
            state.testMode
                ? CONFIG.testMode.goal
                : CONFIG.goal
        )}
    `;
}

// 85. 검증 모드 진입

function enterTestMode() {
    if (state.testMode) return;

    saveGame();

    normalGameSnapshot = JSON.parse(
        JSON.stringify(state)
    );

    activeEvent = null;

    if ($("settingsDialog").open) {
        $("settingsDialog").close();
    }

    testPanel.hidden = false;

    startTestRound();
}

// 86. 검증 라운드 시작

function startTestRound() {
    if (!normalGameSnapshot) return;

    const settings = {
        ...state.settings
    };

    restoreState(
        JSON.parse(
            JSON.stringify(initialGameState)
        )
    );

    Object.assign(state.settings, settings);

    state.testMode = true;
    state.paused = false;
    state.completed = false;

    testDifficulty =
        $("testDifficulty").value;

    testTimeLimit =
        testDifficulty === "A" ? 60 : 40;

    activeEvent = null;

    state.money = CONFIG.testMode.startingMoney;

    currentTab = "servers";

    document.querySelectorAll(".tab")
        .forEach(tab => {
            tab.classList.toggle(
                "active",
                tab.dataset.tab === "servers"
            );
        });

    if ($("resultDialog").open) {
        $("resultDialog").close();
    }

    $("testDifficulty").disabled = true;

    $("saveBtn").disabled = true;
    $("resetBtn").disabled = true;

    $("testStatus").textContent =
        "검증 진행 중";

    lastTick = performance.now();

    updateGoalDisplay();
    recalculateStats();
    renderShop();
    updateUI();

    addLog(
        `검증 모드 ${testDifficulty} 시작 ` +
        `- 제한 시간 ${testTimeLimit}초`,
        "TEST"
    );
}

// 87. 검증 결과 처리

function finishTestRound(success) {
    if (!state.testMode || state.completed) {
        return;
    }

    state.completed = true;

    const record = {
        difficulty: testDifficulty,
        timeLimit: testTimeLimit,
        result: success ? "SUCCESS" : "FAIL",
        time: Number(
            Math.min(
                state.playTime,
                testTimeLimit
            ).toFixed(2)
        ),
        data: state.totalData,
        clicks: state.totalClicks,
        recordedAt: new Date().toISOString()
    };

    testRecords.push(record);
    saveTestRecords();

    $("testDifficulty").disabled = false;

    $("testStatus").textContent =
        success ? "검증 성공" : "검증 실패";

    $("resultTitle").textContent =
        success ? "TEST SUCCESS" : "TEST FAILED";

    $("resultMessage").textContent =
        `난이도 ${testDifficulty} | ` +
        `처리량 ${state.totalData}건 | ` +
        `소요 시간 ${record.time}초`;

    $("prestigeBtn").disabled = true;

    addLog(
        success
            ? "검증 성공 - 목표 달성"
            : "검증 실패 - 제한 시간 초과",
        "TEST"
    );

    if (success) {
        playGameSound("success");
    }

    if (!$("resultDialog").open) {
        $("resultDialog").showModal();
    }

    updateTestUI();
}

// 88. 검증 모드 성공 판정

const step10CheckGoal = checkGoal;

checkGoal = function () {
    if (state.testMode) {
        if (
            state.totalData >= CONFIG.testMode.goal
        ) {
            finishTestRound(true);
        }

        return;
    }

    step10CheckGoal();
};

// 89. 검증 모드 입력 제한

const step10ProcessData = processData;

processData = function (amount) {
    if (
        state.testMode &&
        state.playTime >= testTimeLimit
    ) {
        finishTestRound(false);
        return;
    }

    step10ProcessData(amount);
};

// 90. 검증 모드 시간 및 기록 표시

function updateTestUI() {
    if (!state.testMode) return;

    const remaining = Math.max(
        0,
        testTimeLimit - state.playTime
    );

    $("testRemaining").textContent =
        remaining.toFixed(1) + "초";

    $("testTimeProgress").style.width =
        remaining / testTimeLimit * 100 + "%";

    $("testRemaining").classList.toggle(
        "test-danger",
        remaining <= 10
    );

    const countA = testRecords.filter(
        record => record.difficulty === "A"
    ).length;

    const countB = testRecords.filter(
        record => record.difficulty === "B"
    ).length;

    $("testCountA").textContent =
        countA + " / 10";

    $("testCountB").textContent =
        countB + " / 10";

    if (
        remaining <= 0 &&
        !state.completed
    ) {
        finishTestRound(false);
    }
}

// 91. 일반 게임 복귀

function exitTestMode() {
    if (
        !state.testMode ||
        !normalGameSnapshot
    ) {
        return;
    }

    const snapshot = normalGameSnapshot;

    normalGameSnapshot = null;

    activeEvent = null;

    restoreState(snapshot);

    nextEventAt =
        state.playTime +
        CONFIG.timing.eventIntervalMs / 1000;

    testPanel.hidden = true;

    $("saveBtn").disabled = false;
    $("resetBtn").disabled = false;

    if ($("resultDialog").open) {
        $("resultDialog").close();
    }

    if ($("settingsDialog").open) {
        $("settingsDialog").close();
    }

    lastTick = performance.now();

    updateGoalDisplay();
    renderShop();
    updateUI();

    addLog("일반 게임으로 복귀", "SYSTEM");

    saveGame();
}

// 92. 검증 기록 다운로드

function exportTestRecords() {
    const headers = [
        "difficulty",
        "timeLimit",
        "result",
        "time",
        "data",
        "clicks",
        "recordedAt"
    ];

    const rows = testRecords.map(record =>
        headers.map(key => record[key]).join(",")
    );

    const csv = [
        headers.join(","),
        ...rows
    ].join("\n");

    const blob = new Blob(
        ["\uFEFF" + csv],
        { type: "text/csv;charset=utf-8;" }
    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;
    link.download = "supernova-test-results.csv";

    document.body.appendChild(link);

    link.click();
    link.remove();

    setTimeout(() => {
        URL.revokeObjectURL(url);
    }, 1000);
}

// 93. 검증 모드 재시작 연결

const step10ResetGame = resetGame;

resetGame = function (keepPrestige = false) {
    if (state.testMode) {
        startTestRound();
        return true;
    }

    return step10ResetGame(keepPrestige);
};

// 94. 검증 모드 버튼 연결

$("testModeBtn").disabled = false;

$("testModeBtn").addEventListener(
    "click",
    () => {
        if (state.testMode) {
            exitTestMode();
        } else {
            enterTestMode();
        }
    }
);

$("testStartBtn").addEventListener(
    "click",
    startTestRound
);

$("testExitBtn").addEventListener(
    "click",
    exitTestMode
);

$("testExportBtn").addEventListener(
    "click",
    exportTestRecords
);

// 95. 화면 갱신 확장

const step10UpdateUI = updateUI;

updateUI = function () {
    step10UpdateUI();

    updateTestUI();

    $("testModeBtn").textContent =
        state.testMode
            ? "일반 게임 복귀"
            : "과제 검증 모드";
};

// 96. 검증 시스템 시작

updateUI();

addLog(
    "과제 전용 검증 모드 활성화",
    "SYSTEM"
);
