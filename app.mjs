// relay: a doorbell for push notifications, on VM 117. See lib/relay.mjs.
import { createServer } from "./lib/relay.mjs"

const port = Number(process.env.PORT ?? 8080)
const version = process.env.RELAY_VERSION ?? "dev"
createServer({ token: process.env.RELAY_TOKEN, version }).listen(port, "0.0.0.0", () => console.log(`relay ${version} on ${port}`))
for (const sig of ["SIGTERM", "SIGINT"]) process.once(sig, () => process.exit(0))
