import { newest, todayIST } from "../compliance.js";

import PUCCertificate from "../models/PUCCertificate.js";
import Vehicle from "../models/Vehicle.js";

// Calculate expiry date: 6 calendar months after test date.
const calculateExpiryDate = (testDate) => {
  const [year, month, day] = testDate.split("-").map(Number);

  const targetMonth = month - 1 + 6;
  const targetYear = year + Math.floor(targetMonth / 12);
  const finalMonth = targetMonth % 12;

  const lastDay = new Date(
    Date.UTC(targetYear, finalMonth + 1, 0)
  ).getUTCDate();

  return new Date(
    Date.UTC(targetYear, finalMonth, Math.min(day, lastDay))
  );
};

// Upload PUC certificate.
export const addPUC = async (req, res) => {
  try {
    const { registrationNumber, certificateNumber, testDate, co, hc } =
      req.body;

    if (
      !registrationNumber ||
      !certificateNumber ||
      !testDate ||
      co === undefined ||
      hc === undefined
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide all certificate details.",
      });
    }

    if (!req.file?.path) {
      return res.status(400).json({
        success: false,
        message: "Certificate file is missing.",
      });
    }

    const matches = await Vehicle.find({
      registrationNumber: registrationNumber.trim().toUpperCase(),
    }).limit(2);
    if (matches.length > 1) return res.status(409).json({message: "Multiple vehicles match. Resolve the duplicate registration before uploading."});
    const [vehicle] = matches;

    if (!vehicle) {
      return res.status(404).json({
        success: false,
        message: "Vehicle not found. Check the registration number.",
      });
    }

    const testDateObject = new Date(`${testDate}T00:00:00.000Z`);

    if (Number.isNaN(testDateObject.getTime()) || testDateObject > todayIST() || testDateObject.toISOString().slice(0,10) !== testDate) {
      return res.status(400).json({
        success: false,
        message: "Invalid test date.",
      });
    }

    const coValue = Number(co);
    const hcValue = Number(hc);

    if (
      !String(co).trim() || !String(hc).trim() || !Number.isFinite(coValue) ||
      !Number.isFinite(hcValue) ||
      coValue < 0 ||
      hcValue < 0
    ) {
      return res.status(400).json({
        success: false,
        message: "CO and HC readings must be valid non-negative numbers.",
      });
    }

    const expiryDate = req.body.expiryDate ? new Date(req.body.expiryDate) : calculateExpiryDate(testDate);
    if (!(expiryDate > testDateObject) || (req.body.expiryDate && expiryDate.toISOString().slice(0,10) !== req.body.expiryDate)) {
      return res.status(400).json({message: "Enter the expiry date printed on the certificate."});
    }

    const certificate = await PUCCertificate.create({
      user: vehicle.owner,
      vehicle: vehicle._id,
      certificateNumber: certificateNumber.trim(),
      testDate: testDateObject,
      expiryDate,
      co: coValue,
      hc: hcValue,
      certificateUrl: req.file.path,
      uploadedBy: req.user._id,
      centre: req.body.centre,
    });

    // A new PUC starts a new compliance cycle.
    if (vehicle.caughtByPolice && expiryDate >= todayIST()) {
      const latest = await PUCCertificate.findOne({vehicle:vehicle._id}).sort(newest).select("_id");
      if (latest?._id.equals(certificate._id)) {
        await Vehicle.findByIdAndUpdate(vehicle._id, { $set: { caughtByPolice:false } });
      }
    }

    return res.status(201).json({
      success: true,
      message: "PUC certificate uploaded successfully.",
      certificate,
    });
  } catch (error) {
    console.error("PUC Upload Error:", error);

    return res.status(error.code === 11000 ? 409 : 400).json({
      success: false,
      message:
        error.code === 11000
          ? "Certificate number already exists."
          : error.message,
    });
  }
};

// Get PUC certificates belonging to the logged-in user.
export const getPUCs = async (req, res) => {
  try {
    const certificates = await PUCCertificate.find({
      user: req.user._id,
    })
      .populate("vehicle")
      .sort(newest);

    return res.status(200).json({
      success: true,
      certificates,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Get vehicles forwarded to police after 10 complete grace days.
export const getOverdueVehicles = async (req, res) => {
  try {
    const todayUTC = todayIST().getTime();

    // Expiry must be earlier than the date 10 days before today.
    // Example: expiry Nov 10 is forwarded on Nov 21.
    const cutoffDate = new Date(todayUTC - 10 * 24 * 60 * 60 * 1000);

    const latestCertificates = await PUCCertificate.aggregate([
      {
        $sort: newest,
      },
      {
        $group: {
          _id: "$vehicle",
          certificate: { $first: "$$ROOT" },
        },
      },
      {
        $replaceRoot: {
          newRoot: "$certificate",
        },
      },
      {
        $match: {
          expiryDate: { $lt: cutoffDate },
        },
      },
      {
        $lookup: {
          from: "vehicles",
          localField: "vehicle",
          foreignField: "_id",
          as: "vehicle",
        },
      },
      {
        $unwind: "$vehicle",
      },
      {
        $match: {
          "vehicle.caughtByPolice": { $ne: true },
        },
      },
      {
        $lookup: {
          from: "users",
          localField: "user",
          foreignField: "_id",
          as: "owner",
        },
      },
      {
        $unwind: {
          path: "$owner",
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $sort: {
          expiryDate: 1,
        },
      },
      {
        $project: {
          certificateNumber: 1,
          testDate: 1,
          expiryDate: 1,
          vehicle: {
            _id: "$vehicle._id",
            registrationNumber: "$vehicle.registrationNumber",
            vehicleType: "$vehicle.vehicleType",
            manufacturer: "$vehicle.manufacturer",
            model: "$vehicle.model",
            caughtByPolice: "$vehicle.caughtByPolice",
          },
          owner: {
            _id: "$owner._id",
            name: "$owner.name",
            phone: "$owner.phone",
          },
        },
      },
    ]);

    return res.status(200).json({
      success: true,
      count: latestCertificates.length,
      vehicles: latestCertificates,
    });
  } catch (error) {
    console.error("Overdue Fetch Error:", error);

    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Police confirms that a vehicle has been caught.
export const markVehicleCaught = async (req, res) => {
  try {
    const vehicle = await Vehicle.findById(req.params.vehicleId);

    if (!vehicle) {
      return res.status(404).json({
        success: false,
        message: "Vehicle not found.",
      });
    }

    if (vehicle.caughtByPolice) {
      return res.status(409).json({
        success: false,
        message: "This vehicle has already been marked as caught.",
      });
    }

    vehicle.caughtByPolice = true;
    await vehicle.save();

    return res.status(200).json({
      success: true,
      message: "Vehicle marked as caught successfully.",
      vehicleId: vehicle._id,
    });
  } catch (error) {
    console.error("Mark Caught Error:", error);

    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};
