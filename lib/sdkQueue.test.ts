import { expect, test } from "vitest"
import { inSdkQueue, withTimeout } from "./sdkQueue"

test("requests run one at a time, in order", async () => {
	const log: string[] = []
	let inFlight = 0
	const req = (name: string, ms: number) => async () => {
		inFlight++
		expect(inFlight).toBe(1)
		log.push(`start ${name}`)
		await new Promise((r) => setTimeout(r, ms))
		log.push(`end ${name}`)
		inFlight--
		return name
	}
	const results = await Promise.all([inSdkQueue("a", req("a", 20)), inSdkQueue("b", req("b", 5))])
	expect(results).toEqual(["a", "b"])
	expect(log).toEqual(["start a", "end a", "start b", "end b"])
})

test("a failed request doesn't block the next one", async () => {
	const failed = inSdkQueue("bad", async () => {
		throw new Error("boom")
	})
	const next = inSdkQueue("good", async () => "ok")
	await expect(failed).rejects.toThrow("boom")
	await expect(next).resolves.toBe("ok")
})

test("a request that is never answered times out", async () => {
	await expect(withTimeout("apiKey", new Promise(() => {}), 20)).rejects.toThrow("apiKey timed out")
})
