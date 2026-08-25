import React from 'react';
import { Dropdown } from 'primereact/dropdown';
import { InputNumber } from 'primereact/inputnumber';
import { InputTextarea } from 'primereact/inputtextarea';
import { Button } from 'primereact/button';

export const ProcedureTable = ({
  selectedProcedures,
  availableProcedures,
  allProcedures, // Make sure allProcedures is passed correctly with the fee data
  procedureFilters,
  onProcedureUpdate,
  onLoadProceduresLazy,
  onAddProcedure,
  onRemoveProcedure
}) => {
  const handleProcedureChange = (index, field, value) => {
    if (typeof onProcedureUpdate === 'function') {
      let updatedFields = { [field]: value };

      // If the field being updated is 'type', we need to calculate the fee
      if (field === 'type') {
        const currentProcedure = selectedProcedures[index];
        const fullProcedureData = allProcedures?.find(p => p._id === currentProcedure.id);

        if (fullProcedureData && fullProcedureData.types && fullProcedureData.fees) {
          const typeIndex = fullProcedureData.types.findIndex(type => type === value);
          if (typeIndex !== -1 && fullProcedureData.fees[typeIndex] !== undefined) {
            updatedFields.fee = fullProcedureData.fees[typeIndex];
          } else {
            // If type or fee not found, reset fee to 0
            updatedFields.fee = 0;
          }
        } else {
          updatedFields.fee = 0; // Reset if procedure data is incomplete
        }
      }

      onProcedureUpdate(index, updatedFields);
    }
  };

  const handleProcedureSelection = (index, procedureId) => {
    const selectedProcedure = availableProcedures?.find(procedure => procedure.value === procedureId);
    
    if (selectedProcedure) {
      handleProcedureChange(index, 'id', procedureId);
      handleProcedureChange(index, 'name', selectedProcedure.name);
      handleProcedureChange(index, 'availableTypes', selectedProcedure.types || []);
      // Reset type and fee when procedure changes
      handleProcedureChange(index, 'type', '');
      handleProcedureChange(index, 'fee', 0); // Also reset fee here
    }
  };

  return (
    <div className="treatment-container overflow-x-auto p-field p-mt-3">
      <h4 className="font-semibold mb-3">Procedures</h4>
      <table className="w-full border-collapse border mb-4 border-gray-300">
        <colgroup>
          <col style={{ width: '35%' }} />
          <col style={{ width: '25%' }} />
          <col style={{ width: '15%' }} />
          <col style={{ width: '20%' }} />
          <col style={{ width: '5%' }} />
        </colgroup>
        <thead>
          <tr className="border-b border-gray-300 bg-gray-50">
            <th className="text-left p-2 font-semibold">Procedure Name</th>
            <th className="text-left p-2 font-semibold">Procedure Type</th>
            <th className="text-left p-2 font-semibold">Fee (PKR)</th>
            <th className="text-left p-2 font-semibold">Comments</th>
            <th className="text-left p-2 font-semibold">Actions</th>
          </tr>
        </thead>
        <tbody>
          {selectedProcedures?.map((procedure, index) => {
            const procedureTypes = allProcedures?.find(p => p?._id === procedure.id)?.types || [];
            
            return (
              <tr key={`procedure-${index}-${procedure.id || 'new'}`} className="border-b border-gray-300">
                <td className="p-2">
                  <Dropdown
                    value={procedure.id || ''}
                    options={availableProcedures || []}
                    lazy
                    filter
                    filterBy="name"
                    optionLabel="name"
                    optionValue="value"
                    filterValue={procedureFilters?.[index] ?? ''}
                    onFilter={(e) => onLoadProceduresLazy?.(e, index)}
                    onChange={(e) => handleProcedureSelection(index, e.value)}
                    className="w-full"
                    placeholder="Select Procedure"
                  />
                </td>
                
                <td className="p-2">
                  <Dropdown
                    value={procedure.type || ''}
                    options={procedureTypes.map(type => ({ label: type, value: type }))}
                    onChange={(e) => handleProcedureChange(index, 'type', e.value)}
                    placeholder="Select Type"
                    className="w-full"
                    disabled={!procedure.id}
                  />
                </td>

                <td className="p-2">
                  <InputNumber
                    value={procedure.fee || 0}
                    onValueChange={(e) => handleProcedureChange(index, 'fee', e.value)}
                    placeholder="0.00"
                    min={0}
                    minFractionDigits={0}
                    maxFractionDigits={2}
                    className="w-full"
                    showButtons
                    buttonLayout="horizontal"
                    step={100}
                    prefix="PKR "
                  />
                </td>

                <td className="p-2">
                  <InputTextarea
                    value={procedure.comments || ''}
                    onChange={(e) => handleProcedureChange(index, 'comments', e.target.value)}
                    placeholder="Procedure notes and instructions..."
                    rows={2}
                    className="w-full resize-none"
                    autoResize
                  />
                </td>

                <td className="p-2 text-center">
                  <Button
                    icon="pi pi-trash"
                    severity="danger"
                    size="small"
                    tooltip="Remove Procedure"
                    tooltipOptions={{ position: 'top' }}
                    onClick={() => onRemoveProcedure?.(index)}
                  />
                </td>
              </tr>
            );
          })}
          
          {selectedProcedures?.length === 0 && (
            <tr>
              <td colSpan={5} className="p-4 text-center text-gray-500">
                No procedures added. Click "Add Procedure" to start.
              </td>
            </tr>
          )}
        </tbody>
      </table>
      
      <div className="flex justify-between items-center">
        <Button 
          label="Add Procedure" 
          icon="pi pi-plus" 
          onClick={onAddProcedure}
          size="small"
        />
        <span className="text-sm text-gray-600">
          {selectedProcedures?.length || 0} procedure(s) selected
        </span>
      </div>
    </div>
  );
};