const { dbDoctors } = require("../db/config");
const { logError } = require("../utils/logger");
const { v4: uuid } = require("uuid");

const createDoctor = async (req, res) => {
  try {
    const newDoctor = {
      _id: uuid(),
      name: req.body.doctorName,
      specialization: req.body.specialization,
      username: req.body.username,
      password: req.body.password,
      role: req.body.role,
      createdBy: req.user._id,
      createdAt: new Date().toISOString(),
    };

    if (req.user.role !== "admin") {
      newDoctor.admin = req.user.adminId;
    }

    await dbDoctors.put(newDoctor);

    res.status(201).json({
      message: "Doctor created successfully",
      doctor: newDoctor,
    });
  } catch (err) {
    logError("DOCTOR CONTROLLER - CREATE DOCTOR: ", err.message);
    console.error(err.message);
    res
      .status(500)
      .json({ message: "Error creating doctor", error: err.message });
  }
};
const getDoctors = async (req, res) => {
  try {
    let key = req.user._id;
    if (req.user.role !== "admin") {
      key = req.user.adminId;
    }

    const page = parseInt(req.query.page) || 0; // Current page
    const rows = parseInt(req.query.rows) || 10; // Rows per page
    const sortField = req.query.sortField || "name"; // Default sort field
    const sortOrder = req.query.sortOrder === "1" ? 1 : -1; // 1 for ascending, -1 for descending
    const filter = req.query.filter?.toLowerCase() || ""; // Global filter value

    // Fetch doctors with pagination
    const result = await dbDoctors.query("doctors/byAdminOrStaff", {
      key: key,
      include_docs: true,
    });

    // Map doctors 
    let doctors = result.rows.map((row) => {
      const doctor = row.doc;
      return doctor;
    });

    // Apply global filter
    if (filter) {
      doctors = doctors.filter(
        (doctor) =>
          doctor.name.toLowerCase().includes(filter)
      );
    }

    // Sort doctors based on sortField and sortOrder
    doctors = doctors.sort((a, b) => {
      const aValue = a[sortField]?.toString().toLowerCase() || "";
      const bValue = b[sortField]?.toString().toLowerCase() || "";

      if (aValue < bValue) return -1 * sortOrder;
      if (aValue > bValue) return 1 * sortOrder;
      return 0;
    });

    // Paginate sorted and filtered doctors
    const paginatedDoctors = doctors.slice(page * rows, (page + 1) * rows);

    res.status(200).json({
      doctors: paginatedDoctors,
      totalDoctors: doctors.length,
    });
  } catch (err) {
    logError("Error fetching doctors:", err);
    console.error("Error fetching doctors:", err);
    res.status(500).json({ message: "Error fetching doctors", error: err.message });
  }
};

const getDoctorById = async (req, res) => {
  try {
    let key = req.user._id;
    if (req.user.role !== "admin") {
      key = req.user.adminId;
    }

    const doctorId = req.params.id;

    const result = await dbDoctors.query("doctors/byUserIdAndId", {
      key: [key, doctorId],
      include_docs: true,
    });

    if (result.rows.length === 0) {
      return res.status(404).json({ message: "Doctor not found" });
    }

    const doctor = result.rows[0].doc;
    res.status(200).json({ doctor });
  } catch (err) {
    logError("DOCTOR CONTROLLER - GET DOCTOR BY ID: ", err.message);
    console.error(err.message);
    res
      .status(500)
      .json({ message: "Error fetching doctor", error: err.message });
  }
};

const editDoctor = async (req, res) => {
  try {
    let key = req.user._id;
    if (req.user.role !== "admin") {
      key = req.user.adminId;
    }

    const doctorId = req.params.id;

    // 1. Get and update the doctor itself
    const result = await dbDoctors.query("doctors/byUserIdAndId", {
      key: [key, doctorId],
      include_docs: true,
    });

    if (result.rows.length === 0) {
      return res.status(404).json({ message: "Doctor not found" });
    }

    const doctor = result.rows[0].doc;

    const updatedDoctor = {
      ...doctor,
      name: req.body.doctorName || doctor.name,
      specialization: req.body.specialization,
      username: req.body.username,
      password: req.body.password,
      role: req.body.role,
      _rev: doctor._rev,
      updatedAt: new Date().toISOString(),
    };

    await dbDoctors.put(updatedDoctor);



    res.status(200).json({
      message: "Doctor updated successfully",
      doctor: updatedDoctor,
    });
  } catch (err) {
    logError("DOCTOR CONTROLLER - EDIT DOCTOR: ", err.message);
    console.error(err.message);
    res
      .status(500)
      .json({ message: "Error editing doctor", error: err.message });
  }
};

const deleteDoctor = async (req, res) => {
  try {
    let key = req.user._id;
    if (req.user.role !== "admin") {
      key = req.user.adminId;
    }

    const doctorId = req.params.id;

    // Fetch the doctor to ensure it exists and belongs to the user/admin
    const result = await dbDoctors.query("doctors/byUserIdAndId", {
      key: [key, doctorId],
      include_docs: true,
    });

    if (result.rows.length === 0) {
      return res.status(404).json({ message: "Doctor not found" });
    }

    const doctor = result.rows[0].doc;
    // Proceed to delete the doctor 
    await dbDoctors.remove(doctor);

    res.status(200).json({ message: "Doctor deleted successfully." });
  } catch (err) {
    logError("DOCTOR CONTROLLER - DELETE DOCTOR: ", err.message);
    console.error(err.message);
    res
      .status(500)
      .json({ message: "Error deleting doctor", error: err.message });
  }
};
module.exports = {
  createDoctor,
  getDoctors,
  getDoctorById,
  editDoctor,
  deleteDoctor,
};
