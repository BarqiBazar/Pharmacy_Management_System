import React, { useEffect, useCallback, useMemo } from 'react';
import { Dropdown } from 'primereact/dropdown';
import { InputNumber } from 'primereact/inputnumber';
import { InputTextarea } from 'primereact/inputtextarea';
import { Button } from 'primereact/button';
import { Tooltip } from 'primereact/tooltip';

export const MedicineTable = ({
  selectedMedicines = [],
  rowOptions = {},
  stockFilters = {},
  unitOptions = [],
  loadingStates = {},
  rowHasMore = {},
  onMedicineUpdate,
  onLoadStockLazy,
  onLoadMore,
  onAddMedicine,
  onRemoveMedicine,
  loadInitialOptions,
  updateMedicineSelection,
  showGlobalToast
}) => {

  // Initialize rows when component mounts or medicines are added
  useEffect(() => {
    selectedMedicines.forEach((medicine, index) => {
      // Load initial options for rows that don't have options yet
      // This will show 10-15 initial medicines in alphabetical order
      if (!rowOptions[index] || rowOptions[index].length === 0) {
        loadInitialOptions?.(index);
      }
    });
  }, [selectedMedicines.length, loadInitialOptions]); // Only depend on length to avoid re-loading

  // Handle dropdown focus to ensure options are loaded
  const handleDropdownFocus = useCallback((index) => {
    // If no options exist when user focuses, load them
    if (!rowOptions[index] || rowOptions[index].length === 0) {
      loadInitialOptions?.(index);
    }
  }, [rowOptions, loadInitialOptions]);

  // Handle medicine selection change
  const handleMedicineSelect = useCallback((index, stockId) => {
    if (updateMedicineSelection) {
      updateMedicineSelection(index, stockId);
    } else if (onMedicineUpdate) {
      onMedicineUpdate(index, { stock_id: stockId });
    }
  }, [updateMedicineSelection, onMedicineUpdate]);

  // Handle field updates
  const handleFieldUpdate = useCallback((index, field, value) => {
    if (typeof onMedicineUpdate === 'function') {
      onMedicineUpdate(index, { [field]: value });
    }
  }, [onMedicineUpdate]);

  // Validate and update quantity
  const handleQuantityChange = useCallback((index, newValue, medicine) => {
    const value = Number(newValue) || 0;

    // Determine max based on unit type
    const maxQuantity = medicine?.unitType === 'subUnit'
      ? (medicine?.totalPacking || 0)
      : (medicine?.totalStock || 0);

    // Validate bounds
    if (value < 1) {
      showGlobalToast?.({
        severity: 'warn',
        summary: 'Invalid Quantity',
        detail: 'Quantity must be at least 1.',
        life: 3000
      });
      handleFieldUpdate(index, 'quantity', 1);
      return;
    }

    if (value > maxQuantity && maxQuantity > 0) {
      showGlobalToast?.({
        severity: 'warn',
        summary: 'Exceeds Available Stock',
        detail: `Maximum available: ${maxQuantity} ${medicine?.unitType === 'subUnit' ? 'pieces' : 'units'}.`,
        life: 3000
      });
      handleFieldUpdate(index, 'quantity', maxQuantity);
      return;
    }

    handleFieldUpdate(index, 'quantity', value);
  }, [handleFieldUpdate, showGlobalToast]);

  // Handle unit type change
  const handleUnitTypeChange = useCallback((index, unitType, medicine) => {
    // Check if packing allows sub-units
    if (unitType === 'subUnit' && (!medicine?.packing || medicine.packing <= 1)) {
      showGlobalToast?.({
        severity: 'info',
        summary: 'Not Available',
        detail: 'Individual pieces not available for this product.',
        life: 3000
      });
      return;
    }

    handleFieldUpdate(index, 'unitType', unitType);

    // Adjust quantity if needed
    const currentQty = medicine?.quantity || 1;
    const maxForNewUnit = unitType === 'subUnit'
      ? (medicine?.totalPacking || 0)
      : (medicine?.totalStock || 0);

    if (currentQty > maxForNewUnit && maxForNewUnit > 0) {
      handleFieldUpdate(index, 'quantity', maxForNewUnit);
      showGlobalToast?.({
        severity: 'info',
        summary: 'Quantity Adjusted',
        detail: `Adjusted to maximum available: ${maxForNewUnit}.`,
        life: 2000
      });
    }
  }, [handleFieldUpdate, showGlobalToast]);

  // Enhanced value template
  const valueTemplate = useCallback((selectedStockId, props) => {
    const index = props?.index ?? -1;
    const medicine = selectedMedicines[index];
    const isLoading = loadingStates[index];

    // Loading state
    if (isLoading && !selectedStockId && !medicine?.stock_id) {
      return (
        <div className="flex items-center gap-2">
          <i className="pi pi-spin pi-spinner text-sm"></i>
          <span className="text-gray-500">Loading medicines...</span>
        </div>
      );
    }

    // Empty state
    if (!selectedStockId && !medicine?.stock_id) {
      return <span className="text-gray-400">Select or search medicine</span>;
    }

    let displayMedicine = medicine;
    if (selectedStockId && selectedStockId !== medicine?.stock_id) {
      const options = rowOptions[index] || [];
      displayMedicine = options.find(opt => opt.stock_id === selectedStockId) || medicine;
    }

    if (!displayMedicine || !displayMedicine.product_name) {
      return <span className="text-gray-500">Loading...</span>;
    }

    const stockLevel = displayMedicine.totalStock || 0;
    const warningLevel = displayMedicine.stockWarning || 0;
    const isLowStock = stockLevel <= warningLevel;

    return (
      <div className="flex items-center gap-2 w-full">
        <span className={`px-2 py-1 text-xs rounded flex-shrink-0 ${isLowStock ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'
          }`}>
          {stockLevel}
        </span>
        <span className="font-medium text-sm truncate">
          {displayMedicine.product_name}
        </span>
      </div>
    );
  }, [selectedMedicines, rowOptions, loadingStates]);

  const itemTemplate = useCallback((option) => {
    if (!option) return null;

    // Handle "no results" placeholder
    if (option.stock_id === '__no_results__') {
      return (
        <div className="p-2 text-center text-gray-500">
          <i className="pi pi-search mr-2"></i>
          {option.label}
        </div>
      );
    }

    const isLowStock = option.totalStock <= (option.stockWarning || 0);
    const isOutOfStock = option.totalStock <= 0;

    return (
      <div className={`p-2 hover:bg-gray-50 ${isOutOfStock ? 'opacity-50' : ''}`}>
        <div className="flex items-center font-semibold gap-1">
          {/* Stock Badge */}
          <span className={`p-1 rounded-full text-center text-white ${isOutOfStock ? 'bg-red-600' :
            isLowStock ? 'bg-orange-600' :
              'bg-green-500 '
            }`}>
            {option.totalStock || 0}
          </span>
          |
          {/* Name */}
          <span className="">
            {option.name}
          </span>
          |
          {/* Doses */}
          <span className="">
            {option.doses ? `${option.doses}` : '-'}
          </span>
          |
          {/* Packing Size */}
          <span className="">
            {option.packing > 1 ? `${option.packing}` : '-'}
          </span>
          |
          {/* Formula (truncated) */}
          <span className="truncate">
            {option.formula ? option.formula.substring(0, 30) + (option.formula.length > 30 ? '...' : '') : '-'}
          </span>
        </div>
      </div>
    );
  }, []);

  // Empty message for dropdown
  const getEmptyMessage = useCallback((index) => {
    if (loadingStates[index]) {
      return (
        <div className="p-3 text-center">
          <i className="pi pi-spin pi-spinner text-lg"></i>
          <div className="mt-2">Loading medicines...</div>
        </div>
      );
    }

    const filterValue = stockFilters[index];
    if (filterValue) {
      return (
        <div className="p-3 text-center text-gray-500">
          No medicines found for "{filterValue}"
          <div className="text-xs mt-1">Try a different search term</div>
        </div>
      );
    }

    return (
      <div className="p-3 text-center text-gray-500">
        <div className="text-sm">Available medicines will appear here</div>
        <div className="text-xs mt-1">Start typing to search</div>
      </div>
    );
  }, [loadingStates, stockFilters]);

  // Calculate if we have valid selections
  const hasValidSelections = useMemo(() => {
    return selectedMedicines.some(med => med?.stock_id);
  }, [selectedMedicines]);

  return (
    <div className="medicine-container p-field">
      <div className="flex items-center justify-between mb-3">
        <h4 className="font-semibold text-gray-800">
          <i className="pi pi-medkit mr-2"></i>
          Prescribed Medicines
        </h4>
        {hasValidSelections && (
          <span className="text-sm text-gray-600">
            {selectedMedicines.filter(m => m?.stock_id).length} of {selectedMedicines.length} selected
          </span>
        )}
      </div>
      <div className="bg-white rounded-lg border shadow-sm">
        <div className="">
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b bg-gray-50">
                <th className="text-left p-3 font-semibold text-gray-700" style={{ width: '40%' }}>
                  <i className="pi pi-search mr-1 text-xs"></i>
                  Medicine Name
                </th>
                <th className="text-left p-3 font-semibold text-gray-700" style={{ width: '15%' }}>
                  Unit Type
                </th>
                <th className="text-left p-3 font-semibold text-gray-700" style={{ width: '12%' }}>
                  Quantity
                </th>
                <th className="text-left p-3 font-semibold text-gray-700" style={{ width: '28%' }}>
                  Dosage Instructions
                </th>
                <th className="text-center p-3 font-semibold text-gray-700" style={{ width: '5%' }}>
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {selectedMedicines?.map((medicine, index) => {
                const hasStock = medicine?.totalStock > 0;
                const canUseSubUnit = medicine?.packing > 1;
                const isPiece = medicine?.unitType === 'subUnit';
                const maxAvailable = Number(isPiece ? (medicine?.totalPacking || 0) : (medicine?.totalStock || 0));
                const isOutOfStock = !!medicine?.stock_id && maxAvailable <= 0;
                const isOverStock = !!medicine?.stock_id && Number(medicine?.quantity || 0) > maxAvailable && maxAvailable > 0;
                const rowError = isOutOfStock ? 'Out of stock' : (isOverStock ? `Quantity exceeds available (${maxAvailable})` : null);

                return (
                  <tr
                    key={`medicine-${index}-${medicine?.stock_id || 'empty'}`}
                    className={`border-b hover:bg-gray-50 transition-colors ${medicine?.stock_id ? '' : 'bg-gray-50/50'} ${rowError ? 'bg-red-50 border-l-4 border-l-red-500' : ''}`}
                  >
                    <td className="p-3">
                      <Dropdown
                        value={medicine?.stock_id || ''}
                        options={rowOptions[index] || []}
                        optionLabel="name"
                        optionValue="stock_id"
                        optionDisabled={(option) => option.disabled}
                        filter
                        filterBy="name,formula,product_name,label"
                        filterPlaceholder="Search by name or formula"
                        filterValue={stockFilters?.[index] ?? ''}
                        onFilter={(e) => onLoadStockLazy?.(e, index)}
                        onChange={(e) => handleMedicineSelect(index, e.value)}
                        onFocus={() => handleDropdownFocus(index)}
                        itemTemplate={itemTemplate}
                        valueTemplate={valueTemplate}
                        placeholder="Select or search medicine"
                        className="w-full"
                        emptyMessage={getEmptyMessage(index)}
                        loading={loadingStates[index]}
                        showClear
                        appendTo="self"
                        index={index}
                        panelFooterTemplate={() => {
                          if (!rowHasMore[index]) return null;
                          return (
                            <div
                              className="p-2 text-center cursor-pointer hover:bg-gray-100 border-t text-sm text-blue-600"
                              onClick={() => onLoadMore?.(index)}
                            >
                              {loadingStates[index] ? (
                                <><i className="pi pi-spin pi-spinner mr-2" />Loading more...</>
                              ) : (
                                <><i className="pi pi-chevron-down mr-2" />Load more medicines</>
                              )}
                            </div>
                          );
                        }}
                      />
                      {rowError && (
                        <div className="text-xs text-red-600 font-semibold mt-1">
                          <i className="pi pi-exclamation-triangle mr-1" />
                          {rowError}
                        </div>
                      )}
                    </td>
                    <td className="p-3">
                      <div className="flex items-center gap-2">
                        <Dropdown
                          value={medicine?.unitType || 'product'}
                          options={[
                            { label: 'Product', value: 'product' },
                            {
                              label: 'Pieces',
                              value: 'subUnit',
                              disabled: !canUseSubUnit
                            }
                          ]}
                          onChange={(e) => handleUnitTypeChange(index, e.value, medicine)}
                          disabled={!medicine?.stock_id}
                          placeholder="Pieces"
                          className="w-full"
                          optionDisabled={(option) => option.disabled}
                        />
                        <i className={`pi pi-info-circle unit-info-${index} text-sm cursor-help`} />
                        <Tooltip target={`.unit-info-${index}`} />
                      </div>
                    </td>
                    <td className="p-0 appointment-medicine-quantity" >
                      <InputNumber
                        value={medicine?.quantity || 1}
                        onValueChange={(e) => handleQuantityChange(index, e.value, medicine)}
                        className="w-full"
                        min={1}
                        max={medicine?.unitType === 'subUnit' ? (medicine?.totalPacking || 0) : (medicine?.totalStock || 0)}
                        showButtons
                        buttonLayout="horizontal"
                        disabled={!medicine?.stock_id || !hasStock}
                        step={1}
                      />
                    </td>
                    <td className="p-3">
                      <InputTextarea
                        value={medicine?.dosageTimes || ''}
                        onChange={(e) => handleFieldUpdate(index, 'dosageTimes', e.target.value)}
                        placeholder="e.g., 2 times daily after meals"
                        rows={2}
                        className="w-full resize-none"
                        autoResize
                        disabled={!medicine?.stock_id}
                      />
                    </td>
                    <td className="p-3 text-center">
                      <Button
                        icon="pi pi-trash"
                        severity="danger"
                        size="small"
                        tooltip="Remove Medicine"
                        tooltipOptions={{ position: 'top' }}
                        onClick={() => onRemoveMedicine?.(index)}
                        outlined
                      />
                    </td>
                  </tr>
                );
              })}
              {selectedMedicines?.length === 0 && (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-gray-500">
                    <i className="pi pi-plus-circle text-2xl mb-2 block"></i>
                    <div>No medicines added yet</div>
                    <div className="text-sm">Click "Add Medicine" to start prescribing</div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="p-4 flex justify-between items-center ">
          <Button
            label="Add Medicine"
            icon="pi pi-plus"
            onClick={onAddMedicine}
            size="small"
          />
          <span className="text-sm text-gray-600">
            {selectedMedicines?.length || 0} medicine(s) selected
          </span>
        </div>
      </div>
    </div>
  );
};