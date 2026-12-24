import { db } from "../config/database.js";
import type { AppDependencies } from "../dependencies.js";
import { createRequestGuard } from "../integrations/warframe-profile/request-guard.js";
import type { ProfileSource } from "../integrations/warframe-profile/profile-source.js";
import type { MarketSource } from "../integrations/warframe-market/market-source.js";
import type { WorldStateSource } from "../integrations/warframestat/world-state-source.js";
import type { GameDataSource } from "../integrations/wfcd/wfcd-items-source.js";
import { createAppSettingRepository } from "../repositories/app-setting.repository.js";
import { createBackupRepository } from "../repositories/backup.repository.js";
import { createGameItemRepository } from "../repositories/game-item.repository.js";
import { createManualProgressRepository } from "../repositories/manual-progress.repository.js";
import { createInventoryRepository } from "../repositories/inventory.repository.js";
import { createMarketRepository } from "../repositories/market.repository.js";
import { createProfileRepository } from "../repositories/profile.repository.js";
import { createAccountService } from "../services/account.service.js";
import { createBackupService } from "../services/backup.service.js";
import { createGameDataService, type GameDataService } from "../services/game-data.service.js";
import { createInventoryService } from "../services/inventory.service.js";
import { createMarketService } from "../services/market.service.js";
import { createWorldStateService } from "../services/world-state.service.js";
import { createPlannerService } from "../services/planner.service.js";
import { createProgressionService } from "../services/progression.service.js";
import { fakeMarketSource } from "./fixtures/market.js";
import { fakeWorldStateSource } from "./fixtures/world-state.js";
import { fixtureDataset } from "./fixtures/wfcd.js";

export interface TestDependencyOptions {
    gameDataService?: GameDataService;
    gameDataSource?: GameDataSource;
    profileSource?: ProfileSource | null;
    marketSource?: MarketSource;
    worldStateSource?: WorldStateSource;
    now?: () => Date;
}

/** The real services wired to the test database, with replaceable upstream sources. */
export function createTestDependencies(options: TestDependencyOptions = {}): AppDependencies {
    const settings = createAppSettingRepository(db);
    const gameDataService =
        options.gameDataService ??
        createGameDataService({
            items: createGameItemRepository(db),
            settings,
            source: options.gameDataSource ?? { fetchDataset: async () => fixtureDataset() },
        });
    const accountService = createAccountService({
        profiles: createProfileRepository(db),
        settings,
        source: options.profileSource ?? null,
        guard: createRequestGuard(settings),
        metadata: gameDataService,
    });
    const manual = createManualProgressRepository(db);
    const progressionService = createProgressionService({ account: accountService, gameData: gameDataService, manual });

    const plannerService = createPlannerService({ progression: progressionService, manual, settings });

    return {
        gameDataService,
        accountService,
        progressionService,
        plannerService,
        marketService: createMarketService({
            repository: createMarketRepository(db),
            settings,
            source: options.marketSource ?? fakeMarketSource().source,
            gameData: gameDataService,
            ...(options.now ? { now: options.now } : {}),
        }),
        worldStateService: createWorldStateService({
            source: options.worldStateSource ?? fakeWorldStateSource().source,
            settings,
            planner: plannerService,
            gameData: gameDataService,
            ...(options.now ? { now: options.now } : {}),
        }),
        inventoryService: createInventoryService({
            repository: createInventoryRepository(db),
            gameData: gameDataService,
            account: accountService,
        }),
        backupService: createBackupService({ repository: createBackupRepository(db), settings }),
    };
}
