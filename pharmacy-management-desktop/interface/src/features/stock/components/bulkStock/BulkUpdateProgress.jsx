import { Dialog } from 'primereact/dialog';
import { ProgressBar } from 'primereact/progressbar';
import { Button } from 'primereact/button';
import { Message } from 'primereact/message';
import { ScrollPanel } from 'primereact/scrollpanel';
import { Divider } from 'primereact/divider';
import { Timeline } from 'primereact/timeline';
import { Card } from 'primereact/card';

/**
 * Progress Dialog Component for Bulk Operations
 */
export const BulkUpdateProgressDialog = ({
    visible,
    onHide,
    progress,
    progressStatus,
    progressDetails,
    isProcessing
}) => {
    return (
        <Dialog
            header="Processing Bulk Update"
            visible={visible}
            style={{ width: '500px' }}
            modal
            closable={!isProcessing}
            onHide={onHide}
        >
            <div className="text-center">
                <div className="mb-4">
                    <i className={`pi ${isProcessing ? 'pi-spin pi-spinner' : 'pi-check-circle'} text-5xl ${isProcessing ? 'text-blue-500' : 'text-green-500'}`}></i>
                </div>

                <div className="mb-4">
                    <h4 className="mb-2">
                        {isProcessing ? 'Processing Updates...' : 'Update Complete'}
                    </h4>
                    <p className="text-muted-color">
                        {progressStatus || 'Please wait while we process your updates'}
                    </p>
                </div>

                <ProgressBar
                    value={progress || 0}
                    className="mb-4"
                    displayValueTemplate={(value) => `${value}%`}
                />

                {progressDetails && (
                    <div className="text-left">
                        <Message
                            severity={progressDetails.stage === 'completed' ? 'success' : 'info'}
                            text={progressDetails.message}
                            className="w-full"
                        />
                    </div>
                )}
            </div>
        </Dialog>
    );
};

/**
 * Results Dialog Component for Bulk Operations
 */
