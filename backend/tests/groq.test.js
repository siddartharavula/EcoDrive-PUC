import test from "node:test";
import assert from "node:assert/strict";
import { answer } from "../assistant.js";
import { model } from "../groq.js";

const vehicles = [
  {_id: 1,registrationNumber:"TS00AA1234",manufacturer:"Example",model:"Private model",fuelType:"Petrol"},
  {_id: 2,registrationNumber:"TS00AB5678",manufacturer:"Example",model:"Another model",fuelType:"Petrol"},
];
const records = [{vehicle:1,certificateNumber:"SECRET.123",centre:"Private station",testDate:new Date(),expiryDate:new Date(),co:15,hc:36}];
const profile = {name:"Test Person",email:"example@example.org",phone:"9999999999"};
const ask = (question,context) => answer(question,vehicles,records,profile,context);
function mockAnswer(reply) {
  const message = {content:JSON.stringify({lookup:"none",topic:"Renewal",answer:"Book a new test.",...reply})};
  return Response.json({choices:[{message,finish_reason:"stop"}]});
}

test("Groq assistant with mocked HTTP", async t => {
  const before = process.env.GROQ_API_KEY;
  process.env.GROQ_API_KEY = "test-key";
  t.after(() => {
    if (before === undefined) delete process.env.GROQ_API_KEY;
    else process.env.GROQ_API_KEY = before;
  });
  const request = t.mock.method(globalThis,"fetch",async () => mockAnswer());
  t.mock.method(console,"warn",()=>{});

  await t.test("counts, number-only replies and profile lookups use zero requests", async () => {
    const count = await ask("How many vehicles do I have?");
    assert.equal(count.text,"You have 2 vehicles.");
    assert.equal((await ask("Just the number",count.context)).text,"2");
    assert.match((await ask("What is my email?")).text,/example@example.org/);
    assert.equal(request.mock.callCount(),0);
  });

  await t.test("uses Groq's structured chat API, public guide and an allowlisted follow-up topic", async () => {
    const result = await ask("How do I renew my PUC?");
    assert.equal(result.mode,"Groq AI");
    assert.equal(result.text,"Book a new test.");
    assert.match(result.sources[0].url,/pib.gov.in/);
    assert.doesNotMatch(JSON.stringify(result),/test-key/);
    await ask("Can you explain that more simply?",result.context);
    const [url,options] = request.mock.calls.at(-1).arguments;
    assert.equal(url,"https://api.groq.com/openai/v1/chat/completions");
    assert.equal(options.headers.Authorization,"Bearer test-key");
    const payload = JSON.parse(options.body);
    assert.equal(payload.model,model);
    assert.equal(payload.response_format.json_schema.strict,true);
    assert.equal(JSON.parse(payload.messages[1].content).previousTopic,"Renewal");
    assert.doesNotMatch(options.body,/TS00|Private model|Private station|SECRET|Test Person|example@example.org|test-key/);
  });

  await t.test("masks common identifiers and ignores arbitrary client context",async () => {
    await ask("Explain TS 00 AA 1234 SECRET.123 example@example.org 9999999999 Test Person",{topic:"private data"});
    const [,options] = request.mock.calls.at(-1).arguments;
    assert.doesNotMatch(options.body,/TS 00|SECRET|example@example.org|9999999999|Test Person|private data/);
  });

  await t.test("an informal count request uses the database result, ignoring model-supplied numbers",async () => {
    request.mock.mockImplementationOnce(async () => mockAnswer({lookup:"count",answer:"42"}));
    const result = await ask("hw mny vehicls r mine?");
    assert.equal(result.text,"You have 2 vehicles.");
    assert.equal((await ask("just give me the number",result.context)).text,"2");
  });

  await t.test("auth failures, truncated output, invalid JSON and timeouts return local facts",async () => {
    for (const response of [
      async () => new Response("secret provider error",{status:401}),
      async () => Response.json({choices:[{finish_reason:"length",message:{content:"truncated"}}]}),
      async () => Response.json({choices:[{finish_reason:"stop",message:{content:"bad json"}}]}),
      async () => {throw new Error("timeout");},
    ]) {
      request.mock.mockImplementationOnce(response);
      const result = await ask("What do CO and HC mean?");
      assert.match(result.text,/carbon monoxide/);
      assert.match(result.mode,/Local/);
      assert.doesNotMatch(JSON.stringify(result),/secret provider error|test-key/);
    }
  });

  await t.test("a rate limit starts a cooldown instead of retrying",async () => {
    request.mock.mockImplementationOnce(async () => new Response(null,{status:429,headers:{"retry-after":"10"}}));
    const start = request.mock.callCount();
    assert.match((await ask("How do I renew?")).text,/Arrange a new test/);
    await ask("What does CO mean?");
    assert.equal(request.mock.callCount(),start+1);
  });
});
