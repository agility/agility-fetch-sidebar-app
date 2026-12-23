import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"
import { PENDING_MAX_TRIES, PENDING_RETRY_MS, STATE } from "./apiCheck"
import { CheckState, ERROR_MESSAGE, fetchCmsVersion, fetchLiveVersion, once, startApiCheck } from "./apiCheckRun"

const published = (versionID: number) => ({ state: STATE.published, versionID })
const onLive = (versionID: number) => ({ found: true as const, versionID })

function response(status: number, body?: unknown): Response {
	return { ok: status >= 200 && status < 300, status, json: async () => body } as Response
}

describe("startApiCheck", () => {
	beforeEach(() => {
		vi.useFakeTimers()
		vi.spyOn(console, "warn").mockImplementation(() => {})
	})
	afterEach(() => {
		vi.useRealTimers()
		vi.restoreAllMocks()
	})

	test("a new item with no ID says 'not saved yet' and looks nothing up", () => {
		const read = vi.fn()
		const states: CheckState[] = []
		startApiCheck(0, read, (s) => states.push(s))
		expect(states).toEqual([{ status: "unsaved" }])
		expect(read).not.toHaveBeenCalled()
	})

	test("shows 'checking', then the result, and stops when it's on the API", async () => {
		const read = vi.fn().mockResolvedValue({ cms: published(5), live: onLive(5) })
		const states: CheckState[] = []
		startApiCheck(112, read, (s) => states.push(s))
		await vi.runAllTimersAsync()
		expect(states).toEqual([{ status: "checking" }, { status: "done", kind: "onApi", gaveUp: false }])
		expect(read).toHaveBeenCalledTimes(1)
	})

	test("while the change is on its way it re-checks every 5 seconds, then shows it arrived", async () => {
		const read = vi
			.fn()
			.mockResolvedValueOnce({ cms: published(6), live: onLive(5) })
			.mockResolvedValueOnce({ cms: published(6), live: onLive(5) })
			.mockResolvedValue({ cms: published(6), live: onLive(6) })
		const states: CheckState[] = []
		startApiCheck(112, read, (s) => states.push(s))
		await vi.advanceTimersByTimeAsync(0)
		expect(read).toHaveBeenCalledTimes(1)
		await vi.advanceTimersByTimeAsync(PENDING_RETRY_MS - 1)
		expect(read).toHaveBeenCalledTimes(1)
		await vi.advanceTimersByTimeAsync(1)
		expect(read).toHaveBeenCalledTimes(2)
		await vi.advanceTimersByTimeAsync(PENDING_RETRY_MS)
		expect(read).toHaveBeenCalledTimes(3)
		expect(states.at(-1)).toEqual({ status: "done", kind: "onApi", gaveUp: false })
		await vi.runAllTimersAsync()
		expect(read).toHaveBeenCalledTimes(3)
	})

	test("gives up after the last re-check, so the editor sees 'Not on the API yet'", async () => {
		const read = vi.fn().mockResolvedValue({ cms: published(6), live: onLive(5) })
		const states: CheckState[] = []
		startApiCheck(112, read, (s) => states.push(s))
		await vi.runAllTimersAsync()
		expect(read).toHaveBeenCalledTimes(PENDING_MAX_TRIES)
		expect(states.at(-2)).toEqual({ status: "done", kind: "pending", gaveUp: false })
		expect(states.at(-1)).toEqual({ status: "done", kind: "pending", gaveUp: true })
	})

	test("stopping (the editor moved to another item) cancels the re-checks and drops late answers", async () => {
		let answer: (v: unknown) => void = () => {}
		const read = vi.fn(() => new Promise<any>((r) => (answer = r)))
		const states: CheckState[] = []
		const stop = startApiCheck(112, read, (s) => states.push(s))
		stop()
		answer({ cms: published(6), live: onLive(5) })
		await vi.runAllTimersAsync()
		expect(states).toEqual([{ status: "checking" }])
		expect(read).toHaveBeenCalledTimes(1)
	})

	test("stopping between re-checks clears the timer", async () => {
		const read = vi.fn().mockResolvedValue({ cms: published(6), live: onLive(5) })
		const stop = startApiCheck(112, read, () => {})
		await vi.advanceTimersByTimeAsync(0)
		stop()
		await vi.runAllTimersAsync()
		expect(read).toHaveBeenCalledTimes(1)
	})

	test("an error shows the error message instead of spinning", async () => {
		const read = vi.fn().mockRejectedValue(new Error("apiKey timed out"))
		const states: CheckState[] = []
		startApiCheck(112, read, (s) => states.push(s))
		await vi.runAllTimersAsync()
		expect(states.at(-1)).toEqual({ status: "error", message: ERROR_MESSAGE })
	})
})

