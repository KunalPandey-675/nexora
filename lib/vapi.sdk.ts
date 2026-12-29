import Vapi from "@vapi-ai/web"

// No Vapi API key is shipped to the browser. The `startMentorSession` server
// action creates the web call server-side and this client only joins it via
// `vapi.reconnect(webCall)`. The empty token is never used for API requests.
export const vapi = new Vapi("");
