// Built UI smoke checks with fixture-only Auth, REST and link destinations.
import { createRequire } from "node:module";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import assert from "node:assert/strict";
const require=createRequire(import.meta.url);
let playwright;
try { playwright=require("playwright"); }
catch { playwright=require(path.join(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES,"playwright")); }
const base=process.env.WEBVAULT_TEST_URL??"http://127.0.0.1:3000";
const output=path.resolve(process.env.WEBVAULT_TEST_OUTPUT_DIR??"/tmp/webvault-tv-browser");
await mkdir(output,{recursive:true});
const launchOptions={headless:true,args:["--no-sandbox","--disable-dev-shm-usage"]};
if(process.env.WEBVAULT_TEST_CHROMIUM_MODULE) {
  const chromiumModule=require(process.env.WEBVAULT_TEST_CHROMIUM_MODULE);
  const chromium=chromiumModule.default??chromiumModule;
  launchOptions.executablePath=await chromium.executablePath();
  launchOptions.args=chromium.args;
}
let browserVersion="";
const user={id:"00000000-0000-4000-8000-000000000101",aud:"authenticated",role:"authenticated",email:"device-tester@example.invalid",app_metadata:{provider:"email"},user_metadata:{full_name:"Device Tester"}};
const session={access_token:"header."+Buffer.from(JSON.stringify({sub:user.id,session_id:"00000000-0000-4000-8000-000000000001",exp:Math.floor(Date.now()/1000)+3600})).toString("base64url")+".signature",token_type:"bearer",expires_in:3600,expires_at:Math.floor(Date.now()/1000)+3600,refresh_token:"test-only-refresh",user};
const ids=[1,2,3].map(n=>`00000000-0000-4000-8000-${String(n).padStart(12,"0")}`);
const devices=ids.map((id,i)=>({id,label:i===0?"Windows · Chrome":i===1?"Android · Chrome":"iPhone · Safari",current:i===0,approved_at:new Date().toISOString(),last_seen_at:new Date().toISOString()}));
const checks=[];
const pageErrors=[];

async function scenario(name,language,mobile,status,confirmation,fn, tv = true) {
  const browser=await playwright.chromium.launch(launchOptions);
  browserVersion=await browser.version();
  const context=await browser.newContext({userAgent:tv?"Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/537.36 Chrome/132.0.0.0 Safari/537.36":undefined,viewport:mobile?{width:390,height:844}:{width:1280,height:900},isMobile:mobile,hasTouch:mobile});
  const state={status,limit:3,devices:structuredClone(devices),confirmation};
  const calls=[];
  await context.addInitScript(({session,language})=>{
    if(!/^https?:$/.test(window.location.protocol))return;
    localStorage.setItem("sb-imnekcjyzjzgskkplyri-auth-token",JSON.stringify(session));
    localStorage.setItem("webvault-language",language);
    localStorage.setItem("webvault-installation-secret-v1","a".repeat(64));
  },{session,language});
  const page=await context.newPage();
  page.on("pageerror",e=>pageErrors.push({scenario:name,error:e.message}));
  await page.routeWebSocket(/supabase\.co/,ws=>ws.close());
  await page.route("**/*",async route=>{
    const req=route.request();const url=new URL(req.url());
    if(url.hostname==="127.0.0.1"||url.hostname==="localhost") return route.continue();
    if(!url.hostname.endsWith("supabase.co")) return route.fulfill({status:200,contentType:"image/png",body:Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aMp8AAAAASUVORK5CYII=","base64")});
    const body=req.postDataJSON();
    calls.push({pathname:url.pathname,body,device:req.headers()["x-webvault-device"]});
    let data=null;
    if(url.pathname.endsWith("/user")) data=user;
    else if(url.pathname.endsWith("/logout")) return route.fulfill({status:204});
    else if(url.pathname.endsWith("/otp")) data={user:null,session:null};
    else if(url.pathname.endsWith("/rpc/webvault_device_access")) {
      assert.equal(body.p_device_secret,"a".repeat(64));
      if(body.p_takeover) state.status="active";
      data=state;
    } else if(url.pathname.endsWith("/rpc/request_webvault_device_confirmation")) data={challenge:ids[2]};
    else if(url.pathname.endsWith("/rpc/confirm_webvault_device")) {
      if(!body.p_replace_device) data={status:"device_limit",devices:state.devices,limit:3};
      else { state.confirmation=undefined;data={status:"confirmed"}; }
    } else if(url.pathname.endsWith("/rpc/revoke_webvault_device")) {
      if(state.devices.some(d=>d.id===body.p_device_id&&d.current))state.status="verification_required";
      state.devices=state.devices.filter(d=>d.id!==body.p_device_id);data=null;
    } else if(url.pathname.endsWith("/profiles")) data={display_name:"Device Tester",is_pro:true,stripe_customer_id:null,stripe_subscription_id:null,stripe_subscription_status:"manual_founder"};
    else if(url.pathname.endsWith("/sites")) data=[{id:ids[0],user_id:user.id,name:"Private test bookmark",url:"https://example.invalid",domain:"example.invalid",category_id:ids[1],description:"Test-only content",is_favorite:false,position:1,open_in_new_tab:true,favicon_url:"https://www.google.com/favicon.ico"}];
    else if(url.pathname.endsWith("/categories")) data=[{id:ids[1],name:"Test category",icon:"⭐",tone:"blue",position:1,is_system:true}];
    else if(url.pathname.includes("/rpc/")) data=null;
    else data=[];
    if(Array.isArray(data)&&req.headers().accept?.includes("vnd.pgrst.object")) data=data[0]??null;
    await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(data)});
  });
  await page.goto(base,{waitUntil:"networkidle"});
  try { await fn(page,state,calls); }
  catch(error) {
    await page.screenshot({path:path.join(output,name+"-failed.png"),fullPage:true});
    console.error(await page.locator("body").innerText());
    await browser.close();
    throw error;
  }
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,"Horizontal overflow");
  assert.equal(await page.locator("[data-nextjs-dialog],.vite-error-overlay").count(),0);

  checks.push({name,language,userAgent:tv?"Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/537.36 Chrome/132.0.0.0 Safari/537.36":undefined,viewport:mobile?"mobile":"desktop",rpcCalls:calls.filter(c=>c.pathname.includes("/rpc/")).length});
  await browser.close();
}

