/**
 * The Management API host for an instance, from the region suffix on its GUID
 * (the same suffixes as getApiBaseUrl). A GUID with no known suffix is US.
 * getApiBaseUrl sends those to the instance's legacy `{guid}-api.agilitycms.cloud` host instead; there is no
 * legacy Management API host, so if such an instance isn't in US the API Check shows its error message and the
 * JSON view still works.
 */
const HOSTS: { [suffix: string]: string } = {
	u: "https://mgmt.aglty.io",
	c: "https://mgmt-ca.aglty.io",
	e: "https://mgmt-eu.aglty.io",
	a: "https://mgmt-aus.aglty.io",
	d: "https://mgmt-dev.aglty.io",
	us2: "https://mgmt-usa2.aglty.io"
}

export function getMgmtBaseUrl(guid: string): string {
	const match = guid.trim().toLowerCase().match(/-(us2|[ucead])$/)
	return (match && HOSTS[match[1]]) || HOSTS.u
}
