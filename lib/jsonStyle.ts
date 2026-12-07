import { a11yDark, githubGist } from "react-syntax-highlighter/dist/cjs/styles/hljs"
import type { IAppTheme } from "@agility/app-sdk"

/**
 * The syntax-highlighting colours for the JSON, by the Manager App's mode (PROD-3556): GitHub Gist on light,
 * a11y Dark on dark (the same pair the Manager App's JSON diff uses). `theme` is null on a Manager App that
 * sends none, which is always light.
 */
export const jsonStyle = (theme: IAppTheme | null) => (theme?.mode === "dark" ? a11yDark : githubGist)
