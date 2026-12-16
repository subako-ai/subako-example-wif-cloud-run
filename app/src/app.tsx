import { SubakoChat } from "@subako-ai/assistant-ui";
import { useSession } from "@subako-ai/react";
import type { ReactNode } from "react";

export function App({ sessionId }: { readonly sessionId: string }): ReactNode {
	const session = useSession(sessionId, { deltas: true });
	return (
		<main className="page">
			<h1 className="title">Subako on Cloud Run</h1>
			<SubakoChat session={session} className="thread" />
		</main>
	);
}
