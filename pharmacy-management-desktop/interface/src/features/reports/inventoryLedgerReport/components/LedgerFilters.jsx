import { Button } from "primereact/button";
import { InputText } from "primereact/inputtext";
import { Calendar } from "primereact/calendar";
import { Dropdown } from "primereact/dropdown";
import { IconField } from "primereact/iconfield";
import { InputIcon } from "primereact/inputicon";

export default function LedgerFilters({
    search, setSearch,
    staff, setStaff,
    distributor, setDistributor, distributorOptions,
    dateRange, setDateRange,
    category, setCategory,
    company, setCompany,
    product, setProduct, productOptions,
    staffOptions = [],
    categoryOptions = [],
    isLoading,
    onApply,
    onReset,
}) {
    return (
        <div className="grid grid-cols-12 gap-3">
            <div className="col-span-2">
                <label className="block text-900 font-medium mb-2">Search</label>
                <IconField iconPosition="left">
                    <InputIcon className="pi pi-search" />
                    <InputText
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Product, formula, batch, category, distributor"
                        className="w-full"
                    />
                </IconField>
            </div>
            
            {/* Product DropDown */}
            <div className="col-span-2">
                <label className="block text-900 font-medium mb-2">Product</label>
                <Dropdown
                    value={product}
                    onChange={(e) => setProduct(e.value || "")}
                    options={productOptions}
                    optionLabel="label"
                    optionValue="value"
                    placeholder="All Products"
                    filter
                    showClear
                    className="w-full"
                    emptyFilterMessage="No products found"
                />
            </div>

            <div className="col-span-2">
                <label className="block text-900 font-medium mb-2">Distributor</label>
                <Dropdown
                    value={distributor}
                    onChange={(e) => setDistributor(e.value)}
                    options={distributorOptions}
                    optionLabel="title"
                    placeholder="All Distributors"
                    filter
                    showClear
                    className="w-full"
                />
            </div>

            {/*  Staff dropdown */}
            <div className="col-span-2">
                <label className="block text-900 font-medium mb-2">Staff</label>
                <Dropdown
                    value={staff}
                    onChange={(e) => setStaff(e.value || "")}
                    options={staffOptions}
                    optionLabel="label"
                    optionValue="value"
                    placeholder="All Staff"
                    filter
                    showClear
                    className="w-full"
                />
            </div>

            {/*  Category dropdown */}
            <div className="col-span-2">
                <label className="block text-900 font-medium mb-2">Category</label>
                <Dropdown
                    value={category}
                    onChange={(e) => setCategory(e.value || "")}
                    options={categoryOptions}
                    optionLabel="label"
                    optionValue="value"
                    placeholder="All Categories"
                    filter
                    showClear
                    className="w-full"
                />
            </div>

            <div className="col-span-2">
                <label className="block text-900 font-medium mb-2">Company</label>
                <InputText
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    placeholder="Company (exact match)"
                    className="w-full"
                />
            </div>

            <div className="col-span-2">
                <label className="block text-900 font-medium mb-2">Date Range</label>
                <Calendar
                    selectionMode="range"
                    value={[dateRange.startDate, dateRange.endDate]}
                    onChange={(e) => {
                        const [start, end] = e.value || [];
                        setDateRange({ startDate: start || null, endDate: end || null });
                    }}
                    readOnlyInput
                    className="w-full"
                    dateFormat="yy-mm-dd"
                    showIcon
                />
            </div>

            <div className="col-span-12 flex justify-end gap-2">
                <Button
                    label="Reset"
                    icon="pi pi-times"
                    outlined
                    severity="secondary"
                    onClick={onReset}
                    disabled={isLoading}
                />
                <Button
                    label="Apply Filters"
                    icon="pi pi-filter"
                    onClick={onApply}
                    loading={isLoading}
                />
            </div>
        </div>
    );
}
