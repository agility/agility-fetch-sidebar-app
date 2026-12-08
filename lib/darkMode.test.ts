import { describe, expect, it } from "vitest"
import { readFileSync, readdirSync } from "fs"
import { join } from "path"

// PROD-3556: the app follows the Manager App's light and dark mode. App SDK 2.6 puts data-mode="dark" on <html>,
// and Plenum 2.8's stylesheet defines its colour classes as CSS variables that change with it. A colour it doesn't
// define (a hue outside Plenum's palette, a black/white opacity, a hex value) stays light in dark mode.

const root = join(__dirname, "..")
const read = (path: string) => readFileSync(join(root, path), "utf8")
const sources = (dir: string): string[] =>
	readdirSync(join(root, dir), { withFileTypes: true }).flatMap((entry) => {
		const path = join(dir, entry.name)
		if (entry.isDirectory()) return entry.name === "api" ? [] : sources(path)
		return /\.tsx$/.test(entry.name) ? [path] : []
	})
const files = () => ["pages", "components"].flatMap(sources)

const PLENUM_HUES = ["gray", "primary", "blue", "red", "rose", "green", "yellow", "amber", "orange", "teal", "cyan", "pink"]

describe("dark mode", () => {
	it("uses only colour classes Plenum defines, so they follow the mode", () => {
		const offenders = files().flatMap((file) =>
			Array.from(read(file).matchAll(/\b(?:bg|text|border|border-r|ring|divide|outline)-([a-z]+)-(\d{2,3})(?:\/\d+)?\b/g))
				.filter(([, hue]) => !PLENUM_HUES.includes(hue))
				.map(([cls]) => `${file}: ${cls}`)
		)
		expect(offenders).toEqual([])
	})

	it("has no fixed black or white tints or hex colours in the components", () => {
		const offenders = files().flatMap((file) =>
			Array.from(read(file).matchAll(/\b(?:bg|text|border)-(?:black|white)\/\d+|#[0-9a-fA-F]{3,6}\b/g)).map(([m]) => `${file}: ${m}`)
		)
		expect(offenders).toEqual([])
	})

	it("loads Plenum 2's stylesheet, which has the dark mode", () => {
		for (const page of ["pages/content-item-sidebar.tsx", "pages/page-sidebar.tsx"]) {
			expect(read(page)).toContain("@agility/plenum-ui/dist/tailwind.css")
		}
	})

	it("colours the JSON for the Manager App's mode", () => {
		expect(read("components/FetchJSON.tsx")).toMatch(/style=\{jsonStyle\(theme\)\}/)
		for (const page of ["pages/content-item-sidebar.tsx", "pages/page-sidebar.tsx"]) {
			expect(read(page)).toMatch(/theme=\{theme\}/)
		}
	})

	it("focuses with Plenum's primary, not the old purple", () => {
		expect(read("styles/globals.css")).not.toMatch(/outline-color:\s*#7933dd/i)
	})

	it("makes Tailwind's dark: variant follow the Manager App's data-mode, not the OS", () => {
		expect(read("tailwind.config.js")).toMatch(/darkMode:\s*\[\s*['"]class['"],\s*['"]\[data-mode="dark"\]['"]\s*\]/)
	})

	it("is on the App SDK that applies the theme and the Plenum that has a dark mode", () => {
		const { dependencies } = JSON.parse(read("package.json"))
		expect(dependencies["@agility/app-sdk"]).toBe("2.6.0")
		const [major, minor, patch] = dependencies["@agility/plenum-ui"].split(".").map(Number)
		expect(major === 2 && (minor > 8 || (minor === 8 && patch >= 1))).toBe(true)
	})
})
