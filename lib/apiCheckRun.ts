import { ApiCheckKind, compareVersions, CmsVersion, liveVersionFromResponse, LiveVersion, PENDING_RETRY_MS, pendingStep } from "@/lib/apiCheck"
import { withTimeout } from "@/lib/sdkQueue"

/**
 * The parts of API Check that talk to the APIs and run the re-check loop, kept out of the React component
 * (which only renders the state) so they are unit-tested.
 */

type FetchFn = (url: string, init?: RequestInit) => Promise<Response>

export type CheckState =
	| { status: "checking" }
	| { status: "unsaved" }
	| { status: "done"; kind: ApiCheckKind; gaveUp: boolean }
	| { status: "error"; message: string }

export const ERROR_MESSAGE = "Couldn't check the API right now. Try again."

/**
 * Asks for the credentials once and shares the answer, so a check that re-checks every few seconds
 * doesn't send the Manager App new SDK requests each time. A failed request isn't kept: the next call asks again.
 */
export function once<T>(get: () => Promise<T>): () => Promise<T> {
	let pending: Promise<T> | null = null
	return () => {
		if (!pending) {
			pending = get()
			pending.catch(() => {
				pending = null
			})
		}
		return pending
	}
}

/** The CMS's latest version of the item or page, from the Management API, as the signed-in editor. */
export async function fetchCmsVersion(
	fetchFn: FetchFn,
	mgmtBaseUrl: string,
	token: string,
	guid: string,
	entity: "item" | "page",
	id: number,
	locale: string
): Promise<CmsVersion> {
	const res = await withTimeout(
		"cms",
		fetchFn(`${mgmtBaseUrl}/api/v1/instance/${guid}/${locale}/${entity}/${id}`, {
			headers: { Authorization: `Bearer ${token}` },
			cache: "no-store"
		})
	)
	if (!res.ok) throw new Error(`CMS returned ${res.status}`)
	const body = await res.json()
	const state = Number(body?.properties?.state)
	const versionID = Number(body?.properties?.versionID)
	if (!Number.isFinite(state) || !Number.isFinite(versionID)) throw new Error("CMS response had no state or version")
	return { state, versionID }
}

/** What the Live Fetch API has for the item or page right now (what a website would get). */
export async function fetchLiveVersion(
	fetchFn: FetchFn,
	baseUrl: string,
	key: string,
	entity: "item" | "page",
	id: number,
	locale: string
): Promise<LiveVersion> {
	const res = await withTimeout(
		"live",
		fetchFn(`${baseUrl}/fetch/${locale}/${entity}/${id}?contentLinkDepth=0`, {
			headers: { APIKey: key, Accept: "application/json" },
			cache: "no-store"
		})
	)
	if (res.status === 404) return { found: false }
	if (!res.ok) throw new Error(`API returned ${res.status}`)
	const versionID = liveVersionFromResponse(await res.json())
	// Treated as "on the API" (we can't tell which version), so say so where a developer can see it.
	if (versionID === null) console.warn("[api-check] the Live API response has no properties.versionID")
	return { found: true, versionID }
}

/**
 * Runs one API Check for an item or page: an "unsaved" answer when it has no ID yet, otherwise a check,
 * repeated every PENDING_RETRY_MS while the change is on its way (up to PENDING_MAX_TRIES checks).
 * Reports each state through onState, never after the returned stop function has been called.
 */
export function startApiCheck(
	entityID: number,
	readVersions: () => Promise<{ cms: CmsVersion; live: LiveVersion }>,
	onState: (state: CheckState) => void
): () => void {
	let stopped = false
	let timer: ReturnType<typeof setTimeout> | undefined
	let tries = 0

	// A new item or page has no ID until it's saved, so there's nothing to look up yet.
	if (!(entityID > 0)) {
		onState({ status: "unsaved" })
		return () => {}
	}

	const run = async () => {
		try {
			const { cms, live } = await readVersions()
			if (stopped) return
			const kind = compareVersions(cms, live)
			tries += 1
			const { keepTrying, gaveUp } = pendingStep(kind, tries)
			onState({ status: "done", kind, gaveUp })
			if (keepTrying) timer = setTimeout(run, PENDING_RETRY_MS)
		} catch (e: any) {
			console.warn("[api-check]", e?.message || e)
			if (!stopped) onState({ status: "error", message: ERROR_MESSAGE })
		}
	}

	onState({ status: "checking" })
	run()
	return () => {
		stopped = true
		if (timer) clearTimeout(timer)
	}
}
