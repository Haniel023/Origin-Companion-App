import { db } from "./config/database.js";
import { env } from "./config/env.js";
import { createRequestGuard } from "./integrations/warframe-profile/request-guard.js";
import { createWarframeProfileSource } from "./integrations/warframe-profile/warframe-profile-source.js";
import { createWfcdItemsSource } from "./integrations/wfcd/wfcd-items-source.js";
import { createAppSettingRepository } from "./repositories/app-setting.repository.js";
import { createGameItemRepository } from "./repositories/game-item.repository.js";
import { createProfileRepository } from "./repositories/profile.repository.js";
import { createAccountService, type AccountService } from "./services/account.service.js";
import { createGameDataService, type GameDataService } from "./services/game-data.service.js";

/** Services the HTTP layer depends on; tests substitute their own. */
export interface AppDependencies {
    accountService: AccountService;
    gameDataService: GameDataService;
}

export function createDefaultDependencies(): AppDependencies {
    const settings = createAppSettingRepository(db);
    const gameDataService = createGameDataService({
        items: createGameItemRepository(db),
        settings,
        source: createWfcdItemsSource(),
    });

    return {
        gameDataService,
        accountService: createAccountService({
            profiles: createProfileRepository(db),
            settings,
            source: env.PROFILE_LIVE_SYNC === "enabled" ? createWarframeProfileSource() : null,
            guard: createRequestGuard(settings),
            metadata: gameDataService,
        }),
    };
}