await scenario("lg-webos-dashboard", "en", false, "active", null, async (page) => {
  const marker = page.locator("html[data-webvault-tv=true]");
  await marker.waitFor({state:"attached"});
  const card = page.getByRole("link",{name:/Private test bookmark/}).first();
  await card.waitFor();
  const search = page.getByRole("textbox",{name:"Search sites"});
  await search.focus();
  await page.keyboard.press("Control+A");
  await page.keyboard.type("private");
  assert.equal(await search.inputValue(),"private");
  await page.keyboard.press("ArrowLeft");
  assert.equal(await search.evaluate(el=>el.selectionStart),6);
  await search.fill("");
  await page.getByRole("button",{name:"Add site",exact:true}).focus();
  await page.keyboard.press("Enter");
  await page.getByRole("dialog").waitFor();
  await page.evaluate(() => document.activeElement.dispatchEvent(new KeyboardEvent("keydown",{key:"Unidentified",keyCode:461,bubbles:true,cancelable:true})));
  await page.getByRole("dialog").waitFor({state:"hidden"});
  await card.focus();
  const star = card.getByRole("button",{name:/favourite|favorite/i});
  await star.focus();
  assert.ok(await star.evaluate(el => getComputedStyle(el).outlineWidth === "3px"));
  await page.keyboard.press("Enter");
  assert.equal(new URL(page.url()).hostname,"127.0.0.1");
  await page.getByRole("button",{name:"Categories",exact:true}).focus();
  await page.keyboard.press("ArrowRight");
  assert.equal(await page.evaluate(()=>document.activeElement.textContent.trim()),"Add site");
  // Link activation stays in the same tab.
  await card.focus();
  await page.keyboard.press("Enter");
  await page.waitForURL("https://example.invalid/");
  assert.equal(page.context().pages().length,1);
  await page.goBack();
  await page.getByRole("link",{name:/Private test bookmark/}).first().waitFor();
  assert.equal(await marker.count(),1);
});
await scenario("desktop-unchanged","en",false,"active",null,async page=>{
  await page.getByRole("link",{name:/Private test bookmark/}).first().waitFor();
  assert.equal(await page.locator("html[data-webvault-tv]").count(),0);
},false);
assert.deepEqual(pageErrors,[]);
console.log(JSON.stringify({browserVersion,checks},null,2));
