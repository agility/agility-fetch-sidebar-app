import { describe, expect, it } from "vitest"
import { a11yDark, githubGist } from "react-syntax-highlighter/dist/cjs/styles/hljs"
import { jsonStyle } from "./jsonStyle"

describe("jsonStyle", () => {
	it("uses the dark colours when the Manager App is dark", () => {
		expect(jsonStyle({ colours: "2026", primary: "blue", mode: "dark" })).toBe(a11yDark)
	})

	it("uses the light colours in light mode, and on a Manager App that sends no theme", () => {
		expect(jsonStyle({ colours: "2026", primary: "blue", mode: "light" })).toBe(githubGist)
		expect(jsonStyle(null)).toBe(githubGist)
	})
})
