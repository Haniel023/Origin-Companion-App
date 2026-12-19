/** Thrown when an upstream response exceeds the accepted size. */
export class BodyTooLargeError extends Error {
    constructor() {
        super("Response body exceeds the size limit");
        this.name = "BodyTooLargeError";
    }
}

/** Reads a response body as UTF-8 text, refusing anything larger than `maxBytes`. */
export async function readBodyLimited(response: Response, maxBytes: number): Promise<string> {
    const declared = Number(response.headers.get("content-length"));
    if (Number.isFinite(declared) && declared > maxBytes) {
        await response.body?.cancel();
        throw new BodyTooLargeError();
    }

    if (!response.body) {
        return "";
    }

    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;

    for (;;) {
        const { done, value } = await reader.read();
        if (done) {
            break;
        }

        total += value.byteLength;
        if (total > maxBytes) {
            await reader.cancel();
            throw new BodyTooLargeError();
        }
        chunks.push(value);
    }

    const bytes = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
        bytes.set(chunk, offset);
        offset += chunk.byteLength;
    }

    return new TextDecoder("utf-8").decode(bytes);
}

export function isTimeoutError(error: unknown): boolean {
    return error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
}
