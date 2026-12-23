/**
 * API Check: is what the editor published on the Content Fetch API yet?
 *
 * We compare the item's (or page's) latest version in the CMS, from the Management API, with
 * the version the Live Fetch API returns. Pure functions only, so the rules are unit-tested.
 */

/** Workflow states (dbo.States): 1 Staging, 2 Published, 3 Deleted, 4 Approved, 5 Awaiting Approval, 6 Declined, 7 Unpublished. */
export const STATE = {
	staging: 1,
	published: 2,
	deleted: 3,
	approved: 4,
	awaitingApproval: 5,
	declined: 6,
	unpublished: 7
} as const

export interface CmsVersion {
	state: number
	versionID: number
}

/** What the Live Fetch API returned: nothing (404), or a version (null when the response has no versionID). */
export type LiveVersion = { found: false } | { found: true; versionID: number | null }

export type ApiCheckKind =
	/** The latest published version is on the Live API. */
	| "onApi"
	/** Published (or unpublished/deleted), but the Live API doesn't reflect it yet. */
	| "pending"
	/** A published version is on the Live API; the latest changes aren't published. */
	| "olderPublishedOnApi"
	/** Never published, or nothing on the Live API and the latest version isn't published. */
	| "notPublished"
	/** Unpublished or deleted, and gone from the Live API as expected. */
	| "removed"

export function compareVersions(cms: CmsVersion, live: LiveVersion): ApiCheckKind {
	switch (cms.state) {
		case STATE.published:
			if (!live.found) return "pending"
			// No versionID on the response: it's there, but we can't tell which version, so don't cry wolf.
			if (live.versionID === null) return "onApi"
			return live.versionID >= cms.versionID ? "onApi" : "pending"
		case STATE.unpublished:
		case STATE.deleted:
			return live.found ? "pending" : "removed"
		default:
			// Staging, Approved, Awaiting Approval, Declined: the latest changes aren't published.
			return live.found ? "olderPublishedOnApi" : "notPublished"
	}
}

/** Reads `versionID` from a Fetch API item/page response (it sits under `properties`). */
export function liveVersionFromResponse(body: any): number | null {
	const v = body?.properties?.versionID ?? body?.properties?.versionId
	const n = Number(v)
	return v === undefined || v === null || !Number.isFinite(n) ? null : n
}

/** How long we keep re-checking a "pending" result before saying it hasn't arrived. */
export const PENDING_RETRY_MS = 5000
export const PENDING_MAX_TRIES = 12

/**
 * After a check (the `tries`-th, counting from 1): keep re-checking while the change is still on its way,
 * and give up, so the editor sees "Not on the API yet", once PENDING_MAX_TRIES checks have run.
 */
export function pendingStep(kind: ApiCheckKind, tries: number): { keepTrying: boolean; gaveUp: boolean } {
	if (kind !== "pending") return { keepTrying: false, gaveUp: false }
	const keepTrying = tries < PENDING_MAX_TRIES
	return { keepTrying, gaveUp: !keepTrying }
}

export interface ApiCheckMessage {
	tone: "ok" | "info" | "wait" | "warn"
	title: string
	detail: string
}

export function messageFor(kind: ApiCheckKind, entity: "item" | "page", gaveUp: boolean): ApiCheckMessage {
	switch (kind) {
		case "onApi":
			return { tone: "ok", title: "On the API", detail: `The published version of this ${entity} is on the API.` }
		case "pending":
			return gaveUp
				? {
						tone: "warn",
						title: "Not on the API yet",
						detail: `The API doesn't have the latest change to this ${entity} yet. Check again in a few minutes. If it still hasn't arrived, contact support.`
				  }
				: { tone: "wait", title: "Waiting for the API", detail: "Your change usually reaches the API within a few seconds. Checking again…" }
		case "olderPublishedOnApi":
			return {
				tone: "info",
				title: "Latest changes not published",
				detail: `The API has the last published version of this ${entity}. Publish to put your latest changes on the API.`
			}
		case "notPublished":
			return { tone: "info", title: "Not published", detail: `This ${entity} isn't on the API because it hasn't been published.` }
		case "removed":
			return { tone: "info", title: "Not on the API", detail: `This ${entity} was unpublished or deleted, so it's no longer on the API.` }
	}
}
