import React from "react";
import {SearchField} from "../ui";

function VolumesTopBar({searchQuery, setSearchQuery}: {
    searchQuery: string,
    setSearchQuery: (query: string) => void
}) {
    return (
        <div className="w-full">
            <SearchField
                value={searchQuery}
                onChange={setSearchQuery}
                placeholder="Search volumes"
                ariaLabel="Search volumes"
            />
        </div>
    );
}

export default VolumesTopBar;
