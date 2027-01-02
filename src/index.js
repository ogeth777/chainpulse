import { withD3Edge } from "@d3-inc/d3-dna-cloudflare-adapter";
import chainPulseWorker from "../worker.js";

// DNA runs before the existing ChainPulse request handler.
// Without DNA_API_KEY the official adapter is a transparent no-op.
export default withD3Edge(chainPulseWorker);
export { ArenaAgent } from "../worker.js";
