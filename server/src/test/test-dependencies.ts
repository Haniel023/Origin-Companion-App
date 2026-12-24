import { db } from "../config/database.js";
import type { AppDependencies } from "../dependencies.js";
import { createRequestGuard } from "../integrations/warframe-profile/request-guard.js";
import type { ProfileSource } from "../integrations/warframe-profile/profile-source.js";
import type { MarketSource } from "../integrations/warframe-market/market-source.js";
import type { GameDataSource } from "../integrations/wfcd/wfcd-items-source.js";
import { createAppSettingRepository } from "../repositories/app-setting.repository.js";
import { createGameItemRepository } from "../repositories/game-item.repository.js";
import { createManualProgressRepository } from "../repositories/manual-progress.repository.js";
import { createMarketRepository } from "../repositories/market.repository.js";
import { createProfileRepository } from "../repositories/profile.repository.js";
import { createAccountService } from "../services/account.service.js";
import { createGameDataService, type GameDataService } from "../services/game-data.service.js";
import { createMarketService } from "../services/market.service.js";
import { createPlannerService } from "../services/planner.service.js";
import { createProgressionService } from "../services/progression.service.js";
import { fakeMarketSource } from "./fixtures/market.js";
import { fixtureDataset } from "./fixtures/wfcd.js";

export interface TestDependencyOptions {
    gameDataService?: GameDataService;
    gameDataSource?: GameDataSource;
    profileSource?: ProfileSource | null;
    marketSource?: MarketSource;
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

    return {
        gameDataService,
        accountService,
        progressionService,
        plannerService: createPlannerService({ progression: progressionService, manual, settings }),
        marketService: createMarketService({
            repository: createMarketRepository(db),
            settings,
            source: options.marketSource ?? fakeMarketSource().source,
            gameData: gameDataService,
            ...(options.now ? { now: options.now } : {}),
        }),
    };
}
