import React from 'react';
import {Search} from 'lucide-react';

interface ImagesTopBarProps {
    searchQuery: string;
    setSearchQuery: (searchQuery: string) => void;
}

function ImagesTopBar({ searchQuery, setSearchQuery }: ImagesTopBarProps) {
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

export default ImagesTopBar;