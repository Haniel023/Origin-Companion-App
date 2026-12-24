import type { ApiResponse, MarketPreferences } from "@origin-companion/shared";
import type { RequestHandler, Response } from "express";

import { getValidated } from "../middleware/validate.js";
import type { MarketService, VariantRequest, WatchUpdate } from "../services/market.service.js";

function send<T>(res: Response, data: T, status = 200): void {
    const body: ApiResponse<T> = { success: true, data };
    res.status(status).json(body);
}

type SlugParams = { slug: string };

export function createMarketController(service: MarketService) {
    return {
        async getStatus(_req, res) {
            send(res, await service.getStatus());
        },

        async refreshItems(_req, res) {
            send(res, await service.refreshItems());
        },

        async search(_req, res) {
            const { query } = getValidated<unknown, { q: string; limit: number; offset: number }>(res);
            send(res, await service.search(query.q, query.limit, query.offset));
        },

        async getItem(_req, res) {
            const { query, params } = getValidated<unknown, VariantRequest, SlugParams>(res);
            send(res, await service.getItemView(params.slug, query));
        },

        async compareSet(_req, res) {
            const { params } = getValidated<unknown, unknown, SlugParams>(res);
            send(res, await service.compareSet(params.slug));
        },

        async getPreferences(_req, res) {
            send(res, await service.getPreferences());
        },

        async updatePreferences(_req, res) {
            const { body } = getValidated<Partial<MarketPreferences>>(res);
            send(res, await service.updatePreferences(body));
        },

        async listWatch(_req, res) {
            send(res, await service.listWatch());
        },

        async setWatch(_req, res) {
            const { body } = getValidated<WatchUpdate>(res);
            send(res, await service.setWatch(body));
        },

        async removeWatch(_req, res) {
            const { params } = getValidated<unknown, unknown, SlugParams>(res);
            await service.removeWatch(params.slug);
            send(res, { removed: params.slug });
        },

        async refreshWatch(_req, res) {
            send(res, await service.refreshWatch());
        },
    } satisfies Record<string, RequestHandler>;
}
