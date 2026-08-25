const transactionDesignDoc = {
  _id: "_design/transactions",
  views: {
    byAdminOrStaff: {
      map: function (doc) {
        if (!doc._deleted && doc.adminId) {
          emit(doc.adminId, doc);
        }
      }.toString(),
    },
    byUserIdAndId: {
      map: function (doc) {
        if (!doc._deleted) {
          const adminKey = doc.admin || doc.adminId;
          const creatorKey = doc.createdBy;
          const id = doc._id;

          // Allow lookup by admin OR creator
          if (adminKey) emit([adminKey, id], doc);
          if (creatorKey) emit([creatorKey, id], doc);
        }
      }.toString(),
    },
    byUserIdAndPendingStatus: {
      map: function (doc) {
        if (!doc._deleted && doc.status === "pending") {
          if (doc.admin) {
            emit(doc.admin, doc);
          } else if (doc.createdBy) {
            emit(doc.createdBy, doc);
          }
        }
      }.toString(),
    },
    byUserIdAndOrderNumberAndPendingStatus: {
      map: function (doc) {
        if (!doc._deleted && doc.status === "pending") {
          if (doc.admin) {
            emit([doc.admin, doc.orderNumber], doc);
          } else if (doc.createdBy) {
            emit([doc.createdBy, doc.orderNumber], doc);
          }
        }
      }.toString(),
    },
    byUserIdAndRefNo: {
      map: function (doc) {
        if (!doc._deleted) {
          if (doc.admin) {
            emit([doc.admin, doc.refNo], doc);
          } else if (doc.createdBy) {
            emit([doc.createdBy, doc.refNo], doc);
          }
        }
      }.toString(),
    },
    byCustomer: {
      map: function (doc) {
        if (!doc._deleted && doc.customer) {
          if (doc.admin) {
            emit([doc.admin, doc.customer, doc._id], doc);
          } else if (doc.createdBy) {
            emit([doc.createdBy, doc.customer, doc._id], doc);
          }
        }
      }.toString(),
    },
    byDateRange: {
      map: function (doc) {
        if (!doc._deleted && doc.createdAt) {
          const date = new Date(doc.createdAt).toISOString().split("T")[0];
          if (doc.admin) {
            emit([doc.admin, date], doc);
          } else if (doc.createdBy) {
            emit([doc.createdBy, date], doc);
          }
        }
      }.toString(),
    },
    // Phase 5 (khata): outstanding credit sales keyed by [tenant, customer].
    // Tenant key = adminId (falls back to admin/createdBy) so an admin sees
    // credit created by their staff too. Only emits rows with a balance due.
    creditByUserAndCustomer: {
      map: function (doc) {
        if (
          !doc._deleted &&
          doc.status !== "delete" &&
          doc.customer &&
          Number(doc.amountDue) > 0
        ) {
          var key = doc.adminId || doc.admin || doc.createdBy;
          if (key) emit([key, doc.customer], null);
        }
      }.toString(),
    },
  },
};

module.exports = {
  transactionDesignDoc,
};
