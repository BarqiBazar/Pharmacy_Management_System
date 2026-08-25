const { dbProcedures } = require("../db/config");
const { logError } = require("../utils/logger");
const { v4: uuid } = require("uuid");

/**
 * Create a new procedure
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
const createProcedure = async (req, res) => {
    try {
        let userId = req.user._id;
        if (req.user.role !== "admin") {
            userId = req.user.adminId;
        }

        const { name, types, fees } = req.body;

        const procedureId = uuid();

        const procedure = {
            _id: procedureId,
            name,
            types,
            fees,
            createdBy: userId,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
        };

        // Save procedure to database
        await dbProcedures.put(procedure);

        return res.status(201).json({
            message: "Procedure created successfully!",
        });
    } catch (error) {
        logError("PROCEDURE CONTROLLER - CREATE PROCEDURE: Failed to create procedure", error);
        return res.status(500).json({
            success: false,
            message: "An error occurred while creating the procedure."
        });
    }
};

/**
 * Get all procedures
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
const getProcedures = async (req, res) => {
    try {
        let key = req.user._id;
        if (req.user.role !== "admin") {
            key = req.user.adminId
        }
        const page = parseInt(req.query.page) || 0; // Current page
        const rows = parseInt(req.query.rows) || 10; // Rows per page
        const sortField = req.query.sortField || "name"; // Default sort field
        const sortOrder = req.query.sortOrder === "1" ? 1 : -1; // 1 for ascending, -1 for descending
        const filter = req.query.filter?.toLowerCase() || ""; // Global filter value

        const result = await dbProcedures.query("procedures/byAdminOrStaff", {
            key,
            include_docs: true
        });
        let procedures = result.rows.map(row => row.doc);

        // Apply global filter
        if (filter) {
            procedures = procedures.filter(
                (procedure) =>
                    procedure.name.toLowerCase().includes(filter)
            );
        }

        // Sort categories based on sortField and sortOrder
        procedures = procedures.sort((a, b) => {
            const aValue = a[sortField]?.toString().toLowerCase() || "";
            const bValue = b[sortField]?.toString().toLowerCase() || "";

            if (aValue < bValue) return -1 * sortOrder;
            if (aValue > bValue) return 1 * sortOrder;
            return 0;
        });
        const paginatedProcedures = procedures.slice(page * rows, (page + 1) * rows);

        res.status(200).json({
            procedures: paginatedProcedures,
            totalProcedures: procedures.length, // Total categories after filtering
        });

    } catch (error) {
        logError("PROCEDURE CONTROLLER - GET PROCEDURES: Failed to fetch procedures", error);
        console.log(error)
        return res.status(500).json({
            error: "An error occurred while fetching procedures."
        });
    }
};

/**
 * Update a procedure
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
const updateProcedure = async (req, res) => {
    try {
        let key = req.user._id;
        if (req.user.role !== "admin") {
            key = req.user.adminId;
        }

        const procedureId = req.params.id;

        const result = await dbProcedures.query("procedures/byUserIdAndId", {
            key: [key, procedureId],
            include_docs: true,
        });

        if (result.rows.length === 0) {
            return res.status(404).json({ message: "Procedure not found" });
        }

        const procedure = result.rows[0].doc;

        const updatedProcedure = {
            ...procedure,
            name: req?.body?.name || procedure?.name,
            types: req?.body?.types || procedure?.types,
            fees: req?.body?.fees || procedure?.fees,
            _rev: procedure?._rev,
            updatedAt: new Date().toISOString(),
        };

        await dbProcedures.put(updatedProcedure);

        return res.status(200).json({
            message: "Procedure updated successfully!",
        });
    } catch (error) {
        logError("PROCEDURE CONTROLLER - UPDATE PROCEDURE: Failed to update procedure", error);
        if (error.status === 404) {
            return res.status(404).json({
                success: false,
                message: "Procedure not found."
            });
        }
        return res.status(500).json({
            success: false,
            message: "An error occurred while updating the procedure."
        });
    }
};

const deleteProcedure = async (req, res) => {
    try {
        let key = req.user._id;
        if (req.user.role !== "admin") {
            key = req.user.adminId;
        }

        const procedureId = req.params.id;

        const result = await dbProcedures.query("procedures/byUserIdAndId", {
            key: [key, procedureId],
            include_docs: true,
        });

        if (result.rows.length === 0) {
            return res.status(404).json({ message: "Procedure not found" });
        }

        const procedure = result.rows[0].doc;

        await dbProcedures.remove(procedure);

        res.status(200).json({
            message:
                "Procedure deleted successfully.",
        });
    } catch (err) {
        logError("PROCEDURE CONTROLLER - DELETE PROCEDURE: ", err.message);
        console.error(err.message);
        res
            .status(500)
            .json({ message: "Error deleting procedure", error: err.message });
    }
};


module.exports = {
    createProcedure,
    getProcedures,
    updateProcedure,
    deleteProcedure
};
