
"use strict";

// ========================================
// SUPERNOVA DATA CENTER TYCOON
// 게임 환경 및 밸런스 설정
// ========================================

const CONFIG = {

    version: "1.0.0",

    // 기본 게임 설정
    goal: 100_000_000,
    startingMoney: 0,
    startingLevel: 1,
    startingClickPower: 1,
    startingPowerCapacity: 100,
    startingTemperature: 25,

    // 경제 시스템
    economy: {
        goldPerData: 1,
        serverPriceMultiplier: 1.18,
        upgradePriceMultiplier: 1.35,
        sellRefundRate: 0.5
    },

    // 게임 실행 설정
    timing: {
        tickMs: 100,
        autoSaveMs: 10000,
        maxOfflineSeconds: 7200,
        offlineEfficiency: 0.5,
        eventIntervalMs: 300000
    },

    // 경험치 및 레벨
    experience: {
        baseRequired: 100,
        growthRate: 1.10,
        xpPerData: 1,
        maxLevel: 100,
        clickBonusPerLevel: 1
    },

    // 서버 장비
    servers: [
        {
            id: "linux",
            name: "Linux 서버",
            description: "기초 자동 데이터 처리",
            level: 1,
            price: 100,
            production: 2,
            power: 10,
            heat: 1
        },
        {
            id: "mysql",
            name: "MySQL 서버",
            description: "데이터베이스 처리 자동화",
            level: 5,
            price: 1200,
            production: 15,
            power: 25,
            heat: 2
        },
        {
            id: "docker",
            name: "Docker 클러스터",
            description: "컨테이너 기반 병렬 처리",
            level: 10,
            price: 8000,
            production: 80,
            power: 60,
            heat: 4
        },
        {
            id: "virtualization",
            name: "가상화 서버",
            description: "다중 가상 머신 운영",
            level: 20,
            price: 40000,
            production: 350,
            power: 150,
            heat: 8
        },
        {
            id: "datacenter",
            name: "소형 데이터센터",
            description: "대규모 서버 통합 운영",
            level: 30,
            price: 200000,
            production: 1500,
            power: 400,
            heat: 15
        },
        {
            id: "cloud",
            name: "클라우드 인프라",
            description: "분산 컴퓨팅 시스템",
            level: 45,
            price: 1000000,
            production: 6000,
            power: 1000,
            heat: 25
        },
        {
            id: "gpu",
            name: "AI GPU 클러스터",
            description: "고성능 AI 병렬 연산",
            level: 60,
            price: 4000000,
            production: 25000,
            power: 2500,
            heat: 40
        },
        {
            id: "supercomputer",
            name: "슈퍼컴퓨터",
            description: "초고속 데이터 처리",
            level: 80,
            price: 15000000,
            production: 100000,
            power: 6000,
            heat: 70
        },
        {
            id: "supernova",
            name: "SUPERNOVA 센터",
            description: "최종 데이터 처리 인프라",
            level: 100,
            price: 40000000,
            production: 300000,
            power: 15000,
            heat: 100
        }
    ],

    // 연구소 업그레이드
    research: [
        {
            id: "cpu",
            name: "CPU 업그레이드",
            description: "수동 처리량 증가",
            price: 50,
            bonus: 1,
            maxLevel: 100
        },
        {
            id: "ram",
            name: "RAM 확장",
            description: "자동 처리 효율 10% 증가",
            price: 500,
            bonus: 0.10,
            maxLevel: 30
        },
        {
            id: "ssd",
            name: "NVMe SSD 강화",
            description: "자동 처리 효율 15% 증가",
            price: 2000,
            bonus: 0.15,
            maxLevel: 30
        },
        {
            id: "network",
            name: "네트워크 고도화",
            description: "자동 처리 효율 20% 증가",
            price: 10000,
            bonus: 0.20,
            maxLevel: 30
        },
        {
            id: "ai",
            name: "AI 최적화",
            description: "자동 처리 효율 50% 증가",
            price: 100000,
            bonus: 0.50,
            maxLevel: 20
        }
    ],

    // 전력 공급 장비
    power: [
        {
            id: "ups",
            name: "UPS 전력 공급기",
            price: 200,
            capacity: 100
        },
        {
            id: "generator",
            name: "비상 발전기",
            price: 5000,
            capacity: 1000
        },
        {
            id: "solar",
            name: "태양광 발전 시설",
            price: 50000,
            capacity: 10000
        },
        {
            id: "fusion",
            name: "미래형 발전 시설",
            price: 500000,
            capacity: 100000
        }
    ],

    // 냉각 장비
    cooling: [
        {
            id: "fan",
            name: "서버 냉각 팬",
            price: 150,
            cooling: 5
        },
        {
            id: "air",
            name: "산업용 냉방 시스템",
            price: 3000,
            cooling: 30
        },
        {
            id: "liquid",
            name: "수랭식 냉각 시스템",
            price: 30000,
            cooling: 200
        },
        {
            id: "advanced",
            name: "고성능 냉각 시설",
            price: 300000,
            cooling: 2000
        }
    ],

    temperature: {
        normal: 25,
        warning: 65,
        critical: 85,
        max: 100,
        warningEfficiency: 0.8,
        criticalEfficiency: 0.4
    },

    // 보안 장비
    security: [
        {
            id: "firewall",
            name: "방화벽",
            description: "기본 네트워크 보호",
            price: 500,
            protection: 10
        },
        {
            id: "ids",
            name: "IDS / IPS",
            description: "침입 탐지 및 차단",
            price: 3000,
            protection: 20
        },
        {
            id: "backup",
            name: "자동 백업 시스템",
            description: "데이터 손실 방지",
            price: 15000,
            protection: 30
        },
        {
            id: "iam",
            name: "통합 IAM 시스템",
            description: "중앙 인증 및 접근 제어",
            price: 50000,
            protection: 40
        },
        {
            id: "siem",
            name: "SIEM 보안 관제",
            description: "통합 보안 이벤트 분석",
            price: 200000,
            protection: 50
        }
    ],

    // 단계별 미션
    missions: [
        { target: 100, reward: 100 },
        { target: 1000, reward: 500 },
        { target: 10000, reward: 3000 },
        { target: 100000, reward: 20000 },
        { target: 1000000, reward: 100000 },
        { target: 5000000, reward: 500000 },
        { target: 10000000, reward: 1000000 },
        { target: 25000000, reward: 2500000 },
        { target: 50000000, reward: 5000000 },
        { target: 100000000, reward: 10000000 }
    ],

    // 랜덤 이벤트
    events: [
        {
            id: "traffic",
            name: "트래픽 폭증",
            description: "데이터 처리량 2배 증가",
            multiplier: 2,
            duration: 30
        },
        {
            id: "failure",
            name: "서버 장애",
            description: "자동 처리 효율 감소",
            multiplier: 0.5,
            duration: 20
        },
        {
            id: "maintenance",
            name: "시스템 최적화",
            description: "자동 처리 효율 50% 증가",
            multiplier: 1.5,
            duration: 60
        },
        {
            id: "securityAlert",
            name: "보안 경고",
            description: "보안 수준에 따라 효율 감소",
            multiplier: 0.7,
            duration: 30
        }
    ],

    // 환생 시스템
    prestige: {
        requiredData: 100_000_000,
        bonusPerPrestige: 0.25
    },

    // 과제 검증 전용 모드
    testMode: {
        goal: 100,
        timeLimit: 60,
        startingMoney: 0,
        startingClickPower: 1,
        difficultyA: 1,
        difficultyB: 1.5
    },

    // 저장 데이터 식별자
    storage: {
        key: "supernova_tycoon_save_v1",
        backupKey: "supernova_tycoon_backup_v1",
        testKey: "supernova_tycoon_test_v1"
    }

};
