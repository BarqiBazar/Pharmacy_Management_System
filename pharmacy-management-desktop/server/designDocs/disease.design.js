const diseaseDesignDoc = {
  _id: "_design/diseases",
  views: {
    // List diseases by admin/staff key (consistent with your Category flow)
    byAdminOrStaff: {
      map: function (doc) {
        if (!doc._deleted) {
          if (doc.admin) {
            emit(doc.admin, doc);
          } else if (doc.createdBy) {
            emit(doc.createdBy, doc);
          }
        }
      }.toString(),
    },

    // Lookup a disease by [adminOrCreatedBy, diseaseId]
    byUserIdAndId: {
      map: function (doc) {
        if (!doc._deleted) {
          if (doc.admin && doc._id) {
            emit([doc.admin, doc._id], doc);
          } else if (doc.createdBy && doc._id) {
            emit([doc.createdBy, doc._id], doc);
          }
        }
      }.toString(),
    },
  },
};

module.exports = {
  diseaseDesignDoc,
};