describe("once", () => {
	test("asks once and shares the answer", async () => {
		const get = vi.fn().mockResolvedValue("creds")
		const creds = once(get)
		await expect(Promise.all([creds(), creds()])).resolves.toEqual(["creds", "creds"])
		await creds()
		expect(get).toHaveBeenCalledTimes(1)
	})

	test("a failure isn't kept: the next call asks again", async () => {
		const get = vi.fn().mockRejectedValueOnce(new Error("no")).mockResolvedValue("creds")
		const creds = once(get)
		await expect(creds()).rejects.toThrow("no")
		await expect(creds()).resolves.toBe("creds")
		expect(get).toHaveBeenCalledTimes(2)
	})
})

describe("fetchCmsVersion", () => {
	test("calls the Management API for the item as the editor, and reads state and version", async () => {
		const fetchFn = vi.fn().mockResolvedValue(response(200, { properties: { state: 2, versionID: 1023 } }))
		await expect(fetchCmsVersion(fetchFn, "https://mgmt-dev.aglty.io", "tok", "abc-d", "item", 112, "en-us")).resolves.toEqual({
			state: 2,
			versionID: 1023
		})
		expect(fetchFn).toHaveBeenCalledWith("https://mgmt-dev.aglty.io/api/v1/instance/abc-d/en-us/item/112", {
			headers: { Authorization: "Bearer tok" },
			cache: "no-store"
		})
	})

	test("pages use the page route", async () => {
		const fetchFn = vi.fn().mockResolvedValue(response(200, { properties: { state: 2, versionID: 1 } }))
		await fetchCmsVersion(fetchFn, "https://mgmt.aglty.io", "tok", "abc-u", "page", 2, "fr-ca")
		expect(fetchFn.mock.calls[0][0]).toBe("https://mgmt.aglty.io/api/v1/instance/abc-u/fr-ca/page/2")
	})

	test("an error status or a response without state and version throws", async () => {
		await expect(fetchCmsVersion(vi.fn().mockResolvedValue(response(403)), "m", "t", "g", "item", 1, "en-us")).rejects.toThrow(
			"CMS returned 403"
		)
		await expect(
			fetchCmsVersion(vi.fn().mockResolvedValue(response(200, { properties: {} })), "m", "t", "g", "item", 1, "en-us")
		).rejects.toThrow("no state or version")
	})
})

describe("fetchLiveVersion", () => {
	beforeEach(() => vi.spyOn(console, "warn").mockImplementation(() => {}))
	afterEach(() => vi.restoreAllMocks())

	test("calls the Live Fetch API with the key and reads the version", async () => {
		const fetchFn = vi.fn().mockResolvedValue(response(200, { properties: { versionID: 1023 } }))
		await expect(fetchLiveVersion(fetchFn, "https://api.aglty.io/abc-d", "key", "item", 112, "en-us")).resolves.toEqual({
			found: true,
			versionID: 1023
		})
		expect(fetchFn).toHaveBeenCalledWith("https://api.aglty.io/abc-d/fetch/en-us/item/112?contentLinkDepth=0", {
			headers: { APIKey: "key", Accept: "application/json" },
			cache: "no-store"
		})
	})

	test("404 means it isn't on the Live API", async () => {
		await expect(fetchLiveVersion(vi.fn().mockResolvedValue(response(404)), "b", "k", "item", 1, "en-us")).resolves.toEqual({
			found: false
		})
	})

	test("another error status throws, so the box shows its error message", async () => {
		await expect(fetchLiveVersion(vi.fn().mockResolvedValue(response(500)), "b", "k", "item", 1, "en-us")).rejects.toThrow(
			"API returned 500"
		)
	})

	test("no version on the response is found, with a warning for developers", async () => {
		const warn = vi.spyOn(console, "warn").mockImplementation(() => {})
		await expect(fetchLiveVersion(vi.fn().mockResolvedValue(response(200, {})), "b", "k", "page", 2, "en-us")).resolves.toEqual({
			found: true,
			versionID: null
		})
		expect(warn).toHaveBeenCalled()
	})
})
