import app from "./app.js";
import {env} from "./config/env.js";

app.listen(env.PORT, "127.0.0.1", () =>{
    console.log("");
    console.log("=============================================");
    console.log("           ORIGIN COMPANION API");
    console.log("=============================================");
    console.log(`Environment    : ${env.NODE_ENV}`);
    console.log(`PORT           :${env.PORT}`);
    console.log(`API            :http://localhost:${env.PORT}/api`);
    console.log(`Health         :http://localhost:${env.PORT}/api/health`);
    console.log("=============================================");
    console.log("");
});