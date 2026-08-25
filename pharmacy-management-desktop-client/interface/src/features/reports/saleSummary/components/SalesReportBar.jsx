import { useState } from "react";
import { Dropdown } from "primereact/dropdown";
import { Calendar } from "primereact/calendar";
import { Button } from "primereact/button";

const normalize = (d) => {
    if (!d) return d;
    const copy = new Date(d);
    copy.setSeconds(0, 0);
    return copy;
};

export const SalesReportBar = ({ users = [], onRun, onClear, isRunning = false }) => {
    const [createdBy, setCreatedBy] = useState(null);
    const today = new Date();
    const past15 = new Date();
    past15.setDate(today.getDate() - 15);
    const [range, setRange] = useState([past15, today]);

    const run = () => {
        const [rawStart, rawEnd] = Array.isArray(range) ? range : [null, null];
        onRun?.({
            createdBy: createdBy || undefined,
            startDate: normalize(rawStart)?.toISOString(),
            endDate: normalize(rawEnd)?.toISOString(),
        });
    };

    const clear = () => {
        setCreatedBy(null);
        setRange(null);
        onClear?.();
    };

    return (
        <div className="rounded-xl border border-blue-100 bg-blue-50 p-4">
            <div className="flex flex-col md:flex-row gap-3 items-start md:items-center">
                <div className="flex items-center gap-1.5 text-xs font-bold text-blue-500 uppercase tracking-wider">
                    <i className="pi pi-filter" />
                    Filters
                </div>

                <Dropdown
                    value={createdBy}
                    options={users}
                    onChange={(e) => setCreatedBy(e.value)}
                    placeholder="All Staff"
                    className="w-52"
                    showClear
                    filter
                />

                <Calendar
                    value={range}
                    onChange={(e) => setRange(e.value)}
                    selectionMode="range"
                    showTime
                    hourFormat="12"
                    showIcon
                    placeholder="Select date & time range"
                    className="w-80"
                    stepMinute={1}
                />

                <div className="flex gap-2 md:ml-auto">
                    <Button label="Run Report" icon="pi pi-chart-bar" onClick={run} loading={isRunning} />
                    <Button label="Clear" icon="pi pi-times" outlined severity="secondary" onClick={clear} disabled={isRunning} />
                </div>
            </div>
        </div>
    );
};