export const BulkUpdateResultsDialog = ({
    visible,
    onHide,
    results
}) => {
    if (!results) return null;

    const timelineEvents = [
        {
            status: 'Initiated',
            date: results.summary.processedAt,
            icon: 'pi pi-play',
            color: '#9C27B0'
        },
        {
            status: 'Processing',
            date: results.summary.processedAt,
            icon: 'pi pi-cog',
            color: '#673AB7'
        },
        {
            status: 'Completed',
            date: results.summary.completedAt,
            icon: 'pi pi-check',
            color: '#607D8B'
        }
    ];

    return (
        <Dialog
            header="Bulk Update Results"
            visible={visible}
            style={{ width: '700px', maxHeight: '80vh' }}
            modal
            onHide={onHide}
            footer={
                <div>
                    <Button
                        label="Close"
                        icon="pi pi-times"
                        onClick={onHide}
                        className="p-button-text"
                    />
                    <Button
                        label="View Details"
                        icon="pi pi-eye"
                        onClick={() => console.log('Detailed results:', results)}
                        autoFocus
                    />
                </div>
            }
        >
            <div>
                {/* Summary Cards */}
                <div className="grid mb-4">
                    <div className="col-12 md:col-3">
                        <Card className="text-center bg-green-50">
                            <div className="text-3xl font-bold text-green-600 mb-2">
                                {results.successful}
                            </div>
                            <div className="text-green-800 font-medium">Successful</div>
                        </Card>
                    </div>
                    <div className="col-12 md:col-3">
                        <Card className="text-center bg-red-50">
                            <div className="text-3xl font-bold text-red-600 mb-2">
                                {results.failed}
                            </div>
                            <div className="text-red-800 font-medium">Failed</div>
                        </Card>
                    </div>
                    <div className="col-12 md:col-3">
                        <Card className="text-center bg-orange-50">
                            <div className="text-3xl font-bold text-orange-600 mb-2">
                                {results.skipped}
                            </div>
                            <div className="text-orange-800 font-medium">Skipped</div>
                        </Card>
                    </div>
                    <div className="col-12 md:col-3">
                        <Card className="text-center bg-blue-50">
                            <div className="text-3xl font-bold text-blue-600 mb-2">
                                {results.total}
                            </div>
                            <div className="text-blue-800 font-medium">Total</div>
                        </Card>
                    </div>
                </div>

                <Divider />

                {/* Summary Information */}
                <div className="grid mb-4">
                    <div className="col-12 md:col-6">
                        <h5 className="mb-3">Update Summary</h5>
                        <div className="pl-3">
                            <p><strong>Distributor:</strong> {results.summary.distributorName}</p>
                            <p><strong>Success Rate:</strong>
                                <span className={`ml-2 font-bold ${parseFloat(results.summary.successRate) > 80 ? 'text-green-600' : 'text-orange-600'}`}>
                                    {results.summary.successRate}%
                                </span>
                            </p>
                            <p><strong>Processed By:</strong> {results.summary.processedBy}</p>
                            <p><strong>Duration:</strong> {
                                new Date(results.summary.completedAt) - new Date(results.summary.processedAt) > 0
                                    ? `${Math.round((new Date(results.summary.completedAt) - new Date(results.summary.processedAt)) / 1000)}s`
                                    : 'Less than 1s'
                            }</p>
                        </div>
                    </div>
                    <div className="col-12 md:col-6">
                        <h5 className="mb-3">Process Timeline</h5>
                        <Timeline
                            value={timelineEvents}
                            align="left"
                            className="customized-timeline"
                            marker={(item) => <span className="flex w-2rem h-2rem align-items-center justify-content-center text-white border-circle z-1 shadow-1" style={{ backgroundColor: item.color }}><i className={item.icon}></i></span>}
                            content={(item) => (
                                <div className="ml-3">
                                    <div className="font-medium">{item.status}</div>
                                    <small className="text-muted-color">
                                        {new Date(item.date).toLocaleTimeString()}
                                    </small>
                                </div>
                            )}
                        />
                    </div>
                </div>

                {/* Successful Updates */}
                {results.processedItems && results.processedItems.filter(item => item.status === 'success').length > 0 && (
                    <div className="mb-4">
                        <h5 className="text-green-600 mb-3">
                            <i className="pi pi-check-circle mr-2"></i>
                            Successful Updates ({results.processedItems.filter(item => item.status === 'success').length})
                        </h5>
                        <ScrollPanel style={{ width: '100%', height: '150px' }} className="bg-green-50 p-3 border-round">
                            {results.processedItems
                                .filter(item => item.status === 'success')
                                .map((item, index) => (
                                    <div key={index} className="mb-2 p-2 bg-white border-round shadow-1">
                                        <div className="font-medium text-green-700">
                                            {item.productName || `Stock ID: ${item.stockId}`}
                                        </div>
                                        {item.changes && item.changes.totalStock && (
                                            <small className="text-muted-color">
                                                Stock: {item.changes.totalStock.from} → {item.changes.totalStock.to}
                                            </small>
                                        )}
                                    </div>
                                ))
                            }
                        </ScrollPanel>
                    </div>
                )}

                {/* Failed Updates */}
                {results.errors && results.errors.length > 0 && (
                    <div className="mb-4">
                        <h5 className="text-red-600 mb-3">
                            <i className="pi pi-times-circle mr-2"></i>
                            Failed Updates ({results.errors.length})
                        </h5>
                        <ScrollPanel style={{ width: '100%', height: '150px' }} className="bg-red-50 p-3 border-round">
                            {results.errors.map((error, index) => (
                                <Message
                                    key={index}
                                    severity="error"
                                    text={`Stock ID ${error.stockId}: ${error.error}`}
                                    className="w-full mb-2"
                                />
                            ))}
                        </ScrollPanel>
                    </div>
                )}

                {/* Skipped Updates */}
                {results.processedItems && results.processedItems.filter(item => item.status === 'skipped').length > 0 && (
                    <div>
                        <h5 className="text-orange-600 mb-3">
                            <i className="pi pi-minus-circle mr-2"></i>
                            Skipped Updates ({results.processedItems.filter(item => item.status === 'skipped').length})
                        </h5>
                        <ScrollPanel style={{ width: '100%', height: '100px' }} className="bg-orange-50 p-3 border-round">
                            {results.processedItems
                                .filter(item => item.status === 'skipped')
                                .map((item, index) => (
                                    <div key={index} className="mb-1 p-2 bg-white border-round shadow-1">
                                        <small className="text-muted-color">
                                            Stock ID {item.stockId}: {item.reason}
                                        </small>
                                    </div>
                                ))
                            }
                        </ScrollPanel>
                    </div>
                )}
            </div>
        </Dialog>
    );
};

/**
 * Bulk Operations Toolbar Component
 */
export const BulkOperationsToolbar = ({
    selectedCount,
    onBulkSetStock,
    onBulkSetPrice,
    onBulkSetWarning,
    onBulkSetExpiry,
    onSelectAll,
    onDeselectAll,
    onResetChanges,
    disabled = false
}) => {
    return (
        <Card className="mb-3">
            <div className="grid align-items-center">
                <div className="col-12 md:col-3">
                    <div className="text-center">
                        <div className="text-2xl font-bold text-blue-500">{selectedCount}</div>
                        <div className="text-sm text-muted-color">Items Selected</div>
                    </div>
                </div>
                <div className="col-12 md:col-9">
                    <div className="flex flex-wrap gap-2 justify-content-center md:justify-content-start">
                        <Button
                            label="Select All"
                            icon="pi pi-check-square"
                            size="small"
                            outlined
                            onClick={onSelectAll}
                            disabled={disabled}
                        />
                        <Button
                            label="Deselect All"
                            icon="pi pi-square"
                            size="small"
                            outlined
                            onClick={onDeselectAll}
                            disabled={disabled}
                        />
                        <Button
                            label="Bulk Stock"
                            icon="pi pi-box"
                            size="small"
                            severity="info"
                            outlined
                            onClick={onBulkSetStock}
                            disabled={disabled || selectedCount === 0}
                        />
                        <Button
                            label="Bulk Price"
                            icon="pi pi-dollar"
                            size="small"
                            severity="success"
                            outlined
                            onClick={onBulkSetPrice}
                            disabled={disabled || selectedCount === 0}
                        />
                        <Button
                            label="Reset Changes"
                            icon="pi pi-refresh"
                            size="small"
                            severity="secondary"
                            outlined
                            onClick={onResetChanges}
                            disabled={disabled}
                        />
                    </div>
                </div>
            </div>
        </Card>
    );
};