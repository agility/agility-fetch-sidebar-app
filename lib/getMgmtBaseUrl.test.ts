import { expect, test } from "vitest"
import { getMgmtBaseUrl } from "./getMgmtBaseUrl"

test("region suffixes map to their Management API host", () => {
	expect(getMgmtBaseUrl("d1fe0d5b-d")).toBe("https://mgmt-dev.aglty.io")
	expect(getMgmtBaseUrl("abc12345-c")).toBe("https://mgmt-ca.aglty.io")
	expect(getMgmtBaseUrl("abc12345-e")).toBe("https://mgmt-eu.aglty.io")
	expect(getMgmtBaseUrl("abc12345-a")).toBe("https://mgmt-aus.aglty.io")
	expect(getMgmtBaseUrl("abc12345-us2")).toBe("https://mgmt-usa2.aglty.io")
	expect(getMgmtBaseUrl("abc12345-u")).toBe("https://mgmt.aglty.io")
})

test("a full GUID without a suffix is US", () => {
	expect(getMgmtBaseUrl("00000000-0000-4000-8000-000000000000")).toBe("https://mgmt.aglty.io")
})
