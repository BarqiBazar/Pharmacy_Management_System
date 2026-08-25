import { useState, useEffect, useContext } from 'react';
import { DataTable } from 'primereact/datatable';
import { Column } from 'primereact/column';
import { Card } from 'primereact/card';
import { Tag } from 'primereact/tag';
import { Button } from 'primereact/button';
import { Dialog } from 'primereact/dialog';
import { InputNumber } from 'primereact/inputnumber';
import { Divider } from 'primereact/divider';
import { InputText } from 'primereact/inputtext';
import { IconField } from 'primereact/iconfield';
import { InputIcon } from 'primereact/inputicon';
import { Dropdown } from 'primereact/dropdown';
import { useStock } from '../../stock/hooks/useStock';
import { useDistributor } from '../hooks/useDistributor';
import { GlobalToastContext } from '@/providers/GlobalToastProvider';

export const InvoiceBasedProducts = ({ distributorId, visible, onHide }) => {
    const { showGlobalToast } = useContext(GlobalToastContext);
    const { getByDistributorId } = useStock();
    const { payDistributor, getAllDistributors } = useDistributor();

    const [stockByInvoice, setStockByInvoice] = useState({});
    const [distributor, setDistributor] = useState(null);
    const [loading, setLoading] = useState(false);
    const [paymentDialogVisible, setPaymentDialogVisible] = useState(false);
    const [selectedInvoice, setSelectedInvoice] = useState(null);
    const [paymentAmount, setPaymentAmount] = useState(0);
    const [processingPayment, setProcessingPayment] = useState(false);

    // New filter states
    const [invoiceFilter, setInvoiceFilter] = useState('all'); // 'all' or 'remaining'
    const [searchQuery, setSearchQuery] = useState('');

    useEffect(() => {
        if (visible && distributorId) {
            loadStockData();
            loadDistributorData();
        }
    }, [visible, distributorId]);

    const loadDistributorData = async () => {
        try {
            const response = await getAllDistributors(0, 1000, 'title', 1, '');
            const dist = response?.distributors?.find(d => d._id === distributorId);
            setDistributor(dist);
        } catch (error) {
            console.error('Error loading distributor:', error);
        }
    };

    const loadStockData = async () => {
        try {
            setLoading(true);
            const response = await getByDistributorId(distributorId, 0, 1000, 'product.name', 1, '');
            const stocks = response?.stock || [];

            // Group stocks by invoice ID
            const grouped = stocks.reduce((acc, stock) => {
                const invoiceId = stock.invoiceId || 'NO_INVOICE';
                if (!acc[invoiceId]) {
                    acc[invoiceId] = [];
                }
                acc[invoiceId].push(stock);
                return acc;
            }, {});

            setStockByInvoice(grouped);
        } catch (error) {
            console.error('Error loading stock:', error);
            showGlobalToast({
                severity: 'error',
                summary: 'Error',
                detail: 'Failed to load stock items',
            });
        } finally {
            setLoading(false);
        }
    };

    const getInvoiceDetails = (invoiceId) => {
        const ledgerEntry = distributor?.ledger?.find(entry => entry.invoiceId === invoiceId);
        return ledgerEntry || null;
    };

    // Get filtered and sorted invoices
    const getFilteredInvoices = () => {
        let invoices = Object.entries(stockByInvoice);

        // Apply search filter
        if (searchQuery.trim()) {
            const query = searchQuery.toLowerCase().trim();
            invoices = invoices.filter(([invoiceId]) =>
                invoiceId.toLowerCase().includes(query)
            );
        }

        // Apply remaining filter
        if (invoiceFilter === 'remaining') {
            invoices = invoices.filter(([invoiceId]) => {
                const details = getInvoiceDetails(invoiceId);
                return details && (details.remainingAmount > 0);
            });
        }

        // Sort by creation date (newest first)
        invoices.sort(([invoiceIdA], [invoiceIdB]) => {
            const detailsA = getInvoiceDetails(invoiceIdA);
            const detailsB = getInvoiceDetails(invoiceIdB);

            // NO_INVOICE goes to the end
            if (invoiceIdA === 'NO_INVOICE') return 1;
            if (invoiceIdB === 'NO_INVOICE') return -1;

            const dateA = detailsA?.createdAt ? new Date(detailsA.createdAt) : new Date(0);
            const dateB = detailsB?.createdAt ? new Date(detailsB.createdAt) : new Date(0);

            return dateB - dateA; // Newest first
        });

        return invoices;
    };

    const handlePayment = (invoiceId) => {
        const invoiceDetails = getInvoiceDetails(invoiceId);
        if (!invoiceDetails) {
            showGlobalToast({
                severity: 'error',
                summary: 'Error',
                detail: 'Invoice details not found',
            });
            return;
        }
        setSelectedInvoice({ invoiceId, ...invoiceDetails });
        setPaymentAmount(0);
        setPaymentDialogVisible(true);
    };

    const processPayment = async () => {
        if (!paymentAmount || paymentAmount <= 0) {
            showGlobalToast({
                severity: 'warn',
                summary: 'Invalid Amount',
                detail: 'Please enter a valid payment amount',
            });
            return;
        }

        if (paymentAmount > selectedInvoice.remainingAmount) {
            showGlobalToast({
                severity: 'warn',
                summary: 'Excess Payment',
                detail: 'Payment amount exceeds remaining balance',
            });
            return;
        }

        try {
            setProcessingPayment(true);
            await payDistributor({
                distributorId: distributorId,
                invoiceId: selectedInvoice.invoiceId,
                amount: paymentAmount,
            });

            showGlobalToast({
                severity: 'success',
                summary: 'Success',
                detail: 'Payment recorded successfully',
            });

            setPaymentDialogVisible(false);
            setSelectedInvoice(null);
            setPaymentAmount(0);

            // Reload data
            await loadDistributorData();
            await loadStockData();
        } catch (error) {
            console.error('Error processing payment:', error);
            showGlobalToast({
                severity: 'error',
                summary: 'Error',
                detail: error?.response?.data?.message || 'Failed to process payment',
            });
        } finally {
            setProcessingPayment(false);
        }
    };

    const priceBodyTemplate = (rowData) => {
        return new Intl.NumberFormat('en-PK', {
            style: 'currency',
            currency: 'PKR',
        }).format(rowData.tradePrice || 0);
    };

    const stockBodyTemplate = (rowData) => {
        return (
            <div className="flex gap-2">
                <Tag value={`Regular: ${rowData.regularStock || 0}`} severity="info" />
                <Tag value={`Bonus: ${rowData.bonusStock || 0}`} severity="success" />
                <Tag value={`Total: ${rowData.totalStock || 0}`} severity="warning" />
            </div>
        );
    };

    const batchBodyTemplate = (rowData) => {
        return (
            <div>
                <div className="font-semibold">{rowData.batchNumber || 'N/A'}</div>
                {rowData.expiryDate && (
                    <small className="text-muted-color">
                        Exp: {new Date(rowData.expiryDate).toLocaleDateString()}
                    </small>
                )}
            </div>
        );
    };

    const formatDateTime = (dateString) => {
        if (!dateString) return 'N/A';
        const date = new Date(dateString);
        return new Intl.DateTimeFormat('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        }).format(date);
    };

    const renderInvoiceCard = (invoiceId, stocks) => {
        const invoiceDetails = getInvoiceDetails(invoiceId);
        const totalProducts = stocks.length;
        const totalStock = stocks.reduce((sum, s) => sum + (s.totalStock || 0), 0);
        const isPaid = invoiceDetails && invoiceDetails.remainingAmount === 0;

        return (
            <Card key={invoiceId} className="mb-4">
                {/* Invoice Header */}
                <div className="flex justify-between items-center mb-3">
                    <div className="flex items-center gap-3">
                        <i className="pi pi-file text-3xl text-primary"></i>
                        <div>
                            <div className="flex items-center gap-2">
                                <h3 className="text-xl font-bold m-0">
                                    {invoiceId === 'NO_INVOICE' ? 'Legacy Items (No Invoice)' : `Invoice: ${invoiceId}`}
                                </h3>
                                {isPaid && (
                                    <Tag value="PAID" severity="success" icon="pi pi-check-circle" />
                                )}
                                {invoiceDetails && invoiceDetails.remainingAmount > 0 && (
                                    <Tag value="PENDING" severity="warning" icon="pi pi-clock" />
                                )}
                            </div>
                            <div className="flex gap-2 mt-1">
                                <Tag value={`${totalProducts} Products`} severity="info" />
                                <Tag value={`${totalStock} Total Stock`} severity="success" />
                                {invoiceDetails?.createdAt && (
                                    <Tag
                                        value={formatDateTime(invoiceDetails.createdAt)}
                                        severity="secondary"
                                        icon="pi pi-calendar"
                                    />
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Invoice Financial Details */}
                    {invoiceDetails && (
                        <div className="text-right">
                            <div className="grid grid-cols-3 gap-4">
                                <div>
                                    <div className="text-sm text-muted-color">Total Amount</div>
                                    <div className="text-lg font-bold text-blue-600">
                                        {new Intl.NumberFormat('en-PK', {
                                            style: 'currency',
                                            currency: 'PKR',
                                        }).format(invoiceDetails.totalAmount || 0)}
                                    </div>
                                </div>
                                <div>
                                    <div className="text-sm text-muted-color">Paid Amount</div>
                                    <div className="text-lg font-bold text-green-600">
                                        {new Intl.NumberFormat('en-PK', {
                                            style: 'currency',
                                            currency: 'PKR',
                                        }).format(invoiceDetails.paidAmount || 0)}
                                    </div>
                                </div>
                                <div>
                                    <div className="text-sm text-muted-color">Remaining</div>
                                    <div className={`text-lg font-bold ${isPaid ? 'text-green-600' : 'text-red-600'}`}>
                                        {new Intl.NumberFormat('en-PK', {
                                            style: 'currency',
                                            currency: 'PKR',
                                        }).format(invoiceDetails.remainingAmount || 0)}
                                    </div>
                                </div>
                            </div>

                            {invoiceDetails.remainingAmount > 0 && (
                                <Button
                                    label="Make Payment"
                                    icon="pi pi-dollar"
                                    severity="success"
                                    size="small"
                                    className="mt-2"
                                    onClick={() => handlePayment(invoiceId)}
                                />
                            )}
                        </div>
                    )}
                </div>

                <Divider />

                {/* Products Table */}
                <DataTable
                    value={stocks}
                    showGridlines
                    size="small"
                    stripedRows
                    emptyMessage="No products found"
                >
                    <Column
                        body={(rowData, options) => options.rowIndex + 1}
                        header="No."
                        style={{ width: '50px' }}
                    />
                    <Column
                        field="product.name"
                        header="Product Name"
                        body={(rowData) => (
                            <div>
                                <div className="font-semibold">{rowData.product?.name || 'Unknown'}</div>
                                {rowData.product?.formula && (
                                    <small className="text-muted-color">{rowData.product.formula}</small>
                                )}
                            </div>
                        )}
                        style={{ minWidth: '200px' }}
                    />
                    <Column
                        header="Batch Info"
                        body={batchBodyTemplate}
                        style={{ width: '150px' }}
                    />
                    <Column
                        header="Stock Details"
                        body={stockBodyTemplate}
                        style={{ width: '300px' }}
                    />
                    <Column
                        field="tradePrice"
                        header="Trade Price"
                        body={priceBodyTemplate}
                        style={{ width: '120px' }}
                    />
                    <Column
                        field="retailPrice"
                        header="Retail Price"
                        body={(rowData) => new Intl.NumberFormat('en-PK', {
                            style: 'currency',
                            currency: 'PKR',
                        }).format(rowData.retailPrice || 0)}
                        style={{ width: '120px' }}
                    />
                    <Column
                        header="Status"
                        body={(rowData) => (
                            <Tag
                                value={rowData.status || 'ACTIVE'}
                                severity={rowData.status === 'ACTIVE' ? 'success' : 'danger'}
                            />
                        )}
                        style={{ width: '100px' }}
                    />
                </DataTable>

                {/* Payment History */}
                {invoiceDetails?.payments && invoiceDetails.payments.length > 0 && (
                    <div className="mt-3">
                        <h5 className="mb-2">Payment History ({invoiceDetails.payments.length} payments)</h5>
                        <div className="grid grid-cols-1 gap-2">
                            {invoiceDetails.payments.map((payment, index) => (
                                <div key={index} className="flex justify-between items-center p-2 border-round surface-border border-1">
                                    <div>
                                        <span className="font-semibold">Payment #{index + 1}</span>
                                        <span className="text-muted-color ml-2">
                                            {formatDateTime(payment.date)}
                                        </span>
                                    </div>
                                    <Tag
                                        value={new Intl.NumberFormat('en-PK', {
                                            style: 'currency',
                                            currency: 'PKR',
                                        }).format(payment.amount || 0)}
                                        severity="success"
                                    />
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* Invoice Reason */}
                {invoiceDetails?.reason && (
                    <div className="mt-3 p-2 bg-blue-50 border-round">
                        <small className="text-muted-color">Reason: </small>
                        <span className="font-semibold">{invoiceDetails.reason}</span>
                    </div>
                )}
            </Card>
        );
    };

    const renderHeader = () => {
        const filterOptions = [
            { label: 'All Invoices', value: 'all' },
            { label: 'Pending Payment', value: 'remaining' }
        ];

        const filteredInvoices = getFilteredInvoices();
        const totalInvoices = filteredInvoices.length;
        const pendingInvoices = filteredInvoices.filter(([invoiceId]) => {
            const details = getInvoiceDetails(invoiceId);
            return details && details.remainingAmount > 0;
        }).length;

        return (
            <div className="mb-4">
                <div className="flex justify-between items-center mb-3">
                    <div>
                        <h2 className="text-2xl font-bold m-0">{distributor?.title || 'Distributor'} - Invoices</h2>
                        <div className="flex gap-2 mt-2">
                            <Tag value={`${totalInvoices} Total`} severity="info" icon="pi pi-file" />
                            {pendingInvoices > 0 && (
                                <Tag value={`${pendingInvoices} Pending`} severity="warning" icon="pi pi-clock" />
                            )}
                        </div>
                    </div>
                </div>

                <div className="flex gap-3 items-center">
                    <Dropdown
                        value={invoiceFilter}
                        options={filterOptions}
                        onChange={(e) => setInvoiceFilter(e.value)}
                        className="w-48"
                        placeholder="Filter Invoices"
                    />

                    <IconField iconPosition="left" className="flex-1">
                        <InputIcon className="pi pi-search" />
                        <InputText
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Search by Invoice ID..."
                            className="w-full"
                        />
                    </IconField>

                    {(searchQuery || invoiceFilter !== 'all') && (
                        <Button
                            label="Clear Filters"
                            icon="pi pi-times"
                            outlined
                            size="small"
                            onClick={() => {
                                setSearchQuery('');
                                setInvoiceFilter('all');
                            }}
                        />
                    )}
                </div>
            </div>
        );
    };

    const dialogFooter = (
        <div>
            <Button
                label="Close"
                icon="pi pi-times"
                outlined
                onClick={onHide}
            />
        </div>
    );

    const paymentDialogFooter = (
        <div>
            <Button
                label="Cancel"
                icon="pi pi-times"
                outlined
                onClick={() => setPaymentDialogVisible(false)}
                disabled={processingPayment}
            />
            <Button
                label="Process Payment"
                icon="pi pi-check"
                severity="success"
                onClick={processPayment}
                loading={processingPayment}
            />
        </div>
    );

    const filteredInvoices = getFilteredInvoices();

    return (
        <>
            <Dialog
                header={renderHeader()}
                visible={visible}
                onHide={onHide}
                style={{ width: '95vw' }}
                maximizable
                modal
                footer={dialogFooter}
            >
                {loading ? (
                    <div className="text-center py-8">
                        <i className="pi pi-spin pi-spinner text-4xl text-primary"></i>
                        <p className="mt-3">Loading invoice data...</p>
                    </div>
                ) : filteredInvoices.length === 0 ? (
                    <div className="text-center py-8">
                        <i className="pi pi-inbox text-6xl text-muted-color"></i>
                        <h3 className="mt-4 text-900">
                            {searchQuery || invoiceFilter !== 'all'
                                ? 'No Matching Invoices'
                                : 'No Invoices Found'}
                        </h3>
                        <p className="text-muted-color">
                            {searchQuery || invoiceFilter !== 'all'
                                ? 'Try adjusting your filters or search query'
                                : 'This distributor has no invoices'}
                        </p>
                    </div>
                ) : (
                    <div className="invoice-cards-container">
                        {filteredInvoices.map(([invoiceId, stocks]) =>
                            renderInvoiceCard(invoiceId, stocks)
                        )}
                    </div>
                )}
            </Dialog>

            {/* Payment Dialog */}
            <Dialog
                header={`Make Payment - Invoice: ${selectedInvoice?.invoiceId}`}
                visible={paymentDialogVisible}
                onHide={() => setPaymentDialogVisible(false)}
                style={{ width: '450px' }}
                modal
                footer={paymentDialogFooter}
            >
                {selectedInvoice && (
                    <div>
                        <div className="mb-4">
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-sm text-muted-color mb-1">Total Amount</label>
                                    <div className="text-lg font-bold">
                                        {new Intl.NumberFormat('en-PK', {
                                            style: 'currency',
                                            currency: 'PKR',
                                        }).format(selectedInvoice.totalAmount || 0)}
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-sm text-muted-color mb-1">Already Paid</label>
                                    <div className="text-lg font-bold text-green-600">
                                        {new Intl.NumberFormat('en-PK', {
                                            style: 'currency',
                                            currency: 'PKR',
                                        }).format(selectedInvoice.paidAmount || 0)}
                                    </div>
                                </div>
                                <div className="col-span-2">
                                    <label className="block text-sm text-muted-color mb-1">Remaining Amount</label>
                                    <div className="text-xl font-bold text-red-600">
                                        {new Intl.NumberFormat('en-PK', {
                                            style: 'currency',
                                            currency: 'PKR',
                                        }).format(selectedInvoice.remainingAmount || 0)}
                                    </div>
                                </div>
                            </div>
                        </div>

                        <Divider />

                        <div className="mb-3">
                            <label htmlFor="paymentAmount" className="block text-900 font-medium mb-2">
                                Payment Amount <span className="text-red-500">*</span>
                            </label>
                            <InputNumber
                                id="paymentAmount"
                                value={paymentAmount}
                                onValueChange={(e) => setPaymentAmount(e.value)}
                                mode="currency"
                                currency="PKR"
                                locale="en-PK"
                                min={0}
                                max={selectedInvoice.remainingAmount}
                                className="w-full"
                                placeholder="Enter payment amount..."
                            />
                        </div>

                        <div className="flex gap-2">
                            <Button
                                label="Pay 25%"
                                size="small"
                                outlined
                                onClick={() => setPaymentAmount(Math.round(selectedInvoice.remainingAmount * 0.25))}
                            />
                            <Button
                                label="Pay 50%"
                                size="small"
                                outlined
                                onClick={() => setPaymentAmount(Math.round(selectedInvoice.remainingAmount * 0.5))}
                            />
                            <Button
                                label="Pay 75%"
                                size="small"
                                outlined
                                onClick={() => setPaymentAmount(Math.round(selectedInvoice.remainingAmount * 0.75))}
                            />
                            <Button
                                label="Pay Full"
                                size="small"
                                severity="success"
                                onClick={() => setPaymentAmount(selectedInvoice.remainingAmount)}
                            />
                        </div>
                    </div>
                )}
            </Dialog>
        </>
    );
};