"""Real receipt and Overview review integration check with a disposable test admin.
Requires SUPABASE_DB_URL and a signed-in test account; removes only its fixtures.
"""
import asyncio, os, re, subprocess, uuid
from pathlib import Path
from PIL import Image
from playwright.async_api import async_playwright
from lovable_playwright_defaults import signed_in_context
ROOT=Path('/tmp/browser/pin-workflow'); ROOT.mkdir(parents=True,exist_ok=True)
def sql(q,ok=True):
 r=subprocess.run(['psql',os.environ['SUPABASE_DB_URL'],'-X','-q','-At','-v','ON_ERROR_STOP=1','-c',q],capture_output=True,text=True)
 assert (r.returncode==0)==ok,r.stderr
 return (r.stdout if ok else r.stderr).strip()
async def main():
 ids=[]
 try:
  async with async_playwright() as p:
   browser=await p.chromium.launch(headless=True)
   c=await signed_in_context(browser,viewport={'width':393,'height':852},permissions=['clipboard-read','clipboard-write'])
   c2=await signed_in_context(browser)
   page=await c.new_page(); admin=await c2.new_page(); other=await c2.new_page()
   Image.new('RGB',(500,300),'white').save(ROOT/'receipt.png')
   await admin.goto('http://localhost:8080/admin/dashboard',wait_until='domcontentloaded')
   card=admin.get_by_role('button').filter(has_text='Pending payments')
   await card.wait_for(timeout=60000)
   await admin.wait_for_function("() => /^\\d+$/.test([...document.querySelectorAll('button')].find(b=>b.textContent.includes('Pending payments'))?.querySelectorAll('p')[1]?.textContent || '')",timeout=60000)
   before=int(await card.locator('p').nth(1).inner_text())
   for decision in ['rejected','approved']:
    await page.goto('http://localhost:8080/buy-pin',wait_until='domcontentloaded')
    if decision=='approved': await page.get_by_role('button',name='Start new payment',exact=True).click()
    await page.locator('input[type=file]').set_input_files(str(ROOT/'receipt.png'))
    await page.get_by_role('button',name='I Have Paid',exact=True).click()
    await page.get_by_role('heading',name='Payment verification pending').wait_for(timeout=30000)
    await page.wait_for_url(re.compile(r'purchase=[a-f0-9-]+'))
    match=re.search(r'purchase=([a-f0-9-]+)',page.url); assert match
    purchase=str(uuid.UUID(match.group(1))); ids.append(purchase)
    owner=sql(f"select user_id from public.pin_purchases where id='{purchase}'")
    assert sql(f"select count(*) from public.purchase_pins where purchase_id='{purchase}'")=='0'
    await other.goto('http://localhost:8080/buy-pin',wait_until='domcontentloaded')
    await other.get_by_role('heading',name='Payment verification pending').wait_for()
    assert await other.locator('input[type=file]').count()==0
    assert 'currently under review' in sql(f"begin; insert into public.pin_purchases(id,user_id,package_name,amount,payment_method_id,receipt_path,reference) select '{uuid.uuid4()}',user_id,package_name,amount,payment_method_id,receipt_path,'TEST-DUPLICATE' from public.pin_purchases where id='{purchase}'; rollback;",False)
    count_js="n => [...document.querySelectorAll('button')].find(b=>b.textContent.includes('Pending payments'))?.querySelectorAll('p')[1]?.textContent === String(n)"
    await admin.wait_for_function(count_js,arg=before+1,timeout=20000)
    await card.click()
    dialog=admin.get_by_role('dialog',name='Pending Payments',exact=True)
    row=dialog.locator('article').filter(has_text=sql(f"select reference from public.pin_purchases where id='{purchase}'"))
    inline_receipt=row.get_by_role('img',name='Payment receipt uploaded by the member')
    await inline_receipt.wait_for()
    await inline_receipt.evaluate('img => img.decode()')
    await row.screenshot(path=str(ROOT/f'{decision}-payment-card.png'))
    if decision=='rejected': await row.get_by_role('textbox').fill('Please upload a clearer receipt')
    await row.get_by_role('button',name='View receipt').click()
    receipt=admin.get_by_role('dialog',name='PIN payment receipt',exact=True)
    img=receipt.get_by_role('img'); await img.wait_for(); await img.evaluate('img => img.decode()')
    await receipt.screenshot(path=str(ROOT/f'{decision}-receipt.png'))
    await receipt.get_by_role('button',name='Close',exact=True).click()
    await row.get_by_role('button',name='Reject' if decision=='rejected' else 'Approve',exact=True).click()
    confirm=admin.get_by_role('dialog',name='Reject PIN payment' if decision=='rejected' else 'Confirm payment & issue PIN',exact=True)
    await confirm.get_by_role('checkbox').check()
    if decision=='rejected': assert await confirm.get_by_role('textbox',name='PIN rejection reason').input_value()=='Please upload a clearer receipt'
    replay=None
    if decision=='approved':
     replay=await c2.new_page()
     await replay.goto('http://localhost:8080/admin/pins?purchase='+purchase,wait_until='domcontentloaded')
     await replay.get_by_role('button',name='Approve',exact=True).click()
     await replay.get_by_role('dialog',name='Confirm payment & issue PIN',exact=True).get_by_role('checkbox').check()
    await confirm.get_by_role('button',name='Confirm',exact=True).click()
    await confirm.wait_for(state='hidden',timeout=20000)
    if replay:
     repeat=replay.get_by_role('dialog',name='Confirm payment & issue PIN',exact=True)
     await repeat.get_by_role('button',name='Confirm',exact=True).click()
     await repeat.wait_for(state='hidden',timeout=20000)
     await replay.close()
    await dialog.get_by_role('button',name='Close',exact=True).click()
    if decision=='rejected':
     await page.get_by_role('heading',name='Payment rejected').wait_for(timeout=20000)
     assert sql(f"select count(*) from public.purchase_pins where purchase_id='{purchase}'")=='0'
    else:
     await page.get_by_role('heading',name='Payment Successful!',exact=True).wait_for(timeout=20000)
     code=await page.locator('.pin-success-value').inner_text(); assert re.fullmatch(r'NX-[0-9]{4}-[0-9]{4}',code)
     await page.get_by_role('button',name='Copy PIN',exact=True).click()
     assert await page.evaluate('navigator.clipboard.readText()')==code
     assert sql(f"select count(*) from public.purchase_pins where purchase_id='{purchase}'")=='1'
     assert 'already been issued' in sql(f"begin; insert into public.pin_purchases(id,user_id,package_name,amount,payment_method_id,receipt_path,reference) select '{uuid.uuid4()}',user_id,package_name,amount,payment_method_id,receipt_path,'TEST-DUPLICATE' from public.pin_purchases where id='{purchase}'; rollback;",False)
     await other.goto('http://localhost:8080/buy-pin',wait_until='domcontentloaded')
     await other.get_by_role('heading',name='Payment Successful!',exact=True).wait_for(timeout=20000)
     assert await other.locator('.pin-success-value').inner_text()==code
     assert await other.locator('input[type=file]').count()==0
     await page.screenshot(path=str(ROOT/'approved.png'))
     await admin.wait_for_function(count_js,arg=before,timeout=20000)
   print('PASS: Overview count/receipt/review, pending cross-browser reuse, rejected retry, approved NX PIN, copy, repeated approval and account purchase lock.')
   await browser.close()
 finally:
  if ids:
   values=','.join(repr(i) for i in ids)
   (ROOT / "cleanup.sql").write_text(f"delete from public.purchase_pins where purchase_id in ({values}); delete from public.audit_logs where target in ({values}); delete from public.email_notifications where related_id in ({values}); delete from public.pin_purchases where id in ({values});")
asyncio.run(main())
