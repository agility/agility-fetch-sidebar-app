import { default as cn } from "classnames"

interface LoaderProps {
    className?: string
}

export default function Loader({ className }: LoaderProps): JSX.Element {
    return (
        <div
            className={cn(
                // the same look as Plenum 2.8.1's Loader: a primary arc on a track that's black at 20% in light mode and
                // white at 20% in dark mode (--plenum-tint)
                "inline-block animate-spin rounded-full border-[rgb(var(--plenum-tint,0_0_0)/0.2)] border-r-primary-600",
                className ? className : "m-auto h-16 w-16 border-2"
            )}
            role="status"
        ></div>
    )
}
