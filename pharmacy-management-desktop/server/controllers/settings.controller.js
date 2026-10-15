const { v4: uuidv4 } = require("uuid");
const { dbSettings, dbAppointments } = require("../db/config");

const createSettings = async (req, res) => {
  const {
    clinicName,
    clinicLocation,
    clinicContactNumber,
    clinicSecondContactNumber,
    licenseNumber,
    expiryPolicy,
    logo,
    appointmentGap,
    appointmentStartTime,
    appointmentEndTime,
    backupFrequency,
  } = req.body;

  try {
    const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;

    const VALID_BACKUP_FREQUENCIES = ["off", "daily", "weekly", "monthly"];

    if (!timeRegex.test(appointmentStartTime) || !timeRegex.test(appointmentEndTime)) {
      return res.status(400).json({
        message: "Invalid time format! Use HH:MM in 24-hour format.",
      });
    }

    const [startHour, startMinute] = appointmentStartTime.split(":").map(Number);
    const [endHour, endMinute] = appointmentEndTime.split(":").map(Number);

    if (startHour > endHour || (startHour === endHour && startMinute >= endMinute)) {
      return res.status(400).json({
        message: "Appointment start time must be before end time.",
      });
    }

    let key = req.user.role !== "admin" ? req.user.adminId : req.user._id;

    // Fetch existing settings
    const result = await dbSettings.query("settings/byUserId", {
      key: key,
      include_docs: true,
    });

    let existingDoc = result.rows.length > 0 ? result.rows[0].doc : null;

    if (existingDoc) {
      // Fetch count of booked appointments that use the current settings
      const bookedAppointments = await dbAppointments.query("appointments/byGapAndStatus", {
        key: [key, existingDoc.appointmentGap, "booked"],
        include_docs: true,
      });

      const bookedCount = bookedAppointments.rows.length;

      // Prevent changes if booked appointments exist
      if (bookedCount > 0) {
        if (appointmentGap !== existingDoc.appointmentGap) {
          return res.status(400).json({
            message: `Cannot change Appointment Gap as ${bookedCount} appointments are already booked using the current gap.`,
          });
        }

        if (appointmentStartTime !== existingDoc.appointmentStartTime || 
            appointmentEndTime !== existingDoc.appointmentEndTime) {
          return res.status(400).json({
            message: `Cannot change Appointment Start or End Time as ${bookedCount} appointments are already booked using the current settings.`,
          });
        }
      }
    }

    const settingsData = {
      _id: existingDoc ? existingDoc._id : uuidv4(),
      createdBy: req.user._id,
      clinicName: clinicName || existingDoc?.clinicName,
      clinicLocation: clinicLocation || existingDoc?.clinicLocation,
      clinicContactNumber: clinicContactNumber || existingDoc?.clinicContactNumber,
      clinicSecondContactNumber: clinicSecondContactNumber || existingDoc?.clinicSecondContactNumber,
      licenseNumber: licenseNumber || existingDoc?.licenseNumber || "",  // pharmacy drug-license #
      expiryPolicy: expiryPolicy || existingDoc?.expiryPolicy || "warn", // "warn" | "block" expired at checkout
      backupFrequency: VALID_BACKUP_FREQUENCIES.includes(backupFrequency)
        ? backupFrequency
        : existingDoc?.backupFrequency || "off", // "off" | "daily" | "weekly" | "monthly"
      appointmentGap,
      appointmentStartTime,
      appointmentEndTime,
      logo,
      createdAt: new Date().toISOString(),
    };

    if (existingDoc) {
      await dbSettings.put({ ...existingDoc, ...settingsData });
    } else {
      await dbSettings.put(settingsData);
    }

    res.status(200).json({ message: "Settings saved successfully" });
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ message: "An error occurred while saving settings." });
  }
};

const getSettings = async (req, res) => {
  try {
    let key = req.user.role !== "admin" ? req.user.adminId : req.user._id;

    const result = await dbSettings.query("settings/byUserId", {
      key: key,
      include_docs: true,
    });

    let settings = result.rows.length > 0 ? result.rows[0].doc : null;

    if (!settings) {
      return res.json({
        settings: {
          clinicName: "",
          clinicLocation: "",
          clinicContactNumber: "",
          clinicSecondContactNumber: "",
          licenseNumber: "",
          expiryPolicy: "warn",
          backupFrequency: "off",
          appointmentGap: 5,
          appointmentStartTime: "09:00",
          appointmentEndTime: "16:00",
          logo: "",
          isDefault: true,
        },
        bookedAppointmentsCount: 0,
      });
    }

    // Fetch count of booked appointments using the current appointment settings
    const bookedAppointments = await dbAppointments.query("appointments/byGapAndStatus", {
      key: [key, settings.appointmentGap, "booked"],
      include_docs: false,
    });

    const bookedCount = bookedAppointments.rows.length;

    res.json({
      settings,
      bookedAppointmentsCount: bookedCount
    });
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ message: "An error occurred while fetching settings." });
  }
};



module.exports = {
  createSettings,
  getSettings,
};
