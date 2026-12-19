import { db } from "./config/database.js";
import { env } from "./config/env.js";
import { createRequestGuard } from "./integrations/warframe-profile/request-guard.js";
import { createWarframeProfileSource } from "./integrations/warframe-profile/warframe-profile-source.js";
import { createAppSettingRepository } from "./repositories/app-setting.repository.js";
import { createProfileRepository } from "./repositories/profile.repository.js";
import { createAccountService, type AccountService } from "./services/account.service.js";

/** Services the HTTP layer depends on; tests substitute their own. */
export interface AppDependencies {
    accountService: AccountService;
}

export function createDefaultDependencies(): AppDependencies {
    const settings = createAppSettingRepository(db);

    return {
        accountService: createAccountService({
            profiles: createProfileRepository(db),
            settings,
            source: env.PROFILE_LIVE_SYNC === "enabled" ? createWarframeProfileSource() : null,
            guard: createRequestGuard(settings),
        }),
    };
}
