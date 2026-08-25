import React, { useEffect, useContext, useState, useCallback, useRef } from 'react';
import { useAuth } from '../../../../hooks/useAuth';
import { useFeaturePermission } from '../../../../hooks/useFeaturePermission';
import { GlobalToastContext } from '../../../../providers/GlobalToastProvider';

// Import hooks
import { useAppointmentFilters } from '../../hooks/ViewAppointmenthooks/useAppointmentFilters';
import { useAppointmentData } from '../../hooks/ViewAppointmenthooks/useAppointmentData';
import { useAppointmentActions } from '../../hooks/ViewAppointmenthooks/useAppointmentActions';
import { useStaffData } from '../../hooks/useStaffData';
import { useDialogState } from '../../hooks/Performancehooks/useDialogState';

// Import components
import { AppointmentTable } from './AppointmentTable/AppointmentTable';
import { TreatmentDialog } from '../../components/ViewAppointment/TreatmentDialog/TreatmentDialog';
import ViewAppointmentDialog from './ViewAppointmentDialog';
import { EditAppointmentDialog } from '../EditAppointmentDialog';
import { DeleteAppointmentDialog } from '../DeleteAppointmentDialog';

// Import transaction hook for treatment completion
import { useTransaction } from '@/features/transaction/hooks/useTransaction';

