import { useState, useEffect, useContext, useMemo } from 'react'; // Import useMemo
import { DataTable } from 'primereact/datatable';
import { Column } from 'primereact/column';
import { InputNumber } from 'primereact/inputnumber';
import { InputText } from 'primereact/inputtext';
import { Calendar } from 'primereact/calendar';
import { Button } from 'primereact/button';
import { Dropdown } from 'primereact/dropdown';
import { Card } from 'primereact/card';
import { Checkbox } from 'primereact/checkbox';
import { Tag } from 'primereact/tag';
import { ProgressBar } from 'primereact/progressbar';
import { Dialog } from 'primereact/dialog';
import { Divider } from 'primereact/divider';
import { ScrollPanel } from 'primereact/scrollpanel';
import { Message } from 'primereact/message';
import { IconField } from 'primereact/iconfield';
import { InputIcon } from 'primereact/inputicon';
import { useProduct } from '@/features/products/hooks/useProduct';
import { useStock } from '../../hooks/useStock';
import { useDistributor } from '../../../distributor/hooks/useDistributor';
import { GlobalToastContext } from '@/providers/GlobalToastProvider';

export const BulkStockUpdate = ({ userPermissions, userRole, isAdmin }) => {
    const { showGlobalToast } = useContext(GlobalToastContext);
    const { getAllDistributors } = useDistributor();
    const { getAllProducts } = useProduct();
    const { processBulkStockCreation, isProcessing, progress, progressStatus } = useStock();

    // State management
    const [distributors, setDistributors] = useState([]);
    const [selectedDistributor, setSelectedDistributor] = useState(null);
    const [products, setProducts] = useState([]);
    const [stockItems, setStockItems] = useState([]);
    const [isLoadingProducts, setIsLoadingProducts] = useState(false);

    // Bulk operations state
    const [reason, setReason] = useState('');
    // Remove selectAll from direct state, it will be derived
    // const [selectAll, setSelectAll] = useState(false);

    // Progress dialog state
    const [progressDialogVisible, setProgressDialogVisible] = useState(false);
    const [progressDetails, setProgressDetails] = useState(null);
    const [updateResults, setUpdateResults] = useState(null);
    const [resultsDialogVisible, setResultsDialogVisible] = useState(false);
    const [globalFilter, setGlobalFilter] = useState('');
    const [invoiceId, setInvoiceId] = useState('');
    const [totalInvoiceAmount, setTotalInvoiceAmount] = useState(0);
    const [paidAmount, setPaidAmount] = useState(0);

    // Permission checks
    const canEdit = isAdmin || userPermissions?.stock?.edit;

    useEffect(() => {
        loadDistributors();
    }, []);

    useEffect(() => {
        if (selectedDistributor) {
            loadProducts();
        } else {
            setStockItems([]); // Clear stock items if no distributor is selected
            setProducts([]);
        }
    }, [selectedDistributor]);


    const loadDistributors = async () => {
        try {
            const response = await getAllDistributors(0, 1000, 'title', 1, '');
            setDistributors(response?.distributors || []);
        } catch (error) {
            console.error('Error loading distributors:', error);
            showGlobalToast({
                severity: 'error',
                summary: 'Error',
                detail: 'Failed to load distributors',
            });
        }
    };

    const loadProducts = async () => {
        try {
            setIsLoadingProducts(true);
            const response = await getAllProducts(0, 1000, 'name', 1, '');
            const allProducts = response?.products || [];

            // Initialize stock items with all products
            const initializedItems = allProducts.map(product => ({
                _id: `temp_${product._id}_${Date.now()}`,
                product_id: product._id,
                distributor_id: selectedDistributor._id,

                // Product info for display
                product: {
                    _id: product._id,
                    name: product.name || 'Unknown Product',
                    formula: product.formula || '',
                    category: product.category || null,
                    packing: product.packing || 0,
                },

                // Distributor info for display
                distributor: {
                    _id: selectedDistributor._id,
                    title: selectedDistributor.title || '',
                },

                // Editable fields
                newRegularStock: 0,
                newBonusStock: 0,
                newTotalStock: 0,
                newRetailPrice: 0,
                newTradePrice: 0,
                newPurchasePrice: 0,
                newStockWarning: 0,
                newExpiryDate: null, // Initialize with null or a more appropriate default if needed
                newBatchNumber: '',
                newBarcode: '',
                newQrCode: '',
                newDecreaseSalePercent: 0,
                newWithHoldingTax: 0,

                // UI flags
                isSelected: false, // Ensure this is initialized to false
                hasChanges: false,
            }));

            setStockItems(initializedItems);
            setProducts(allProducts);
        } catch (error) {
            console.error('Error loading products:', error);
            showGlobalToast({
                severity: 'error',
                summary: 'Error',
                detail: 'Failed to load products',
            });
        } finally {
            setIsLoadingProducts(false);
        }
    };

    const onDistributorChange = (e) => {
        const distributor = e.value;
        setSelectedDistributor(distributor);
        // The useEffect will handle clearing stockItems if distributor is null
    };

    const onStockChange = (value, field, rowIndex) => {
        setStockItems(prevItems => {
            const updatedItems = [...prevItems];
            const item = { ...updatedItems[rowIndex] };

            // Update the edited field
            item[field] = value;

            // Recalculate total stock
            item.newTotalStock = Number(item.newRegularStock || 0) + Number(item.newBonusStock || 0);

            // Calculate trade price
            const retailPrice = Number(item.newRetailPrice || 0);
            const decreasePercent = Number(item.newDecreaseSalePercent || 0);
            item.newTradePrice = retailPrice * (1 - decreasePercent / 100);

            // Calculate purchase price
            const regularStock = Number(item.newRegularStock || 0);
            const bonusStock = Number(item.newBonusStock || 0);
            const totalStock = regularStock + bonusStock;
            const withHoldingTax = Number(item.newWithHoldingTax || 0);

            if (regularStock > 0) {
                const totalPaid = item.newTradePrice * regularStock;
                const purchasePrice = totalPaid / totalStock;
                item.newPurchasePrice = purchasePrice * (1 + withHoldingTax / 100);
            } else {
                item.newPurchasePrice = 0; // Reset if no regular stock
            }

            // Mark as changed if any stock is added (regular or bonus)
            item.hasChanges = item.newTotalStock > 0;

            updatedItems[rowIndex] = item;

            // Recalculate total invoice amount (if item is selected)
            const newTotal = updatedItems
                .filter(i => i.isSelected)
                .reduce((sum, i) => sum + (Number(i.newTradePrice || 0) * Number(i.newRegularStock || 0)), 0);
            setTotalInvoiceAmount(newTotal);

            return updatedItems;
        });
    };

    const onRowEditComplete = (e) => {
        let _items = [...stockItems];
        let { newData, index } = e;

        // Recalc total stock
        newData.newTotalStock = Number(newData.newRegularStock || 0) + Number(newData.newBonusStock || 0);

        // Calculate trade price
        const retailPrice = Number(newData.newRetailPrice || 0);
        const decreasePercent = Number(newData.newDecreaseSalePercent || 0);
        newData.newTradePrice = retailPrice * (1 - decreasePercent / 100);

        // Calculate purchase price
        const regularStock = Number(newData.newRegularStock || 0);
        const bonusStock = Number(newData.newBonusStock || 0);
        const totalStock = regularStock + bonusStock;
        const withHoldingTax = Number(newData.newWithHoldingTax || 0);

        if (regularStock > 0) {
            const totalPaid = newData.newTradePrice * regularStock;
            const purchasePrice = totalPaid / totalStock;
            newData.newPurchasePrice = purchasePrice * (1 + withHoldingTax / 100);
        } else {
            newData.newPurchasePrice = 0; // Reset if no regular stock
        }

        newData.hasChanges = newData.newTotalStock > 0;

        _items[index] = newData;
        setStockItems(_items);

        // Recalculate total invoice amount
        const newTotal = _items
            .filter(i => i.isSelected)
            .reduce((sum, i) => sum + (Number(i.newTradePrice || 0) * Number(i.newRegularStock || 0)), 0);
        setTotalInvoiceAmount(newTotal);
    };

    // Cell editor components
    const numberCellEditor = (options, field) => {
        return (
            <InputNumber
                value={options.value}
                onValueChange={(e) => {
                    options.editorCallback(e.value);
                    // No need to check field explicitly here, onStockChange handles all relevant recalculations
                    onStockChange(e.value, field, options.rowIndex);
                }}
                mode="decimal"
                minFractionDigits={0}
                maxFractionDigits={2}
                min={0}
                onKeyDown={(e) => e.stopPropagation()}
                className="w-full"
            />
        );
    };

    const priceCellEditor = (options) => { // This editor is not being used in your current Column definitions
        return (
            <InputNumber
                value={options.value}
                onValueChange={(e) => options.editorCallback(e.value)}
                mode="currency"
                currency="PKR"
                locale="en-PK"
                min={0}
                onKeyDown={(e) => e.stopPropagation()}
                className="w-full"
            />
        );
    };

    const dateCellEditor = (options) => {
        return (
            <Calendar
                value={options.value ? new Date(options.value) : null}
                onChange={(e) => options.editorCallback(e.value ? e.value.toISOString().split('T')[0] : '')}
                dateFormat="yy-mm-dd"
                onKeyDown={(e) => e.stopPropagation()}
                className="w-full"
                showIcon
            />
        );
    };

    // Derived state for selectAll, using useMemo for optimization
    const isAllSelected = useMemo(() => {
        if (!stockItems || stockItems.length === 0) {
            return false;
        }
        return stockItems.every(item => item.isSelected);
    }, [stockItems]);

    // Column body templates
    const selectionBodyTemplate = (rowData, options) => {
        return (
            <Checkbox
                checked={rowData.isSelected || false}
                onChange={(e) => {
                    setStockItems(prevItems => {
                        const updatedItems = [...prevItems];
                        updatedItems[options.rowIndex] = {
                            ...updatedItems[options.rowIndex],
                            isSelected: e.checked
                        };

                        // Recalculate total
                        const newTotal = updatedItems
                            .filter(i => i.isSelected)
                            .reduce((sum, i) => sum + (Number(i.newTradePrice || 0) * Number(i.newRegularStock || 0)), 0);
                        setTotalInvoiceAmount(newTotal);

                        return updatedItems;
                    });
                }}
            />
        );
    };

    const productBodyTemplate = (rowData) => (
        <div>
            <div className="font-semibold text-sm">
                {rowData.product?.name || 'Unknown Product'}
            </div>
            {rowData.product?.formula && (
                <small className="text-muted-color">{rowData.product.formula}</small>
            )}
            <div className="mt-1 flex gap-2">
                {rowData.product?.category?.name && (
                    <Tag value={rowData.product.category.name} severity="info" className="text-xs" />
                )}
                {rowData.newBatchNumber && (
                    <Tag value={`Batch: ${rowData.newBatchNumber}`} severity="success" className="text-xs" />
                )}
            </div>
        </div>
    );

    const priceBodyTemplate = (field) => (rowData) => {
        const value = rowData[field] || 0;
        return new Intl.NumberFormat('en-PK', {
            style: 'currency',
            currency: 'PKR',
        }).format(value);
    };

    const dateBodyTemplate = (rowData) => {
        if (!rowData.newExpiryDate) return 'Not Set';

        const date = new Date(rowData.newExpiryDate);
        const formattedDate = new Intl.DateTimeFormat('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
        }).format(date);

        return <span className="text-sm">{formattedDate}</span>;
    };

    const statusBodyTemplate = (rowData) => {
        if (rowData.isSelected && rowData.hasChanges) {
            return <Tag severity="success" value="Ready" icon="pi pi-check" />;
        }
        if (rowData.isSelected) {
            return <Tag severity="warning" value="Selected" icon="pi pi-exclamation-triangle" />;
        }
        return <Tag severity="secondary" value="Not Selected" />;
    };

    // Bulk actions
    const handleSelectAll = (checked) => {
        setStockItems(prevItems => {
            const updatedItems = prevItems.map(item => ({
                ...item,
                isSelected: checked
            }));

            // Recalculate total based on updated items
            const newTotal = updatedItems
                .filter(i => i.isSelected)
                .reduce((sum, i) => sum + (Number(i.newTradePrice || 0) * Number(i.newRegularStock || 0)), 0);
            setTotalInvoiceAmount(newTotal);

            return updatedItems;
        });
    };

    // Process bulk update
    const processBulkUpdate = async () => {
        if (!selectedDistributor) {
            showGlobalToast({
                severity: 'warn',
                summary: 'No Distributor',
                detail: 'Please select a distributor first',
            });
            return;
        }

        if (!invoiceId.trim()) {
            showGlobalToast({
                severity: 'warn',
                summary: 'Invoice ID Required',
                detail: 'Please provide an invoice ID',
            });
            return;
        }

        const itemsToCreate = stockItems.filter(item => item.isSelected && item.hasChanges);

        if (itemsToCreate.length === 0) {
            showGlobalToast({
                severity: 'warn',
                summary: 'No Items',
                detail: 'No items selected with stock data',
            });
            return;
        }

        if (!reason.trim()) {
            showGlobalToast({
                severity: 'warn',
                summary: 'Reason Required',
                detail: 'Please provide a reason for this bulk purchase',
            });
            return;
        }

        try {
            setProgressDialogVisible(true);
            setProgressDetails(null);

            const stockCreationData = itemsToCreate.map(item => ({
                product_id: item.product_id,
                regularStock: item.newRegularStock,
                bonusStock: item.newBonusStock,
                totalStock: item.newTotalStock,
                retailPrice: item.newRetailPrice,
                tradePrice: item.newTradePrice,
                purchasePrice: item.newPurchasePrice,
                stockWarning: item.newStockWarning,
                expiryDate: item.newExpiryDate,
                batchNumber: item.newBatchNumber,
                barcode: item.newBarcode || `BAR_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
                qrCode: item.newQrCode || `QR_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
                decreaseSalePercent: item.newDecreaseSalePercent,
                withHoldingTax: item.newWithHoldingTax,
            }));

            const response = await processBulkStockCreation(
                selectedDistributor._id,
                stockCreationData,
                invoiceId,
                totalInvoiceAmount,
                paidAmount,
                reason,
                (progressInfo) => {
                    setProgressDetails(progressInfo);
                }
            );

            setUpdateResults(response.results);
            setProgressDialogVisible(false);
            setResultsDialogVisible(true);

            if (response.results.successful > 0) {
                // Reset form fields and state after successful creation
                setInvoiceId('');
                setTotalInvoiceAmount(0);
                setPaidAmount(0);
                setReason('');
                setSelectedDistributor(null); // This will trigger useEffect to clear stockItems
                // setStockItems([]); // No need to clear here if useEffect handles it
                // setProducts([]);   // No need to clear here if useEffect handles it
                showGlobalToast({
                    severity: 'success',
                    summary: 'Creation Complete',
                    detail: `Successfully created ${response.results.successful} stock items`,
                });
            }

        } catch (error) {
            setProgressDialogVisible(false);
            console.error('Error processing bulk creation:', error);
            showGlobalToast({
                severity: 'error',
                summary: 'Creation Failed',
                detail: error?.response?.data?.message || 'Failed to process bulk creation',
            });
        }
    };

    // Summary calculations
    const selectedCount = stockItems.filter(item => item.isSelected).length;
    const readyCount = stockItems.filter(item => item.hasChanges && item.isSelected).length;

    const renderHeader = () => (
        <div className="flex justify-between items-center">
            <div className="flex items-center gap-3">
                <span className="text-xl font-semibold">Bulk Stock Creation</span>
                {selectedDistributor && (
                    <Tag value={`${selectedCount} selected, ${readyCount} ready`} severity="info" />
                )}
            </div>

            <div className="flex gap-2 items-center">
                <IconField iconPosition="left">
                    <InputIcon className="pi pi-search" />
                    <InputText
                        type="search"
                        value={globalFilter}
                        onChange={(e) => setGlobalFilter(e.target.value)}
                        placeholder="Search products..."
                        className="p-inputtext-sm"
                    />
                </IconField>

                <Button
                    label="Create Stock"
                    icon="pi pi-save"
                    severity="success"
                    onClick={processBulkUpdate}
                    disabled={!canEdit || readyCount === 0}
                    loading={isProcessing}
                    size="small"
                />
            </div>
        </div>
    );

    return (
        <div className="card">
            <Card className="mb-4">
                <div className="grid grid-cols-12 gap-4">
                    {/* Invoice ID */}
                    <div className="col-span-3">
                        <label htmlFor="invoiceId" className="block text-900 font-medium mb-2">
                            Invoice ID <span className="text-red-500">*</span>
                        </label>
                        <InputText
                            id="invoiceId"
                            value={invoiceId}
                            onChange={(e) => setInvoiceId(e.target.value)}
                            placeholder="Enter invoice ID..."
                            className="w-full"
                            required
                        />
                    </div>

                    {/* Distributor */}
                    <div className="col-span-3">
                        <label htmlFor="distributor" className="block text-900 font-medium mb-2">
                            Select Distributor <span className="text-red-500">*</span>
                        </label>
                        <Dropdown
                            id="distributor"
                            value={selectedDistributor}
                            onChange={onDistributorChange}
                            options={distributors}
                            optionLabel="title"
                            placeholder="Choose a distributor..."
                            filter
                            className="w-full"
                            loading={isLoadingProducts}
                        />
                    </div>

                    {/* Total Invoice Amount */}
                    <div className="col-span-3">
                        <label htmlFor="totalAmount" className="block text-900 font-medium mb-2">
                            Total Invoice Amount
                        </label>
                        <InputNumber
                            id="totalAmount"
                            value={totalInvoiceAmount}
                            className="w-full"
                            mode="currency"
                            currency="PKR"
                            locale="en-PK"
                            disabled
                        />
                    </div>

                    {/* Paid Amount */}
                    <div className="col-span-3">
                        <label htmlFor="paidAmount" className="block text-900 font-medium mb-2">
                            Amount Paid <span className="text-red-500">*</span>
                        </label>
                        <InputNumber
                            id="paidAmount"
                            value={paidAmount}
                            onValueChange={(e) => setPaidAmount(e.value)}
                            className="w-full"
                            mode="currency"
                            currency="PKR"
                            locale="en-PK"
                            min={0}
                            placeholder="Enter paid amount..."
                        />
                    </div>
                </div>

                {/* Purchase Reason */}
                <div className="mt-3">
                    <label htmlFor="reason" className="block text-900 font-medium mb-2">
                        Purchase Reason <span className="text-red-500">*</span>
                    </label>
                    <InputText
                        id="reason"
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        placeholder="Enter reason for bulk purchase..."
                        className="w-full"
                    />
                </div>
            </Card>

            {/* Main DataTable */}
            {selectedDistributor && stockItems.length > 0 && (
                <DataTable
                    value={stockItems}
                    editMode="row"
                    dataKey="_id"
                    header={renderHeader()}
                    showGridlines
                    stripedRows
                    size="small"
                    scrollable
                    scrollHeight="60vh"
                    virtualScrollerOptions={{ itemSize: 50 }}
                    className="mt-3"
                    onRowEditComplete={onRowEditComplete}
                    globalFilter={globalFilter}
                    filters={{ global: { value: globalFilter, matchMode: 'contains' } }}
                    loading={isLoadingProducts}
                >
                    {/* Checkbox Selection */}
                    <Column
                        body={selectionBodyTemplate}
                        header={
                            <Checkbox
                                checked={isAllSelected} // Use the derived state here
                                onChange={(e) => handleSelectAll(e.checked)}
                            />
                        }
                        style={{ width: '50px' }}
                        frozen
                    />

                    {/* Row Number */}
                    <Column
                        body={(rowData, options) => options.rowIndex + 1}
                        header="No."
                        style={{ width: '60px' }}
                        frozen
                    />

                    {/* Product Info */}
                    <Column
                        field="product.name"
                        body={productBodyTemplate}
                        header="Product"
                        style={{ minWidth: '250px' }}
                        frozen
                    />

                    {/* Batch Number */}
                    <Column
                        field="newBatchNumber"
                        header="Batch Number"
                        editor={(options) => (
                            <InputText
                                value={options.value}
                                onChange={(e) => options.editorCallback(e.target.value)}
                                className="w-full"
                            />
                        )}
                        style={{ width: '150px' }}
                    />

                    {/* Regular Stock */}
                    <Column
                        field="newRegularStock"
                        header="Regular Stock"
                        editor={(options) => numberCellEditor(options, 'newRegularStock')}
                        style={{ width: '130px' }}
                    />

                    {/* Bonus Stock */}
                    <Column
                        field="newBonusStock"
                        header="Bonus Stock"
                        editor={(options) => numberCellEditor(options, 'newBonusStock')}
                        style={{ width: '130px' }}
                    />

                    {/* Total Stock */}
                    <Column
                        field="newTotalStock"
                        header="Total Stock"
                        body={(rowData) => rowData.newTotalStock}
                        style={{ width: '120px' }}
                    />

                    {/* Retail Price */}
                    <Column
                        field="newRetailPrice"
                        body={priceBodyTemplate('newRetailPrice')}
                        header="Retail Price"
                        editor={(options) => numberCellEditor(options, 'newRetailPrice')}
                        style={{ width: '130px' }}
                    />

                    {/* Discount % */}
                    <Column
                        field="newDecreaseSalePercent"
                        header="Discount %"
                        editor={(options) => numberCellEditor(options, 'newDecreaseSalePercent')}
                        style={{ width: '110px' }}
                    />

                    {/* Trade Price */}
                    <Column
                        field="newTradePrice"
                        body={priceBodyTemplate('newTradePrice')}
                        header="Trade Price"
                        style={{ width: '130px' }}
                    />

                    {/* WHT % */}
                    <Column
                        field="newWithHoldingTax"
                        header="WHT %"
                        editor={(options) => numberCellEditor(options, 'newWithHoldingTax')}
                        style={{ width: '100px' }}
                    />

                    {/* Purchase Price */}
                    <Column
                        field="newPurchasePrice"
                        body={priceBodyTemplate('newPurchasePrice')}
                        header="Purchase Price"
                        style={{ width: '140px' }}
                    />

                    {/* Warning Level */}
                    <Column
                        field="newStockWarning"
                        header="Warning Level"
                        editor={(options) => numberCellEditor(options, 'newStockWarning')}
                        style={{ width: '130px' }}
                    />

                    {/* Expiry Date */}
                    <Column
                        field="newExpiryDate"
                        body={dateBodyTemplate}
                        header="Expiry Date"
                        editor={(options) => dateCellEditor(options)}
                        style={{ width: '140px' }}
                    />

                    {/* Status */}
                    <Column
                        body={statusBodyTemplate}
                        header="Status"
                        style={{ width: '130px' }}
                        frozen
                        alignFrozen="right"
                    />

                    {/* Edit Button */}
                    <Column
                        rowEditor
                        headerStyle={{ width: '10rem' }}
                        bodyStyle={{ textAlign: 'center' }}
                    />
                </DataTable>
            )}

            {/* Empty States */}
            {!selectedDistributor && (
                <div className="text-center py-8">
                    <i className="pi pi-warehouse text-6xl text-muted-color"></i>
                    <h3 className="mt-4 text-900">Select a Distributor</h3>
                    <p className="text-muted-color">Choose a distributor to start adding stock items</p>
                </div>
            )}

            {selectedDistributor && stockItems.length === 0 && !isLoadingProducts && (
                <div className="text-center py-8">
                    <i className="pi pi-inbox text-6xl text-muted-color"></i>
                    <h3 className="mt-4 text-900">No Products Available</h3>
                    <p className="text-muted-color">There are no products to add</p>
                </div>
            )}

            {/* Progress Dialog */}
            <Dialog
                header="Processing Bulk Creation"
                visible={progressDialogVisible}
                style={{ width: '450px' }}
                modal
                closable={false}
            >
                <div className="text-center">
                    <div className="mb-3">
                        <i className="pi pi-spin pi-spinner text-4xl text-blue-500"></i>
                    </div>
                    <div className="mb-4">
                        <h4>Creating Stock Items...</h4>
                        <p className="text-muted-color mt-2">
                            {progressStatus || 'Please wait while we process your creation'}
                        </p>
                    </div>
                    <ProgressBar
                        value={progress || 0}
                        className="mb-3"
                    />
                    {progressDetails && (
                        <div className="text-left">
                            <Message
                                severity="info"
                                text={progressDetails.message}
                                className="w-full"
                            />
                        </div>
                    )}
                </div>
            </Dialog>

            {/* Results Dialog */}
            <Dialog
                header="Bulk Creation Results"
                visible={resultsDialogVisible}
                style={{ width: '600px' }}
                modal
                onHide={() => setResultsDialogVisible(false)}
                footer={
                    <div>
                        <Button
                            label="Close"
                            icon="pi pi-check"
                            onClick={() => setResultsDialogVisible(false)}
                            autoFocus
                        />
                    </div>
                }
            >
                {updateResults && (
                    <div>
                        <div className="grid mb-4">
                            <div className="col-4 text-center">
                                <div className="text-2xl font-bold text-green-500">{updateResults.successful}</div>
                                <div className="text-sm text-muted-color">Successful</div>
                            </div>
                            <div className="col-4 text-center">
                                <div className="text-2xl font-bold text-red-500">{updateResults.failed}</div>
                                <div className="text-sm text-muted-color">Failed</div>
                            </div>
                            <div className="col-4 text-center">
                                <div className="text-2xl font-bold text-blue-500">{updateResults.total}</div>
                                <div className="text-sm text-muted-color">Total</div>
                            </div>
                        </div>

                        <Divider />

                        {updateResults.summary && (
                            <div className="mb-3">
                                <h5>Summary</h5>
                                <p><strong>Distributor:</strong> {updateResults.summary.distributorName}</p>
                                <p><strong>Invoice ID:</strong> {updateResults.summary.invoiceId}</p>
                                <p><strong>Success Rate:</strong> {updateResults.summary.successRate}%</p>
                            </div>
                        )}

                        {updateResults.errors && updateResults.errors.length > 0 && (
                            <div>
                                <h5 className="text-red-500">Errors</h5>
                                <ScrollPanel style={{ width: '100%', height: '200px' }}>
                                    {updateResults.errors.map((error, index) => (
                                        <Message
                                            key={index}
                                            severity="error"
                                            text={`Product ID ${error.productId}: ${error.error}`}
                                            className="w-full mb-2"
                                        />
                                    ))}
                                </ScrollPanel>
                            </div>
                        )}
                    </div>
                )}
            </Dialog>
        </div>
    );
};