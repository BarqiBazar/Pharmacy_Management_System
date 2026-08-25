import React, { useEffect, useState, useCallback } from 'react';
import { Dialog } from 'primereact/dialog';
import { Button } from 'primereact/button';
import { InputTextarea } from 'primereact/inputtextarea';

import { MedicineTable } from './MedicineTable';
import { ProcedureTable } from './ProcedureTable';
import { PreviousAppointments } from './PreviousAppointments';
// DiseaseSelect is included below in the same file (supports inline rendering)

// Import hooks
import { useFormValidation } from '../../../hooks/Performancehooks/useFormValidation';
import { useProcedureData } from '../../../hooks/TreatmentDialoguehooks/useProcedureData';
import { useMedicines } from '../../../hooks/TreatmentDialoguehooks/useMedicines';
import { useDisease } from '../../../../diseases/hooks/useDisease';
import { stockApi } from '../../../../stock/api/stockApi';


export const TreatmentDialog = ({
  visible,
  onHide,
  selectedAppointment,
  selectedPatientAppointments,
  onComplete,
  showGlobalToast
}) => {
  // Local state for doctor comment
  const [doctorComment, setDoctorComment] = useState('');

  // Use hooks
  const { getAllDiseases } = useDisease();
  const procedureData = useProcedureData(showGlobalToast);
  const medicineHook = useMedicines(showGlobalToast);

  // Validation based on current state
  const validation = useFormValidation(
    medicineHook.selectedMedicines,
    procedureData.selectedProcedures
  );

  // Reset state when appointment changes or dialog closes
  useEffect(() => {
    if (visible && selectedAppointment) {
      // Reset for new appointment
      medicineHook.setSelectedMedicines([]);
      procedureData.setSelectedProcedures([]);
      setDoctorComment('');
    } else if (!visible) {
      // Clean up when dialog closes
      medicineHook.setSelectedMedicines([]);
      procedureData.setSelectedProcedures([]);
      setDoctorComment('');
    }
  }, [visible, selectedAppointment]);

  // Enhanced medicine update handler
  const handleMedicineUpdate = useCallback((index, updates) => {
    medicineHook.setSelectedMedicines(prev => {
      const newMedicines = [...prev];
      if (!newMedicines[index]) {
        newMedicines[index] = {
          stock_id: '',
          dosageTimes: '',
          unitType: 'product',
          product_id: '',
          quantity: 1,
        };
      }
      newMedicines[index] = { ...newMedicines[index], ...updates };
      return newMedicines;
    });

    // Handle specific updates
    if (updates.stock_id) {
      medicineHook.updateMedicineSelection(index, updates.stock_id);
    }
  }, [medicineHook]);

  // Use hook's add/remove directly so rowOptions, stockFilters, rowPages all stay in sync
  const handleAddMedicine = medicineHook.addMedicine;
  const handleRemoveMedicine = medicineHook.removeMedicine;

  // Submit handler
  const handleSubmit = async () => {
    if (validation.isSubmitDisabled) {
      showGlobalToast?.({
        severity: 'error',
        summary: 'Validation Error',
        detail: 'Please ensure all required fields are properly filled.',
      });
      return;
    }

    if (!doctorComment.trim()) {
      showGlobalToast?.({
        severity: 'warn',
        summary: 'Missing Information',
        detail: 'Doctor comment is required.',
      });
      return;
    }

    const treatmentData = {
      appointmentId: selectedAppointment?._id,
      medicines: medicineHook.selectedMedicines.filter(med => med.stock_id), // Only valid medicines
      doctorComment: doctorComment.trim(),
      procedures: procedureData.selectedProcedures.filter(proc => proc.id), // Only valid procedures
    };

    try {
      await onComplete?.(treatmentData);
      handleCancel(); // Clean up after success
    } catch (error) {
      console.error('Treatment submission failed:', error);
      showGlobalToast?.({
        severity: 'error',
        summary: 'Submission Failed',
        detail: 'Failed to save treatment. Please try again.',
      });
    }
  };

  // Cancel handler
  const handleCancel = () => {
    setDoctorComment('');
    medicineHook.setSelectedMedicines([]);
    procedureData.setSelectedProcedures([]);
    onHide?.();
  };

  const footer = (
    <div className="flex justify-end gap-2 pt-4 border-t">
      <Button
        label="Cancel"
        icon="pi pi-times"
        severity="secondary"
        outlined
        onClick={handleCancel}
      />
      <Button
        label="Save Treatment"
        icon="pi pi-check"
        disabled={validation.isSubmitDisabled||!doctorComment.trim()}
        loading={false}
        onClick={handleSubmit}
      />
    </div>
  );

  if (!selectedAppointment) {
    return null;
  }

  return (
    <Dialog
      visible={visible}
      style={{ width: '95vw', maxWidth: '90rem', height: '90vh' }}
      header={`Treatment - ${selectedAppointment?.patient_name} (${selectedAppointment?.patient_ref})`}
      position='top'
      draggable={false}
      modal
      maximizable
      footer={footer}
      onHide={handleCancel}
      closeOnEscape
    >
      {/* Container: keep little margin around so it's not totally full-screen */}
      <div className="h-full overflow-auto p-4 space-y-6" style={{ maxHeight: 'calc(90vh - 120px)' }}>
        {/* --- TOP SECTION: Appointment Info + Doctor Comment --- */}
        <section className="border rounded-lg p-4 bg-gray-50">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <h4 className="font-semibold text-gray-700 mb-2">Appointment Reason</h4>
              <p className="text-gray-600">{selectedAppointment?.appointmentReason || 'No reason provided'}</p>
            </div>

            <div className="">
              <h4 className="font-semibold text-gray-700 mb-2">Appointment Date</h4>
              <p className="text-gray-600">
                {new Date(selectedAppointment?.appointmentDate).toLocaleDateString()} {' at '} {selectedAppointment?.appointmentTime}
              </p>
            </div>

            <div className="md:col-span-3 mt-4">
              <label className="font-semibold text-gray-700">Doctor Comments <span className="text-red-500">*</span></label>
              <InputTextarea
                value={doctorComment}
                onChange={(e) => setDoctorComment(e.target.value)}
                className="w-full mt-2"
                autoResize
                rows={4}
                placeholder="Enter your diagnosis, observations, and treatment notes..."
                required
              />
              <small className="text-gray-500">Please provide detailed comments about the patient's condition and treatment plan.</small>
            </div>
          </div>
        </section>
        <section>
          {/* Disease Products - ALWAYS OPEN (inline) */}
          <div className="border rounded-lg p-3 bg-white shadow-sm">
            <h5 className="font-semibold mb-3">Disease Products (ready to use)</h5>
            <DiseaseSelect
              inline={true}
              visible={true}
              onHide={() => { /* no-op for inline rendering */ }}
              fetchDiseases={getAllDiseases}
              onImport={(items, opts) => {
                if (medicineHook.bulkImportDiseaseProducts) {
                  medicineHook.bulkImportDiseaseProducts(items, opts);
                }
              }}
            />
          </div>
        </section>

        {/* --- SECOND SECTION: Medicines + Disease Products (side-by-side) --- */}
        <section className="">
          {/* Medicines take two columns on large screens */}
          <div className="border rounded-lg p-3 bg-white shadow-sm">
            <MedicineTable
              selectedMedicines={medicineHook.selectedMedicines}
              rowOptions={medicineHook.rowOptions}
              baseOptions={medicineHook.baseOptions}
              stockFilters={medicineHook.stockFilters}
              loadingStates={medicineHook.loadingStates}
              rowHasMore={medicineHook.rowHasMore}
              unitOptions={[
                { label: 'Product', value: 'product' },
                { label: 'Individual Pieces', value: 'subUnit' }
              ]}
              onMedicineUpdate={handleMedicineUpdate}
              onLoadStockLazy={medicineHook.loadStockLazy}
              onLoadMore={medicineHook.loadMoreMedicines}
              onAddMedicine={handleAddMedicine}
              onRemoveMedicine={handleRemoveMedicine}
              loadInitialOptions={medicineHook.loadInitialOptions}
              updateMedicineSelection={medicineHook.updateMedicineSelection}
              showGlobalToast={showGlobalToast}
            />
          </div>


        </section>

        {/* --- THIRD SECTION: Procedures --- */}
        <section className="border rounded-lg p-3 bg-white">
          <h5 className="font-semibold mb-3">Procedures</h5>
          <ProcedureTable
            selectedProcedures={procedureData.selectedProcedures}
            availableProcedures={procedureData.availableProcedures}
            allProcedures={procedureData.allProcedures}
            procedureFilters={procedureData.procedureFilters}
            onProcedureUpdate={procedureData.updateProcedure}
            onLoadProceduresLazy={procedureData.loadProceduresLazy}
            onAddProcedure={procedureData.addProcedure}
            onRemoveProcedure={procedureData.removeProcedure}
          />
        </section>
        {/* Validation Summary */}
        {(validation.isSubmitDisabled||!doctorComment.trim()) && (
          <div className="bg-orange-50 border border-orange-200 rounded p-3">
            <h5 className="text-orange-800 font-semibold mb-2">Required Fields Missing:</h5>
            <ul className="text-orange-700 text-sm space-y-1">
              {!doctorComment.trim() && <li>• Doctor comments are required</li>}
              {validation.nothingSelected && <li>• At least one medicine or procedure must be selected</li>}
              {validation.medicineErrors.length > 0 && (
                <li>
                  • Medicine issues:
                  <ul className="ml-4 mt-1 list-disc">
                    {validation.medicineErrors.map((err) => {
                      const med = medicineHook.selectedMedicines[err.index];
                      const name = med?.product_name || `Row ${err.index + 1}`;
                      return (
                        <li key={err.index}>
                          <strong>{name}</strong>: {err.errors.join(', ')}
                        </li>
                      );
                    })}
                  </ul>
                </li>
              )}
              {validation.procedureErrors.length > 0 && <li>• Some procedures have incomplete information</li>}
            </ul>
          </div>
        )}

        {/* --- FIFTH SECTION: Previous Appointments --- */}
        {selectedPatientAppointments?.length > 0 && (
          <section className="border rounded-lg p-3 bg-gray-50">
            <h5 className="font-semibold mb-3">Previous Appointments</h5>
            <PreviousAppointments appointments={selectedPatientAppointments} />
          </section>
        )}

      </div>
    </Dialog>
  );
};


