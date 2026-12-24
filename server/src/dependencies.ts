import { db } from "./config/database.js";
import { env } from "./config/env.js";
import { createRequestGuard } from "./integrations/warframe-profile/request-guard.js";
import { createWarframeMarketSource } from "./integrations/warframe-market/market-source.js";
import { createWorldStateSource } from "./integrations/warframestat/world-state-source.js";
import { createWarframeProfileSource } from "./integrations/warframe-profile/warframe-profile-source.js";
import { createWfcdItemsSource } from "./integrations/wfcd/wfcd-items-source.js";
import { createAppSettingRepository } from "./repositories/app-setting.repository.js";
import { createBackupRepository } from "./repositories/backup.repository.js";
import { createGameItemRepository } from "./repositories/game-item.repository.js";
import { createManualProgressRepository } from "./repositories/manual-progress.repository.js";
import { createInventoryRepository } from "./repositories/inventory.repository.js";
import { createMarketRepository } from "./repositories/market.repository.js";
import { createProfileRepository } from "./repositories/profile.repository.js";
import { createAccountService, type AccountService } from "./services/account.service.js";
import { createBackupService, type BackupService } from "./services/backup.service.js";
import { createGameDataService, type GameDataService } from "./services/game-data.service.js";
import { createWorldStateService, type WorldStateService } from "./services/world-state.service.js";
import { createInventoryService, type InventoryService } from "./services/inventory.service.js";
import { createMarketService, type MarketService } from "./services/market.service.js";
import { createPlannerService, type PlannerService } from "./services/planner.service.js";
import { createProgressionService, type ProgressionService } from "./services/progression.service.js";

/** Services the HTTP layer depends on; tests substitute their own. */
export interface AppDependencies {
    accountService: AccountService;
    gameDataService: GameDataService;
    progressionService: ProgressionService;
    plannerService: PlannerService;
    marketService: MarketService;
    worldStateService: WorldStateService;
    inventoryService: InventoryService;
    backupService: BackupService;
}

export function createDefaultDependencies(): AppDependencies {
    const settings = createAppSettingRepository(db);
    const gameDataService = createGameDataService({
        items: createGameItemRepository(db),
        settings,
        source: createWfcdItemsSource(),
    });

    const accountService = createAccountService({
        profiles: createProfileRepository(db),
        settings,
        source: env.PROFILE_LIVE_SYNC === "enabled" ? createWarframeProfileSource() : null,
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
            source: createWarframeMarketSource(),
            gameData: gameDataService,
        }),
        worldStateService: createWorldStateService({
            source: createWorldStateSource(),
            settings,
            planner: plannerService,
            gameData: gameDataService,
        }),
        inventoryService: createInventoryService({
            repository: createInventoryRepository(db),
            gameData: gameDataService,
            account: accountService,
        }),
        backupService: createBackupService({ repository: createBackupRepository(db), settings }),
    };
}
