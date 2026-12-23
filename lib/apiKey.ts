import { getAPIKey } from "@agility/app-sdk"
import { inSdkQueue } from "@/lib/sdkQueue"

/**
 * The instance's full Live ("fetch") or Preview API key, from the Manager App, or null if it has none.
 *
 * Goes through the SDK queue: the Manager App drops the answer to an SDK request when another one overlaps
 * it. The cost is that a request waits for any SDK request already in flight, which is one quick round trip
 * to the Manager App (no network call), and at most the queue's 10 second limit if the Manager App never
 * answers. Before the queue, a request that lost the race never settled at all.
 */
export async function getApiKey(apiType: "fetch" | "preview"): Promise<string | null> {
	const result = await inSdkQueue("apiKey", () => getAPIKey({ apiType, fullKey: true }))
	return result?.APIKey || null
}
