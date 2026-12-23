import { describe, expect, test } from "vitest"
import { compareVersions, liveVersionFromResponse, messageFor, PENDING_MAX_TRIES, pendingStep, STATE } from "./apiCheck"

describe("pendingStep", () => {
	test("a result that isn't pending stops at once, without giving up", () => {
		expect(pendingStep("onApi", 1)).toEqual({ keepTrying: false, gaveUp: false })
		expect(pendingStep("olderPublishedOnApi", 3)).toEqual({ keepTrying: false, gaveUp: false })
	})
	test("pending keeps re-checking until the last try", () => {
		expect(pendingStep("pending", 1)).toEqual({ keepTrying: true, gaveUp: false })
		expect(pendingStep("pending", PENDING_MAX_TRIES - 1)).toEqual({ keepTrying: true, gaveUp: false })
	})
	test("pending gives up after the last try, so the editor sees 'Not on the API yet'", () => {
		expect(pendingStep("pending", PENDING_MAX_TRIES)).toEqual({ keepTrying: false, gaveUp: true })
	})
	test("12 tries, 5 seconds apart, is about a minute", () => {
		expect(PENDING_MAX_TRIES).toBe(12)
	})
})

describe("compareVersions", () => {
	test("published and the Live API has the same version: on the API", () => {
		expect(compareVersions({ state: STATE.published, versionID: 708 }, { found: true, versionID: 708 })).toBe("onApi")
	})

	test("published but the Live API still has an older version: pending", () => {
		expect(compareVersions({ state: STATE.published, versionID: 710 }, { found: true, versionID: 708 })).toBe("pending")
	})

	test("published for the first time, not on the Live API yet: pending", () => {
		expect(compareVersions({ state: STATE.published, versionID: 710 }, { found: false })).toBe("pending")
	})

	test("published, and the Live response carries no versionID: on the API (we don't guess)", () => {
		expect(compareVersions({ state: STATE.published, versionID: 710 }, { found: true, versionID: null })).toBe("onApi")
	})

	test("edited after publishing: the older published version is on the API", () => {
		expect(compareVersions({ state: STATE.staging, versionID: 711 }, { found: true, versionID: 708 })).toBe("olderPublishedOnApi")
	})

	test("never published: not published", () => {
		expect(compareVersions({ state: STATE.staging, versionID: 5 }, { found: false })).toBe("notPublished")
	})

	test("awaiting approval with nothing live: not published", () => {
		expect(compareVersions({ state: STATE.awaitingApproval, versionID: 5 }, { found: false })).toBe("notPublished")
	})

	test("unpublished and gone from the Live API: removed", () => {
		expect(compareVersions({ state: STATE.unpublished, versionID: 712 }, { found: false })).toBe("removed")
	})

	test("unpublished but still on the Live API: pending", () => {
		expect(compareVersions({ state: STATE.unpublished, versionID: 712 }, { found: true, versionID: 708 })).toBe("pending")
	})

	test("deleted and gone from the Live API: removed", () => {
		expect(compareVersions({ state: STATE.deleted, versionID: 712 }, { found: false })).toBe("removed")
	})

	test("deleted but still on the Live API: pending", () => {
		expect(compareVersions({ state: STATE.deleted, versionID: 712 }, { found: true, versionID: 708 })).toBe("pending")
	})
})

describe("liveVersionFromResponse", () => {
	test("reads properties.versionID", () => {
		expect(liveVersionFromResponse({ properties: { versionID: 708 } })).toBe(708)
	})
	test("also reads properties.versionId", () => {
		expect(liveVersionFromResponse({ properties: { versionId: 709 } })).toBe(709)
	})
	test("missing or unreadable is null", () => {
		expect(liveVersionFromResponse({})).toBeNull()
		expect(liveVersionFromResponse({ properties: { versionID: "x" } })).toBeNull()
	})
})

describe("messageFor", () => {
	test("pending says 'waiting' while re-checking and 'not on the API yet' after giving up", () => {
		expect(messageFor("pending", "item", false).tone).toBe("wait")
		const gaveUp = messageFor("pending", "item", true)
		expect(gaveUp.tone).toBe("warn")
		expect(gaveUp.title).toBe("Not on the API yet")
	})
	test("uses the entity name", () => {
		expect(messageFor("onApi", "page", false).detail).toContain("page")
	})
	test("each status has its own title", () => {
		expect(messageFor("onApi", "item", false).title).toBe("On the API")
		expect(messageFor("olderPublishedOnApi", "item", false).title).toBe("Latest changes not published")
		expect(messageFor("notPublished", "item", false).title).toBe("Not published")
		expect(messageFor("removed", "item", false).title).toBe("Not on the API")
	})
	test("removed covers deleted as well as unpublished", () => {
		expect(messageFor("removed", "item", false).detail).toBe("This item was unpublished or deleted, so it's no longer on the API.")
	})
})
