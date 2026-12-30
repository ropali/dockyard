import {Container} from "lucide-react";
import React, {useEffect, useState} from "react";
import {invoke} from "@tauri-apps/api/core";

export default function Version(): JSX.Element {

    const [version, setVersion] = useState<string>("")

    useEffect(() => {
        invoke<string>('get_version').then((res) => {
            // @ts-ignore
            setVersion(`Version ${res["Version"]}`);
        });
    }, []);

    return (
        <form action="#" className="border-t border-base-300">
            <button
                type="submit"
                className="group relative flex w-full justify-center rounded-lg px-2 py-1.5 text-sm text-gray-500  hover:text-gray-700 tooltip tooltip-right"
                data-tip={`Online - ${version}`}
            >
                <Container className="size-6 opacity-75 mt-2 mb-2 text-[#197534]"/>
            </button>
        </form>
    )
}