import React from 'react';
import { DataTable } from 'primereact/datatable';
import { Column } from 'primereact/column';

export const PreviousAppointments = ({ appointments }) => {
  const formatDate = (rowData) =>
    new Intl.DateTimeFormat('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    }).format(new Date(rowData.appointmentDate));

  const medicinesTemplate = (rowData) =>
    rowData.medicines && rowData.medicines.length > 0
      ? rowData.medicines.map(med => med?.product_name).join(', ')
      : 'N/A';

  const proceduresTemplate = (rowData) =>
    rowData.procedures && rowData.procedures.length > 0
      ? rowData.procedures.map(proc => proc?.name).join(', ')
      : 'N/A';

  return (
    <div className="border rounded p-4">
      <h4 className="font-semibold mb-4 text-center">Previous Appointments</h4>
      <DataTable
        value={appointments || []}
        paginator
        rows={10}
        stripedRows
        sortField="appointmentDate"
        sortOrder={1}
        showGridlines
        emptyMessage="No previous appointments found."
      >
        <Column 
          field="appointmentDate" 
          header="Date" 
          body={formatDate} 
          sortable 
        />
        <Column 
          field="appointmentReason" 
          header="Reason" 
          body={(rowData) => rowData.appointmentReason || 'N/A'} 
        />
        <Column 
          field="doctorComments" 
          header="Doctor Comments" 
          body={(rowData) => rowData.doctorComments || 'N/A'} 
        />
        <Column 
          field="medicines" 
          header="Medicines" 
          body={medicinesTemplate} 
        />
        <Column 
          field="procedures" 
          header="Procedures" 
          body={proceduresTemplate} 
        />
      </DataTable>
    </div>
  );
};
