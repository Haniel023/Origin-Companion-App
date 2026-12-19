import app from "./app.js";
import { disconnectDatabase } from "./config/database.js";
import { env } from "./config/env.js";

const server = app.listen(env.PORT, "127.0.0.1", () => {
    console.log("");
    console.log("=============================================");
    console.log("           ORIGIN COMPANION API");
    console.log("=============================================");
    console.log(`Environment    : ${env.NODE_ENV}`);
    console.log(`PORT           : ${env.PORT}`);
    console.log(`API            : http://localhost:${env.PORT}/api`);
    console.log(`Health         : http://localhost:${env.PORT}/api/health`);
    console.log("=============================================");
    console.log("");
});

let shuttingDown = false;

function shutdown(signal: NodeJS.Signals): void {
    if (shuttingDown) {
        return;
    }

    shuttingDown = true;
    console.log(`${signal} received, shutting down`);

    server.close(() => {
        disconnectDatabase()
            .catch(() => undefined)
            .finally(() => process.exit(0));
    });

    // Do not hang forever on open keep-alive connections.
    setTimeout(() => process.exit(1), 5000).unref();
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
