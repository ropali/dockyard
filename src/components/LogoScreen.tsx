import React from 'react'
import {Container} from 'lucide-react'

export interface LogoScreenProps {
    message?: string
    hint?: string
    icon?: React.ReactNode
}

const LogoScreen: React.FC<LogoScreenProps> = ({message, hint, icon}) => {
    return (
        <div className="flex h-full flex-col items-center justify-center gap-3 px-6 py-10 text-center">
            <div className="grid size-14 place-items-center rounded-2xl border border-base-300 bg-base-200/60 text-base-content/45">
                {icon ?? <Container className="size-7" />}
            </div>
            <div>
                {message && (
                    <p className="font-display text-base font-medium text-base-content">{message}</p>
                )}
                {hint && (
                    <p className="mx-auto mt-1 max-w-xs text-sm leading-6 text-base-content/50">{hint}</p>
                )}
            </div>
        </div>
    )
}

export default LogoScreen
