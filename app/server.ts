import { readFile } from "node:fs/promises";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { extname, join, normalize } from "node:path";
import { gcpIdentityToken, SubakoClient } from "@subako-ai/sdk";

/**
 * The page's backend on Cloud Run: it serves the built page, creates a session
 * with the agent, and mints a token for it. It holds no Subako API key. The
 * SDK asks the metadata server for the service account's ID token and
 * exchanges it under the federation rule for a short-lived workload token.
 */

function required(name: string): string {
	const value = process.env[name];
	if (!value) {
		throw new Error(`Set ${name}; the README says how.`);
	}
	return value;
}

const baseUrl = process.env["SUBAKO_BASE_URL"] || "https://api.jp.cloud.subako.ai";
const agentId = required("SUBAKO_AGENT_ID");
const federationRuleId = required("SUBAKO_FEDERATION_RULE_ID");
// The `aud` the federation rule expects of the ID token.
const audience = process.env["SUBAKO_IDENTITY_TOKEN_AUDIENCE"] || baseUrl;

const subako = new SubakoClient({
	baseUrl,
	workloadIdentity: { federationRuleId, identityToken: gcpIdentityToken(audience) },
});

const PAGE = join(import.meta.dirname, "dist");
const TYPES: Record<string, string> = {
	".html": "text/html; charset=utf-8",
	".js": "text/javascript",
	".css": "text/css",
	".svg": "image/svg+xml",
};

const send = (response: ServerResponse, status: number, type: string, body: string | Buffer): void => {
	response.writeHead(status, { "content-type": type });
	response.end(body);
};

async function api(request: IncomingMessage, response: ServerResponse, path: string): Promise<boolean> {
	if (path === "/api/session" && request.method === "POST") {
		// A real backend signs the person in here, and creates the session for them.
		const created = await subako.sessions.create({ agent_id: agentId, display_name: "Cloud Run example" });
		send(response, 201, "application/json", JSON.stringify({ sessionId: created.id, baseUrl }));
		return true;
	}
	const token = /^\/api\/session\/([^/]+)\/token$/.exec(path);
	if (token !== null && request.method === "GET") {
		// A real backend checks that this session is the signed-in person's before minting.
		const minted = await subako.sessions.mintToken(token[1]!);
		if (!("session_token" in minted)) {
			throw new Error("the mint was a replay and carried no token");
		}
		send(response, 200, "text/plain", minted.session_token);
		return true;
	}
	return false;
}

async function page(response: ServerResponse, path: string): Promise<void> {
	const file = normalize(join(PAGE, path === "/" ? "index.html" : path));
	if (!file.startsWith(PAGE)) {
		send(response, 404, "text/plain", "not found");
		return;
	}
	try {
		send(response, 200, TYPES[extname(file)] ?? "application/octet-stream", await readFile(file));
	} catch {
		send(response, 404, "text/plain", "not found");
	}
}

createServer((request, response) => {
	const path = new URL(request.url ?? "/", "http://localhost").pathname;
	api(request, response, path)
		.then((handled) => (handled ? undefined : page(response, path)))
		.catch((error: unknown) => {
			console.error(error);
			send(response, 500, "text/plain", String(error));
		});
}).listen(Number(process.env["PORT"] ?? 8080));