const ViewAppointments = () => {
  const { userPermissions, isAdmin } = useAuth();
  const { canFeature } = useFeaturePermission();
  const { showGlobalToast } = useContext(GlobalToastContext);

  const [selectedPatientAppointments, setSelectedPatientAppointments] = useState([]);

  const filters      = useAppointmentFilters();
  const appointmentData = useAppointmentData(showGlobalToast);
  const staffData    = useStaffData(isAdmin);
  const dialogs      = useDialogState();
  const { createPendingTransaction } = useTransaction();

  // Ref that always holds the latest filters — used by the stale-closure-safe refresh callback
  const filtersRef          = useRef(filters.filters);
  const debouncedFilterRef  = useRef(filters.debouncedFilterValue);
  useEffect(() => { filtersRef.current = filters.filters; },         [filters.filters]);
  useEffect(() => { debouncedFilterRef.current = filters.debouncedFilterValue; }, [filters.debouncedFilterValue]);

  // Stable refresh callback — always reads latest filter state via refs
  const refreshCurrentPage = useCallback(() => {
    const f  = filtersRef.current;
    const df = debouncedFilterRef.current;
    appointmentData.loadAppointments(
      f.first / f.rows,
      f.rows,
      f.sortField,
      f.sortOrder,
      df,
      f.sortStatus,
      f.doctorFilter
    );
  }, [appointmentData.loadAppointments]);

  const appointmentActions = useAppointmentActions(showGlobalToast, refreshCurrentPage);

  const permissions = {
    isAdmin,
    canEdit:           isAdmin || userPermissions?.appointments?.edit,
    canDelete:         isAdmin || userPermissions?.appointments?.delete,
    canOpenTreatment:  canFeature("appointments", "openTreatmentDialog"),
  };

  // Reload from page 0 whenever any filter/sort changes
  // Also resets pagination so the DataTable UI stays in sync
  useEffect(() => {
    filters.updatePagination(0, filters.filters.rows);
    appointmentData.loadAppointments(
      0,
      filters.filters.rows,
      filters.filters.sortField,
      filters.filters.sortOrder,
      filters.debouncedFilterValue,
      filters.filters.sortStatus,
      filters.filters.doctorFilter
    );
  }, [
    filters.filters.rows,
    filters.filters.sortField,
    filters.filters.sortOrder,
    filters.debouncedFilterValue,
    filters.filters.sortStatus,
    filters.filters.doctorFilter,
  ]);

  // Event Handlers
  const handlePageChange = useCallback((event) => {
    const pageIndex = event.first / event.rows;
    filters.updatePagination(event.first, event.rows);
    appointmentData.loadAppointments(
      pageIndex,
      event.rows,
      filters.filters.sortField,
      filters.filters.sortOrder,
      filters.debouncedFilterValue,
      filters.filters.sortStatus,
      filters.filters.doctorFilter
    );
  }, [filters, appointmentData]);

  const handleSort = useCallback((event) => {
    const { sortField: sf, sortOrder: so } = event;

    if (sf === 'appointmentStatus') {
      const newSortStatus = filters.filters.sortStatus === 'bookedFirst'
        ? 'completedFirst'
        : 'bookedFirst';

      filters.updateFilter('sortStatus', newSortStatus);
      filters.updateSort(null, null);

      appointmentData.loadAppointments(
        filters.filters.first / filters.filters.rows,
        filters.filters.rows,
        null,
        null,
        filters.debouncedFilterValue,
        newSortStatus,
        filters.filters.doctorFilter
      );
      return;
    }

    filters.updateSort(sf, so);
    appointmentData.loadAppointments(
      filters.filters.first / filters.filters.rows,
      filters.filters.rows,
      sf,
      so,
      filters.debouncedFilterValue,
      filters.filters.sortStatus,
      filters.filters.doctorFilter
    );
  }, [filters, appointmentData]);

  const handleAppointmentAction = useCallback(async (action, data) => {
    switch (action) {
      case 'treatment':
        appointmentActions.setSelectedAppointment(data);
        try {
          const patientAppointments = await appointmentActions.loadPatientAppointments(data?.patient_id);
          setSelectedPatientAppointments(patientAppointments || []);
        } catch {
          setSelectedPatientAppointments([]);
        }
        dialogs.openDialog('treatment');
        break;

      case 'view':
        appointmentActions.setSelectedAppointment(data);
        dialogs.openDialog('view');
        break;

      case 'edit':
        appointmentActions.setSelectedAppointment(data);
        dialogs.openDialog('edit');
        break;

      case 'delete':
        appointmentActions.setAppointmentToDelete(data);
        dialogs.openDialog('delete');
        break;

      default:
        console.warn(`Unknown action: ${action}`);
    }
  }, [appointmentActions, dialogs]);

  const handleTreatmentComplete = useCallback(async (treatmentData) => {
    try {
      await appointmentActions.handleUpdate(
        treatmentData.appointmentId,
        {
          medicines:     treatmentData.medicines,
          doctorComment: treatmentData.doctorComment,
          procedures:    treatmentData.procedures,
        }
      );

      if (treatmentData.medicines?.length > 0 || treatmentData.procedures?.length > 0) {
        const transactionDetails = {
          patient_id: appointmentActions.selectedAppointment?.patient_id,
          items:      treatmentData.medicines  || [],
          procedures: treatmentData.procedures || [],
        };
        try {
          await createPendingTransaction(transactionDetails);
        } catch (transactionError) {
          console.error('Transaction creation failed:', transactionError);
          showGlobalToast({
            severity: 'warn',
            summary:  'Partial Success',
            detail:   'Treatment saved but transaction creation failed. Please check inventory manually.',
          });
        }
      }

      dialogs.closeDialog('treatment');
      appointmentActions.setSelectedAppointment(null);
      setSelectedPatientAppointments([]);
    } catch (error) {
      console.error('Treatment completion failed:', error);
      showGlobalToast({
        severity: 'error',
        summary:  'Error',
        detail:   'Failed to complete treatment. Please try again.',
      });
      throw error;
    }
  }, [appointmentActions, createPendingTransaction, dialogs, showGlobalToast]);

  const handleEditComplete = useCallback(() => {
    dialogs.closeDialog('edit');
    appointmentActions.setSelectedAppointment(null);
    refreshCurrentPage();
  }, [appointmentActions, dialogs, refreshCurrentPage]);

  const handleDeleteConfirm = useCallback(async () => {
    try {
      await appointmentActions.handleDelete(appointmentActions.appointmentToDelete);
      dialogs.closeDialog('delete');
    } catch (error) {
      console.error('Delete failed:', error);
    }
  }, [appointmentActions, dialogs]);

  return (
    <>
      <AppointmentTable
        appointments={appointmentData.appointments}
        appointmentsCount={appointmentData.appointmentsCount}
        loading={appointmentData.loading}
        filters={filters.filters}
        staffMap={staffData.staffMap}
        staffOptions={staffData.staffOptions}
        permissions={permissions}
        onPageChange={handlePageChange}
        onSort={handleSort}
        onFilterChange={filters.updateFilter}
        onAppointmentAction={handleAppointmentAction}
      />

      <TreatmentDialog
        visible={dialogs.dialogs.treatment}
        onHide={() => {
          dialogs.closeDialog('treatment');
          appointmentActions.setSelectedAppointment(null);
          setSelectedPatientAppointments([]);
        }}
        selectedAppointment={appointmentActions.selectedAppointment}
        selectedPatientAppointments={selectedPatientAppointments}
        onComplete={handleTreatmentComplete}
        showGlobalToast={showGlobalToast}
      />

      <ViewAppointmentDialog
        visible={dialogs.dialogs.view}
        onHide={() => {
          dialogs.closeDialog('view');
          appointmentActions.setSelectedAppointment(null);
        }}
        selectedAppointment={appointmentActions.selectedAppointment}
        header={`${appointmentActions.selectedAppointment?.patient_ref || ''} - ${appointmentActions.selectedAppointment?.patient_name || 'Patient Details'}`}
        draggable={false}
        setViewAppointmentDialogVisible={() => {
          dialogs.closeDialog('view');
          appointmentActions.setSelectedAppointment(null);
        }}
      />

      <EditAppointmentDialog
        visible={dialogs.dialogs.edit}
        appointment={appointmentActions.selectedAppointment}
        onHide={() => {
          dialogs.closeDialog('edit');
          appointmentActions.setSelectedAppointment(null);
        }}
        onSave={handleEditComplete}
      />

      {/* isLoading from appointmentActions now correctly tracks delete/update operations */}
      <DeleteAppointmentDialog
        visible={!!appointmentActions.appointmentToDelete}
        onHide={() => {
          appointmentActions.setAppointmentToDelete(null);
          dialogs.closeDialog('delete');
        }}
        onDelete={handleDeleteConfirm}
        isLoading={appointmentActions.isLoading}
      />
    </>
  );
};

export default ViewAppointments;
