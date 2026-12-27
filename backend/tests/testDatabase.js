import { spawn } from "node:child_process";
import { mkdtempDisposableSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
import mongoose from "mongoose";

export async function connectTestDatabase(t) {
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
}
