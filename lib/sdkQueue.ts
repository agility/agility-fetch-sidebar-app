/**
 * Runs App SDK requests one at a time.
 *
 * The Manager App answers an app's messages with RxJS `switchMap`, so when a second request
 * arrives while the first is still being answered, the first answer is dropped and its promise
 * never settles. The sidebar asks for the API key from two places on load (the JSON view and
 * the API Check), so without this one of them waits forever.
 *
 * Each request also gets a time limit, so one that is never answered can't block the queue.
 */
export const SDK_TIMEOUT_MS = 10000

let tail: Promise<unknown> = Promise.resolve()

export function withTimeout<T>(step: string, p: Promise<T> | T, ms = SDK_TIMEOUT_MS): Promise<T> {
	return new Promise<T>((resolve, reject) => {
		const t = setTimeout(() => reject(new Error(`${step} timed out`)), ms)
		Promise.resolve(p).then(
			(v) => {
				clearTimeout(t)
				resolve(v)
			},
			(e) => {
				clearTimeout(t)
				reject(e)
			}
		)
	})
}

export function inSdkQueue<T>(step: string, request: () => Promise<T> | T): Promise<T> {
	const run = tail.then(() => withTimeout(step, request()))
	// Keep the chain going whether this request succeeds or fails.
	tail = run.catch(() => undefined)
	return run
}
