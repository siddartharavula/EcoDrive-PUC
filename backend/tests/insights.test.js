import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempDisposableSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { Writable } from "node:stream";
import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { alerts,todayIST } from "../compliance.js";
import { retrieve } from "../assistant.js";

const day = 86400000;
const today = todayIST();
const plus = n => new Date(+today+n*day);
const iso = n => plus(n).toISOString().slice(0,10);

test("IST midnight, inclusive expiry and renewal windows",()=>{
  assert.equal(todayIST(Date.parse("2026-12-26T18:30:00Z")).toISOString(),"2026-12-27T00:00:00.000Z");
  for(const [n,kind] of [[-1,"expired"],[0,"due0"],[1,"due1"],[4,"due7"],[14,"due14"],[30,"due30"],[31,undefined]]){
    assert.equal(alerts([{vehicle:{_id:1},expiryDate:plus(n)}],today)[0]?.kind,kind);
  }
});
test("registration retrieval isolates the requested vehicle",()=>{
  const vehicles = ["TS09AB1234","TS08CD1111"].map((registrationNumber,_id)=>({registrationNumber,_id}));
  assert.deepEqual(retrieve("TS 09 AB 1234",vehicles,[]).map(d=>d.title),["TS09AB1234"]);
});

test("isolated MongoDB workflow", {skip:!process.env.ECO_TEST_MONGOD},async t=>{
  const temp = mkdtempDisposableSync(path.join(tmpdir(),"ecodrive-mongo-"));
  const folder = temp.path;
  const port = 35000 + Math.floor(Math.random()*10000);
  const db = spawn(process.env.ECO_TEST_MONGOD,["--dbpath",folder,"--bind_ip","127.0.0.1","--port",String(port),"--logpath",path.join(folder,"mongo.log")],{stdio:"ignore",windowsHide:true});
  t.after(async()=>{
    await mongoose.disconnect();
    if(db.exitCode===null && db.pid) {
      const closed = new Promise(resolve=>db.once("close",resolve));
      db.kill();
      await closed;
    }
    if(path.dirname(folder) === path.resolve(tmpdir()) && path.basename(folder).startsWith("ecodrive-mongo-")) temp.remove();
  });
  await mongoose.connect("mongodb://127.0.0.1:"+port+"/eco_test",{serverSelectionTimeoutMS:10000,autoIndex:false});
  assert.equal((await mongoose.connection.db.admin().serverStatus()).pid,db.pid);
  Object.assign(process.env,{SERVE_FRONTEND:process.env.ECO_BROWSER_TEST ? "true":"false",JWT_SECRET:"synthetic-test-session",OLLAMA_MODEL:"off",GROQ_API_KEY:"",CLOUDINARY_API_KEY:"test",CLOUDINARY_API_SECRET:"test",CLOUDINARY_CLOUD_NAME:"test"});
  const {default:app}=await import("../app.js");
  const {default:cloud}=await import("../config/cloudinary.js");
  cloud.uploader.upload_stream=(_,done)=>new Writable({
    write(_,__,cb){cb();},final(cb){done(null,{secure_url:"https://example.invalid/test.pdf"});cb();}
  });
  const users = ["user","admin","police","puc_updater","user","puc_updater"].map((role,i)=>({_id:new mongoose.Types.ObjectId(),name:"Test "+i,role}));
  users[0].email = "owner@example.invalid";
  users[0].password = await bcrypt.hash("test-owner-password", 4);
  await mongoose.model("User").collection.insertMany(users);
  const token = i => jwt.sign({userId:users[i]._id},process.env.JWT_SECRET);
  const vehicles = [0,0,4].map((owner,i)=>({_id:new mongoose.Types.ObjectId(),owner:users[owner]._id,registrationNumber:"TS00AB000"+i,manufacturer:"Test",model:"Car",fuelType:"Petrol",vehicleType:"Four Wheeler"}));
  await mongoose.model("Vehicle").collection.insertMany(vehicles);
  const server = app.listen(0,"127.0.0.1");
  await new Promise(r=>server.once("listening",r));
  t.after(()=>server.close());
  async function call(i,route,body,status=200,method=body?"POST":"GET"){
    const form = body instanceof FormData;
    const res = await fetch("http://127.0.0.1:"+server.address().port+"/api/"+route,{
      method,headers:{...(i!==null && {Authorization:"Bearer "+token(i)}),...(!form && {"Content-Type":"application/json"})},
      body:form?body:JSON.stringify(body)
    });
    const data=await res.json();
    assert.equal(res.status,status,route+" "+JSON.stringify(data));
    return data;
  }
  const query=(i,route,...args)=>call(i,"insights/"+route,...args);
  await t.test("session requires a valid token and returns only navigation fields", async () => {
    await call(null,"auth/session",undefined,401);
    const expired = jwt.sign({userId:users[0]._id},process.env.JWT_SECRET,{expiresIn:-1});
    const response = await fetch("http://127.0.0.1:"+server.address().port+"/api/auth/session",{
      headers:{Authorization:"Bearer "+expired}
    });
    assert.equal(response.status,401);
    const {token:sessionToken} = await call(null,"auth/login",{
      emailOrPhoneOrLicence:users[0].email,password:"test-owner-password"
    });
    const current = await fetch("http://127.0.0.1:"+server.address().port+"/api/auth/session",{
      headers:{Authorization:"Bearer "+sessionToken}
    });
    const session = await current.json();
    assert.ok(session.expiresAt > Date.now());
    assert.deepEqual(session.user,{id:String(users[0]._id),name:"Test 0",email:users[0].email,role:"user"});
    await call(3,"vehicles",undefined,403);
    await call(0,"puc/overdue",undefined,403);
  });
  const registrationNumber=vehicles[0].registrationNumber;
  async function upload(number,start,end,reg=registrationNumber){
    const form=new FormData();
    for(const [k,v] of Object.entries({registrationNumber:reg,certificateNumber:number,centre:"Station 01",testDate:iso(start),expiryDate:iso(end),co:0.2,hc:50}))form.append(k,v);
    form.append("certificate",new Blob(["synthetic"],{type:"application/pdf"}),"test.pdf");
    await call(3,"puc",form,201);
  }
  await upload("LATEST",-6,7);
  await upload("OLD",-300,-20);
  await upload("OTHER",-200,-15,vehicles[2].registrationNumber);
  await query(null,"report",undefined,401);
  const report = await query(0,"report");
  assert.deepEqual([report.total,report.valid,report.expired,report.missing],[2,1,0,1]);
  assert.equal((await query(1,"report")).expired,1);
  assert.equal((await call(2,"puc/overdue")).count,1);
  assert.deepEqual((await call(0,"puc")).certificates.map(r=>r.certificateNumber),["LATEST","OLD"]);
  assert.equal((await query(0,"alerts")).filter(a=>a.kind==="expired").length,0);
  assert.equal((await query(0,"alerts"))[0].kind,"due7");
  assert.equal((await query(2,"verify",{registrationNumber,certificateNumber:"OLD"})).status,"Superseded");
  await query(2,"verify",{registrationNumber,certificateNumber:"OTHER"},404);
  await query(0,"audit",undefined,403);
  assert.equal((await query(5,"audit")).rows.length,0);
  const row=(await query(3,"audit?number=LATEST")).rows[0];
  const correction={co:0.3,hc:20,reason:"Transcription",updatedAt:row.updatedAt};
  const patch="audit/"+row._id;
  await query(5,patch,correction,404,"PATCH");
  await query(3,patch,correction,200,"PATCH");
  await query(3,patch,{...correction,hc:30},409,"PATCH");
  assert.equal((await query(1,"audit?number=LATEST")).rows[0].corrections[0].previousHC,50);
  const ai=await query(0,"ask",{question:"Compare my test history"});
  assert.match(ai.text,/20 ppm/);
  assert.match(ai.text,/HC -30 ppm/);
  assert.equal((await query(0,"ask",{question:"What is my name?"})).text,"Your profile \u2014 name: Test 0");
  assert.doesNotMatch(ai.text,/OTHER/);
  const count = await query(0,"ask",{question:"How many vehicles do I have?"});
  assert.equal(count.text,"You have 2 vehicles.");
  const follow = {question:"Just give me the number",context:count.context};
  assert.equal((await query(0,"ask",follow)).text,"2");
  assert.equal((await query(4,"ask",follow)).text,"1");
  assert.equal((await query(0,"ask",{question:"How many cars do I own?"})).text,"You have 2 cars.");
  await query(null,"ask",follow,401);
  await t.test("authenticated chat returns a Groq reply without sending user records", async () => {
    const localFetch = globalThis.fetch;
    const calls = [];
    process.env.GROQ_API_KEY = "synthetic-key";
    globalThis.fetch = (url,options) => {
      if (url.startsWith("http://127.0.0.1:")) return localFetch(url,options);
      calls.push({url,options});
      const content = JSON.stringify({lookup:"none",topic:"Reading a test",answer:"CO stands for carbon monoxide."});
      return Response.json({choices:[{finish_reason:"stop",message:{content}}]});
    };
    try {
      const reply = await query(0,"ask",{question:"What does CO mean?"});
      assert.equal(reply.mode,"Groq AI");
      assert.equal(reply.text,"CO stands for carbon monoxide.");
      assert.equal(calls.length,1);
      assert.equal(calls[0].url,"https://api.groq.com/openai/v1/chat/completions");
      assert.doesNotMatch(calls[0].options.body,/TS00AB|LATEST|OTHER|Station 01|synthetic-key/);
    } finally {
      globalThis.fetch = localFetch;
      process.env.GROQ_API_KEY = "";
    }
  });
  const centre={code:"ABC",name:"Example",address:"Test",latitude:17.3,longitude:78.4,source:"https://telangana.gov.in/",validThrough:iso(90)};
  await query(0,"centres",centre,403);
  const {id}=await query(1,"centres",centre,201);
  assert.equal((await query(null,"centres")).length,1);
  await query(1,"centres/"+id,undefined,200,"DELETE");
  assert.equal((await query(null,"centres")).length,0);
  if (process.env.ECO_BROWSER_TEST) await import(process.env.ECO_BROWSER_TEST).then(m=>m.check(server.address().port,token(0),{id:users[0]._id,name:users[0].name,role:users[0].role},token(3),{...users[3],id:users[3]._id}));
});
