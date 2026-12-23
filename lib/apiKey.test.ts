import { beforeEach, expect, test, vi } from "vitest"

const getAPIKey = vi.fn()
vi.mock("@agility/app-sdk", () => ({ getAPIKey: (...args: unknown[]) => getAPIKey(...args) }))

import { getApiKey } from "./apiKey"

beforeEach(() => getAPIKey.mockReset())

test("asks the Manager App for the full key of the right type", async () => {
	getAPIKey.mockResolvedValue({ APIKey: "live-key" })
	await expect(getApiKey("fetch")).resolves.toBe("live-key")
	expect(getAPIKey).toHaveBeenCalledWith({ apiType: "fetch", fullKey: true })
})

test("no key, or no answer object, is null", async () => {
	getAPIKey.mockResolvedValue({})
	await expect(getApiKey("preview")).resolves.toBeNull()
	getAPIKey.mockResolvedValue(undefined)
	await expect(getApiKey("preview")).resolves.toBeNull()
})

test("two requests at once are sent one after the other, and both get their answer", async () => {
	let inFlight = 0
	getAPIKey.mockImplementation(async (arg?: { apiType: string }) => {
		inFlight++
		expect(inFlight).toBe(1)
		await new Promise((r) => setTimeout(r, 10))
		inFlight--
		return { APIKey: `${arg?.apiType}-key` }
	})
	await expect(Promise.all([getApiKey("fetch"), getApiKey("preview")])).resolves.toEqual(["fetch-key", "preview-key"])
	expect(getAPIKey.mock.calls).toEqual([[{ apiType: "fetch", fullKey: true }], [{ apiType: "preview", fullKey: true }]])
})
