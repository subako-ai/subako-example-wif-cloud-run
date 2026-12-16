import { SubakoProvider } from "@subako-ai/react";
import { SubakoSessionClient } from "@subako-ai/sdk";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app";
import "./app.css";

const container = document.getElementById("root");
if (container === null) {
	throw new Error("the page has no #root to render into");
}
const root = createRoot(container);

try {
	// One session per page load, created by the server on Cloud Run.
	const response = await fetch("/api/session", { method: "POST" });
	if (!response.ok) {
		throw new Error(`POST /api/session answered ${response.status}: ${await response.text()}`);
	}
	const { sessionId, baseUrl } = (await response.json()) as { sessionId: string; baseUrl: string };

	// The page holds session tokens and nothing else.
	const subako = new SubakoSessionClient({
		baseUrl,
		getToken: async (id) => await (await fetch(`/api/session/${id}/token`)).text(),
	});

	root.render(
		<StrictMode>
			<SubakoProvider client={subako}>
				<App sessionId={sessionId} />
			</SubakoProvider>
		</StrictMode>,
	);
} catch (error) {
	root.render(<p className="boot-error">Could not start a session: {String(error)}</p>);
}
