import express from "express";
import mongoose from "mongoose";
import Vehicle from "../models/Vehicle.js";
import PUC from "../models/PUCCertificate.js";
import protect, { authorize } from "../middleware/authMiddleware.js";
import { alerts, newest, summary, todayIST } from "../compliance.js";
import { answer } from "../assistant.js";

const router = express.Router();
const staff = authorize("admin", "puc_updater");
const Centre = mongoose.model("Centre", new mongoose.Schema({
  name: String, code: {type: String, unique: true}, address: String,
  latitude: Number, longitude: Number, source: String, validThrough: Date,
  checkedBy: mongoose.Schema.Types.ObjectId, withdrawn: Date
}, {timestamps:true}));

router.use((req,res,next)=>{res.set("Cache-Control","no-store");next();});
const clean = v => typeof v === "string" ? v.trim() : "";
const invalid = res => res.status(400).json({message:"Check all fields and try again."});

router.get("/centres", async (_, res) => {
  res.json(await Centre.find({withdrawn:null,validThrough:{$gte:todayIST()}}).select("-checkedBy").sort({name:1}).lean());
});
router.use(protect);
router.post("/centres", authorize("admin"), async (req,res) => {
  const {name,code,address,source,latitude,longitude,validThrough} = req.body;
  const date = new Date(validThrough);
  if (![name,code,address,source].every(v => clean(v) && v.length <= 300)
    || !/^https:\/\/([\w-]+\.)*(gov\.in|tgtransport\.net)\//i.test(source)
    || !Number.isFinite(latitude) || !Number.isFinite(longitude)
    || latitude < 15 || latitude > 20 || longitude < 77 || longitude > 82
    || !(date >= todayIST())) return invalid(res);
  try {
    const centre = await Centre.create({name,code:clean(code).toUpperCase(),address,source,latitude,longitude,validThrough:date,checkedBy:req.user._id});
    res.status(201).json({id:centre.id});
  } catch(e) {
    if(e.code === 11000) return res.status(409).json({message:"This centre code is already registered."});
    throw e;
  }
});
router.delete("/centres/:id", authorize("admin"), async (req,res) => {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) return invalid(res);
  await Centre.updateOne({_id:req.params.id},{$set:{withdrawn:new Date()}});
  res.json({success:true});
});

router.get("/report", async (req,res) => {
  const personal = req.user.role === "user";
  const groups = await Vehicle.aggregate([
    {$match:personal ? {owner:req.user._id} : {}},
    {$lookup:{from:PUC.collection.name, localField:"_id", foreignField:"vehicle", as:"latest",
      pipeline:[{$sort:newest},{$limit:1},{$project:{expiryDate:1}}]}},
    {$group:{_id:{type:"$vehicleType",status:{$switch:{
      branches:[
        {case:{$eq:[{$size:"$latest"},0]},then:"missing"},
        {case:{$gte:[{$first:"$latest.expiryDate"},todayIST()]},then:"valid"}
      ],default:"expired"
    }}},count:{$sum:1}}},
    {$sort:{"_id.type":1}}
  ]);
  res.json({...summary(groups), personal});
});

router.get("/alerts", async (req,res) => {
  const records = await PUC.find({user:req.user._id})
    .select("vehicle expiryDate co hc certificateNumber updatedAt createdAt")
    .populate("vehicle","registrationNumber").sort(newest).lean();
  res.json(alerts(records));
});

router.post("/verify", async (req,res) => {
  const certificateNumber = clean(req.body.certificateNumber);
  const registrationNumber = clean(req.body.registrationNumber).toUpperCase();
  if (!certificateNumber || !registrationNumber) return invalid(res);
  const record = await PUC.findOne({certificateNumber})
    .populate({path:"vehicle",match:{registrationNumber},select:"_id"}).lean();
  if (!record?.vehicle) return res.status(404).json({message:"No matching EcoDrive record."});
  const latest = await PUC.findOne({vehicle:record.vehicle._id}).sort(newest).select("_id");
  const {centre,testDate,expiryDate,co,hc} = record;
  res.json({certificateNumber,registrationNumber,centre,testDate,expiryDate,co,hc,
    status: String(latest?._id) !== String(record._id) ? "Superseded" : expiryDate < todayIST() ? "Expired" : "Valid"});
});

const scope = user => user.role === "admin" ? {} : {uploadedBy:user._id};
router.get("/audit",staff, async (req,res) => {
  const filter = scope(req.user);
  if(clean(req.query.number)) filter.certificateNumber = clean(req.query.number);
  const page = Math.max(0, Math.min(100000, Number.parseInt(req.query.page,10) || 0));
  const rows = await PUC.find(filter).select("certificateNumber centre createdAt updatedAt uploadedBy co hc +corrections")
    .sort({updatedAt:-1,_id:-1}).skip(page*20).limit(21).lean();
  res.json({rows:rows.slice(0,20),more:rows.length>20});
});

router.patch("/audit/:id",staff, async (req,res) => {
  const {co,hc,reason,updatedAt} = req.body;
  if (!mongoose.isObjectIdOrHexString(req.params.id) || ![co,hc].every(v => Number.isFinite(v) && v>=0)
      || !clean(reason) || reason.length > 300 || !clean(updatedAt)) return invalid(res);
  const filter = {_id:req.params.id,...scope(req.user)};
  const before = await PUC.findOne(filter).lean();
  if (!before) return res.status(404).json({message:"Record unavailable."});
  if (before.co===co && before.hc===hc) return res.status(400).json({message:"No change to readings."});
  const correction = {actor:req.user._id,at:new Date(),reason:clean(reason),previousCO:before.co,previousHC:before.hc,co,hc};
  const result = before.updatedAt.toISOString() === updatedAt && await PUC.updateOne(
    {...filter,updatedAt:before.updatedAt,co:before.co,hc:before.hc},
    {$set:{co,hc},$push:{corrections:correction}});
  if (!result?.matchedCount) return res.status(409).json({message:"Record changed. Refresh before correcting."});
  res.json({success:true});
});

router.post("/ask", async (req,res) => {
  const question = clean(req.body.question);
  if (!question || question.length > 500) return invalid(res);
  const [vehicles,records] = await Promise.all([
    Vehicle.find({owner:req.user._id}).select("registrationNumber manufacturer model fuelType vehicleType").lean(),
    PUC.find({user:req.user._id}).select("vehicle certificateNumber testDate expiryDate co hc centre").sort(newest).lean()
  ]);
  res.json(await answer(question,vehicles,records,req.user,req.body.context));
});

export default router;