const DiseaseSelect = ({ visible, onHide, fetchDiseases, onImport, inline = false }) => {
  const [diseases, setDiseases] = useState([]);
  const [loading, setLoading] = useState(false);
  const [fetchingStock, setFetchingStock] = useState(false);
  const [selectedDiseaseId, setSelectedDiseaseId] = useState(null);
  const [productRows, setProductRows] = useState([]);
  const [append, setAppend] = useState(true);
  const [mergeDuplicates, setMergeDuplicates] = useState(true);
  const [filterText, setFilterText] = useState('');

  useEffect(() => {
    // load diseases when visible (or if inline and mounting)
    if (!visible && !inline) return;
    let mounted = true;
    const load = async () => {
      setLoading(true);
      try {
        if (typeof fetchDiseases === 'function') {
          const resp = await fetchDiseases();
          if (mounted) setDiseases(resp?.diseases ?? []);
        } 
      } catch (err) {
        console.error('Failed to load diseases', err);
        if (mounted) setDiseases([]);
      } finally {
        if (mounted) setLoading(false);
      }
    };
    load();
    return () => { mounted = false; };
  }, [visible, inline]);

  useEffect(() => {
    if (!selectedDiseaseId) {
      setProductRows([]);
      return;
    }
    const disease = diseases.find((d) => d._id === selectedDiseaseId || d.id === selectedDiseaseId || d.diseaseId === selectedDiseaseId);
    if (!disease) { setProductRows([]); return; }

    const rows = (disease.products || []).map((p, i) => {
      const prod = p.product || {};
      const stockId = prod?.stockId || prod?._id || p.productId || '';
      return {
        __originalIndex: i,
        stock_id: stockId,
        productId: p.productId || prod?.productId || prod?._id || '',
        product_name: prod?.name || p.product_name || stockId,
        quantity: Number(p.quantity ?? 1),
        unit: p.unit || p.unitType || 'product',
        packing: prod?.packing ?? 0,
        totalStock: prod?.currentStock ?? prod?.totalStock ?? 0,
        totalPacking: prod?.totalPacking ?? 0,
        batchNumber: prod?.batchNumber,
        expiryDate: prod?.expiryDate,
        productObj: prod,
        _stockLoading: true,
      };
    });

    setProductRows(rows);

    const stockIds = rows.map((r) => r.stock_id).filter(Boolean);
    if (stockIds.length === 0) {
      // No valid stock IDs — treat all rows as unavailable
      setProductRows((prev) => prev.map((r) => ({ ...r, totalStock: 0, totalPacking: 0, _stockLoading: false })));
      return;
    }

    setFetchingStock(true);
    stockApi.getByIds(stockIds)
      .then(({ stocks = [] }) => {
        const stockMap = new Map(stocks.map((s) => [s.stock_id, s]));
        setProductRows((prev) =>
          prev.map((r) => {
            const live = stockMap.get(r.stock_id);
            // Stock not found in DB anymore (deleted) → treat as out of stock
            if (!live) return { ...r, totalStock: 0, totalPacking: 0, _stockLoading: false, quantity: 1 };
            const liveTotalStock = Number(live.totalStock ?? 0);
            const liveTotalPacking = Number(live.totalPacking ?? 0);
            const isPiece = r.unit === 'piece' || r.unit === 'subUnit';
            const max = isPiece ? liveTotalPacking : liveTotalStock;
            const clampedQty = max > 0 ? Math.min(Math.max(1, Number(r.quantity || 1)), max) : 0;
            return {
              ...r,
              totalStock: liveTotalStock,
              totalPacking: liveTotalPacking,
              packing: Number(live.packing ?? r.packing ?? 0),
              batchNumber: live.batchNumber ?? r.batchNumber,
              quantity: clampedQty,
              _stockLoading: false,
            };
          })
        );
      })
      .catch((err) => {
        console.error('Failed to fetch real-time stock', err);
        // On API error, mark all as 0 stock to be safe — user can retry by reselecting disease
        setProductRows((prev) => prev.map((r) => ({ ...r, totalStock: 0, totalPacking: 0, _stockLoading: false })));
      })
      .finally(() => setFetchingStock(false));
  }, [selectedDiseaseId, diseases]);

  const maxFor = (row) => {
    const isPiece = row?.unit === 'piece' || row?.unit === 'subUnit';
    return isPiece ? Number(row?.totalPacking || 0) : Number(row?.totalStock || 0);
  };

  const onChangeQuantity = (idx, val) => {
    setProductRows(prev => {
      const next = [...prev];
      const row = next[idx];
      const max = maxFor(row);
      const requested = Math.max(1, Number(val ?? 1));
      const clamped = max > 0 ? Math.min(requested, max) : 0;
      next[idx] = { ...row, quantity: clamped };
      return next;
    });
  };

  const onChangeUnit = (idx, val) => {
    setProductRows(prev => {
      const next = [...prev];
      const row = next[idx];
      const updated = { ...row, unit: val };
      const max = maxFor(updated);
      if (max > 0 && updated.quantity > max) updated.quantity = max;
      next[idx] = updated;
      return next;
    });
  };

  const onRemoveRow = (idx) => setProductRows(prev => prev.filter((_, i) => i !== idx));

  const filteredRows = productRows.filter((r) => {
    if (!filterText) return true;
    const t = filterText.toLowerCase();
    return (
      String(r.product_name ?? '').toLowerCase().includes(t) ||
      String(r.batchNumber ?? '').toLowerCase().includes(t) ||
      String(r.stock_id ?? '').toLowerCase().includes(t)
    );
  });

  const handleImport = () => {
    if (!onImport) return;
    const items = productRows.map((r) => ({
      product: { ...r.productObj, totalStock: r.totalStock, totalPacking: r.totalPacking, packing: r.packing },
      productId: r.productId || r.productObj?._id,
      stockId: r.stock_id,
      quantity: r.quantity,
      unit: r.unit,
      batchNumber: r.batchNumber,
      expiryDate: r.expiryDate,
      product_name: r.product_name,
      productObj: { ...r.productObj, totalStock: r.totalStock, totalPacking: r.totalPacking, packing: r.packing },
    }));
    const opts = { append, mergeDuplicates, disease: diseases.find((d) => d._id === selectedDiseaseId) || null };
    onImport(items, opts);
    onHide?.();
    setSelectedDiseaseId('')
  };

  const importableCount = productRows.filter((r) => r.totalStock > 0).length;
  const skippedCount = productRows.filter((r) => r.totalStock === 0 && !r._stockLoading).length;

  const FooterButtons = () => (
    <div className="flex justify-end gap-2 mt-3">
      <div className="flex items-center gap-3 mr-auto">
        <label>Append</label>
        <input type="checkbox" checked={append} onChange={(e) => setAppend(e.target.checked)} />
        <label className="ml-3">Merge duplicates</label>
        <input type="checkbox" className="ml-1" checked={mergeDuplicates} onChange={(e) => setMergeDuplicates(e.target.checked)} />
        {skippedCount > 0 && (
          <span className="text-orange-600 text-sm ml-3">
            {skippedCount} out-of-stock item(s) will be skipped
          </span>
        )}
      </div>
      <Button label="Cancel" onClick={onHide} severity="secondary" />
      <Button
        label={`Import${importableCount > 0 ? ` (${importableCount})` : ''}`}
        onClick={handleImport}
        disabled={!importableCount || fetchingStock}
        loading={fetchingStock}
      />
    </div>
  );

  const content = (
    <div>
      <div className="flex gap-2 items-center mb-3">
        <div className="w-1/2 relative">
          <select
            value={selectedDiseaseId || ''}
            onChange={(e) => setSelectedDiseaseId(e.target.value || null)}
            className="w-full p-2 rounded select focus:outline-none bg-blue-500 text-white"
          >
            <option value="">{loading ? 'Loading diseases...' : 'Select Disease'}</option>
            {diseases.map((d) => (
              <option key={d._id || d.id} value={d._id}>{d.diseaseName || d.name}</option>
            ))}
          </select>
          {fetchingStock && (
            <span className="absolute right-8 top-2 text-white text-xs">Fetching stock...</span>
          )}
        </div>

        <input
          placeholder="Filter product name / batch / id..."
          value={filterText}
          onChange={(e) => setFilterText(e.target.value)}
          className="w-1/2 p-2 border rounded"
        />
      </div>

      <div className="overflow-auto" style={{ maxHeight: '300px' }}>
        <table className="w-full border-collapse border">
          <thead>
            <tr>
              <th className="p-2 text-left">Medicine</th>
              <th className="p-2 text-left">Batch</th>
              <th className="p-2 text-left">Stock</th>
              <th className="p-2 text-left">Quantity</th>
              <th className="p-2 text-left">Unit</th>
              <th className="p-2 text-left">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredRows.map((r, idx) => {
              const isOutOfStock = !r._stockLoading && r.totalStock === 0;
              return (
              <tr key={r.stock_id || `${r.productId}-${idx}`} className={`border-t ${isOutOfStock ? 'bg-red-50 opacity-70' : ''}`}>
                <td className="p-2">
                  {r.product_name || r.productObj?.name || r.stock_id}
                  {isOutOfStock && <span className="ml-2 text-xs text-red-600 font-semibold">(Out of Stock)</span>}
                </td>
                <td className="p-2">{r.batchNumber ?? '-'}</td>
                <td className="p-2">
                  {r._stockLoading
                    ? <span className="text-gray-400 text-xs">loading...</span>
                    : <span className={isOutOfStock ? 'text-red-600 font-semibold' : ''}>{r.totalStock}</span>
                  }
                </td>
                <td className="p-2 w-32">
                  <input type="number" min={1} value={r.quantity} onChange={(e) => onChangeQuantity(idx, e.target.value)} className="w-full p-1 border rounded" disabled={isOutOfStock} />
                </td>
                <td className="p-2 w-40">
                  <select value={r.unit} onChange={(e) => onChangeUnit(idx, e.target.value)} className="p-1 border rounded" disabled={isOutOfStock}>
                    <option value="product">Product</option>
                    <option value="piece">Piece</option>
                  </select>
                </td>
                <td className="p-2">
                  <Button icon="pi pi-trash" className="p-button-rounded p-button-danger" onClick={() => onRemoveRow(idx)} tooltip="Remove" />
                </td>
              </tr>
              );
            })}
            {!filteredRows.length && (
              <tr>
                <td colSpan={6} className="p-2 text-center text-sm text-gray-500">No products found for selected disease.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Footer controls */}
      <FooterButtons />
    </div>
  );

  if (inline) {
    return <div>{content}</div>;
  }

  return (
    <Dialog header="Import Disease Products" visible={visible} style={{ width: '60rem' }} modal onHide={onHide} footer={null}>
      {content}
    </Dialog>
  );
};

export default DiseaseSelect;
