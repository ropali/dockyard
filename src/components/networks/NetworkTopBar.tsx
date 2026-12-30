import React from 'react';
import {Search} from 'lucide-react';

interface NetworkTopBarProps {
    searchQuery: string;
    setSearchQuery: (query: string) => void;
}

function NetworkTopBar({ searchQuery, setSearchQuery }: NetworkTopBarProps) {
    return (
        <div className="flex flex-row items-center space-x-2 w-full overflow-hidden">
            <div className="flex grow space-x-2">
                <label className="input input-sm flex items-center gap-2 w-full">
                    <input
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        type="text"
                        className="grow w-full"
                        placeholder="Search..."
                    />
                    <Search className="size-4 opacity-70" />
                </label>


            </div>
        </div>
    );
}

export default NetworkTopBar;