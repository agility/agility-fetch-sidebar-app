import { useAgilityAppSDK } from "@agility/app-sdk"
import "@agility/plenum-ui/dist/tailwind.css"
import FetchJSON from "@/components/FetchJSON"
import Loader from "@/components/Loader"
import { getApiBaseUrl } from "@/lib/getApiBaseUrl"

export default function ContentItemSidebar() {
	const { initializing, instance, locale, theme, contentItem } = useAgilityAppSDK()

	// Wait for the SDK to hand us the instance + the item we're rendering for.
	if (initializing || !instance || !contentItem || !locale) {
		return (
			<div className="flex h-full w-full items-center justify-center p-4">
				<Loader />
			</div>
		)
	}

	return (
		<FetchJSON
			guid={instance.guid}
			baseUrl={getApiBaseUrl(instance.guid)}
			entity="item"
			entityID={contentItem.contentID}
			theme={theme}
			languageCode={locale}
		/>
	)
}
