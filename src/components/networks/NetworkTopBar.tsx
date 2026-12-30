import React from 'react';
import {SearchField} from '../ui';

interface NetworkTopBarProps {
    searchQuery: string;
    setSearchQuery: (query: string) => void;
}

function NetworkTopBar({ searchQuery, setSearchQuery }: NetworkTopBarProps) {
    return (
        <div className="w-full">
            <SearchField
                value={searchQuery}
                onChange={setSearchQuery}
                placeholder="Search networks"
                ariaLabel="Search networks"
            />
        </div>
    );
}

export default NetworkTopBar;
