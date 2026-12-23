import cn from "classnames"
import { getManagementAPIToken } from "@agility/app-sdk"
import { useCallback, useEffect, useState } from "react"
import { FiAlertTriangle, FiCheckCircle, FiClock, FiInfo, FiRefreshCw } from "react-icons/fi"
import { messageFor } from "@/lib/apiCheck"
import { CheckState, fetchCmsVersion, fetchLiveVersion, once, startApiCheck } from "@/lib/apiCheckRun"
import { getApiKey } from "@/lib/apiKey"
import { getMgmtBaseUrl } from "@/lib/getMgmtBaseUrl"
import { inSdkQueue } from "@/lib/sdkQueue"

interface Props {
	guid: string
	/** Content Fetch API base url, including the guid. */
	baseUrl: string
	entity: "item" | "page"
	entityID: number
	languageCode: string
}

const TONE = {
	ok: { icon: FiCheckCircle, box: "border-green-200 bg-green-50", text: "text-green-800" },
	info: { icon: FiInfo, box: "border-gray-200 bg-gray-50", text: "text-gray-800" },
	wait: { icon: FiClock, box: "border-blue-200 bg-blue-50", text: "text-blue-800" },
	warn: { icon: FiAlertTriangle, box: "border-yellow-200 bg-yellow-50", text: "text-yellow-900" }
}

/**
 * "Is your data on the API yet?" Compares the CMS's latest version with the Live Fetch API's.
 * While a published change hasn't arrived, it re-checks every few seconds before saying so.
 * The checking itself is in lib/apiCheckRun; this component only shows the result.
 */
export default function ApiCheck({ guid, baseUrl, entity, entityID, languageCode }: Props) {
	const [check, setCheck] = useState<CheckState>({ status: "checking" })
	const [run, setRun] = useState(0)

	const recheck = useCallback(() => setRun((r) => r + 1), [])

	useEffect(() => {
		// Asked for once per check (a new item, page, locale or Check again), not on every re-check.
		const credentials = once(async () => {
			const token = await inSdkQueue("token", () => getManagementAPIToken())
			if (!token) throw new Error("No Management API token")
			const key = await getApiKey("fetch")
			if (!key) throw new Error("No Live API key")
			return { token, key }
		})
		const readVersions = async () => {
			const { token, key } = await credentials()
			const [cms, live] = await Promise.all([
				fetchCmsVersion(fetch, getMgmtBaseUrl(guid), token, guid, entity, entityID, languageCode),
				fetchLiveVersion(fetch, baseUrl, key, entity, entityID, languageCode)
			])
			return { cms, live }
		}
		return startApiCheck(entityID, readVersions, setCheck)
	}, [guid, baseUrl, entity, entityID, languageCode, run])

	const msg =
		check.status === "done"
			? messageFor(check.kind, entity, check.gaveUp)
			: check.status === "error"
			? { tone: "info" as const, title: "API Check", detail: check.message }
			: check.status === "unsaved"
			? { tone: "info" as const, title: "Not saved yet", detail: `Save this ${entity} to check it.` }
			: { tone: "info" as const, title: "API Check", detail: "Checking the API…" }
	const tone = TONE[msg.tone]
	const Icon = tone.icon

	return (
		<div className={cn("flex items-start gap-2 rounded-md border p-3", tone.box)} data-testid="api-check">
			<Icon className={cn("mt-0.5 h-4 w-4 shrink-0", tone.text)} aria-hidden />
			<div className={cn("min-w-0 flex-1 text-sm", tone.text)}>
				<div className="font-medium">{msg.title}</div>
				<div className="opacity-90">{msg.detail}</div>
			</div>
			<button
				type="button"
				onClick={recheck}
				title="Check again"
				aria-label="Check again"
				className={cn("shrink-0 opacity-60 transition-opacity hover:opacity-100", tone.text)}
			>
				<FiRefreshCw className={cn("h-4 w-4", check.status === "checking" ? "animate-spin" : "")} />
			</button>
		</div>
	)
}
