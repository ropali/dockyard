import React from 'react'
import {Container} from 'lucide-react'

export interface LogoScreenProps {
    message?: string
}

const LogoScreen: React.FC<LogoScreenProps> = ({ message }) => {
    return (
        <div className="bg-base-300 text-base-content p-4 shadow-xs rounded-md h-full overflow-x-hidden flex flex-col md:items-center md:justify-center">
            <div>
                <Container className="size-20 opacity-75" />
            </div>
            {message ? message : ''}
        </div>
    )
}

export default LogoScreen
