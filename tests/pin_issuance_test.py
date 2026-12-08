"""Integration check against a disposable test-admin session from lovable auth-session.
Set PIN_TEST_OTHER_USER_ID to another disposable test member. Uses only its own fixtures.
Run: python3 tests/pin_issuance_test.py (requires SUPABASE_DB_URL and Playwright).
"""
import asyncio
import json
import os
from pathlib import Path
import re
import subprocess
import uuid
from playwright.async_api import async_playwright
from lovable_playwright_defaults import signed_in_context
from PIL import Image

ROOT = Path('/tmp/browser/pin-issuance-tests')
ROOT.mkdir(parents=True, exist_ok=True)


def sql(query, succeeds=True):
    result = subprocess.run(['psql', os.environ['SUPABASE_DB_URL'], '-X', '-q', '-At', '-v', 'ON_ERROR_STOP=1', '-c', query], capture_output=True, text=True)
    assert (result.returncode == 0) == succeeds, result.stderr
    return result.stdout if succeeds else result.stderr


async def main():
    other_user = str(uuid.UUID(os.environ['PIN_TEST_OTHER_USER_ID']))
    ids = []
    try:
        async with async_playwright() as playwright:
            browser = await playwright.chromium.launch(headless=True)
            context = await signed_in_context(browser, viewport={'width': 393, 'height': 852}, permissions=['clipboard-read', 'clipboard-write'])
            page = await context.new_page()
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            Image.new('RGB', (500, 300), 'white').save(ROOT / 'receipt.png')
            codes = []
            for decision in ['approved', 'approved', 'rejected']:
                await page.goto('http://localhost:8080/buy-pin', wait_until='networkidle')
                await page.locator('input[type=file]').set_input_files(str(ROOT / 'receipt.png'))
                await page.get_by_role('button', name='I Have Paid', exact=True).click()
                await page.get_by_role('heading', name='Payment verification pending').wait_for(timeout=30000)
                match = re.search(r'purchase=([a-f0-9-]+)', page.url)
                assert match
                purchase = str(uuid.UUID(match.group(1)))
                ids.append(purchase)
                assert sql(f"SELECT status FROM public.pin_purchases WHERE id='{purchase}'").strip() == 'pending'
                assert sql(f"SELECT count(*) FROM public.purchase_pins WHERE purchase_id='{purchase}'").strip() == '0'
                assert await page.locator('.pin-success-value').count() == 0
                admin_pages = [await context.new_page() for _ in range(2 if decision == 'approved' else 1)]
                for admin in admin_pages:
                    await admin.goto('http://localhost:8080/admin/pins?purchase=' + purchase, wait_until='networkidle')
                    assert await admin.get_by_role('button', name='Create PIN', exact=True).count() == 0
                    await admin.get_by_role('button', name='Approve' if decision == 'approved' else 'Reject', exact=True).click()
                    await admin.get_by_role('dialog').get_by_role('checkbox').check()
                    if decision == 'rejected':
                        await admin.get_by_role('textbox', name='PIN rejection reason').fill('Test rejection')
                # Two real generated server-function calls exercise accidental repeated approval.
                for admin in admin_pages:
                    await admin.get_by_role('dialog').get_by_role('button', name='Confirm', exact=True).click()
                    await admin.get_by_role('dialog', name='Confirm payment & issue PIN' if decision == 'approved' else 'Reject PIN payment').wait_for(state='hidden', timeout=20000)
                if decision == 'approved':
                    await page.get_by_role('heading', name='Payment Successful!', exact=True).wait_for(timeout=20000)
                    code = await page.locator('.pin-success-value').inner_text()
                    assert re.fullmatch(r'NX-[0-9]{4}-[0-9]{4}', code)
                    codes.append(code)
                    await page.get_by_role('button', name='Copy PIN', exact=True).click()
                    assert await page.evaluate('navigator.clipboard.readText()') == code
                    await page.reload(wait_until='networkidle')
                    assert await page.locator('.pin-success-value').inner_text() == code
                    assert sql(f"SELECT count(*) FROM public.purchase_pins WHERE purchase_id='{purchase}'").strip() == '1'
                    assert sql(f"SELECT count(*) FROM public.audit_logs WHERE target='{purchase}' AND action='pin_purchase_approved'").strip() == '1'
                    await page.get_by_role('button', name='Back', exact=True).click()
                    assert await page.get_by_role('heading', name='PIN history', exact=True).count() == 1
                    assert code in await page.inner_text('body')
                else:
                    await page.get_by_role('heading', name='Payment rejected', exact=True).wait_for(timeout=20000)
                    assert await page.locator('.pin-success-value').count() == 0
                    assert sql(f"SELECT count(*) FROM public.purchase_pins WHERE purchase_id='{purchase}'").strip() == '0'
                for admin in admin_pages:
                    await admin.close()
            assert len(set(codes)) == 2
            print('PASS: Pending until review; exact NX-0000-0000; approval/replay issues exactly one PIN; rejection issues none; Copy PIN, reload and history work')
            # Another member's fixture proves assignment is driven by the payment owner, not the admin.
            purchase = str(uuid.uuid4()); ids.append(purchase)
            sql(f"INSERT INTO public.pin_purchases(id,user_id,package_name,amount,payment_method_id,receipt_path,reference) SELECT '{purchase}','{other_user}',name,price,(SELECT id FROM public.payment_methods WHERE active LIMIT 1),'{other_user}/pin-test-{purchase}','TEST-{purchase}' FROM public.pin_packages WHERE id=1")
            await page.goto('http://localhost:8080/admin/pins?purchase=' + purchase, wait_until='networkidle')
            await page.get_by_role('button', name='Approve', exact=True).click()
            await page.get_by_role('dialog').get_by_role('checkbox').check()
            await page.get_by_role('dialog').get_by_role('button', name='Confirm', exact=True).click()
            await page.get_by_role('dialog', name='Confirm payment & issue PIN').wait_for(state='hidden', timeout=20000)
            saved = sql(f"SELECT code,user_id,status FROM public.purchase_pins WHERE purchase_id='{purchase}'").strip().split('|')
            assert len(saved) == 3 and saved[1] == other_user and saved[2] == 'active'
            assert re.fullmatch(r'NX-[0-9]{4}-[0-9]{4}', saved[0]) and saved[0] not in codes
            assert 'PIN issuance requires its member approved payment' in sql("BEGIN; INSERT INTO public.purchase_pins(code) VALUES('NX-8427-6193'); ROLLBACK;", False)
            assert 'PIN must use NX-0000-0000 format' in sql(f"BEGIN; INSERT INTO public.purchase_pins(code,purchase_id,user_id,status) VALUES('NX-INVALID','{purchase}','{other_user}','active'); ROLLBACK;", False)
            update_error = sql(f"BEGIN; UPDATE public.purchase_pins SET code='NX-8427-6193' WHERE purchase_id='{purchase}'; ROLLBACK;", False)
            assert 'Issued PIN identity cannot be changed' in update_error or 'permission denied for table purchase_pins' in update_error
            # The insert satisfies member/payment validation; uniqueness still rejects reuse.
            assert 'duplicate key value violates unique constraint' in sql(f"BEGIN; INSERT INTO public.purchase_pins(code,purchase_id,user_id,status) VALUES('{codes[0]}','{purchase}','{other_user}','active'); ROLLBACK;", False)
            assert sql(f"SELECT count(*) FROM public.purchase_pins n JOIN public.pin_purchases p ON p.id=n.purchase_id WHERE p.id IN ({','.join(repr(i) for i in ids)}) AND (n.user_id<>p.user_id OR p.status<>'approved')").strip() == '0'
            print('PASS: different accounts receive different PINs; correct owner/payment/status; manual creation, malformed PINs, reassignment and code duplication blocked')
            assert not errors, errors
            await browser.close()
    finally:
        if ids:
            values = ','.join(repr(i) for i in ids)
            ROOT.joinpath('cleanup-purchases.json').write_text(json.dumps(ids))
            cleanup = f"DELETE FROM public.purchase_pins WHERE purchase_id IN ({values}); DELETE FROM public.audit_logs WHERE target IN ({values}); DELETE FROM public.email_notifications WHERE related_id IN ({values}); DELETE FROM public.pin_purchases WHERE id IN ({values});"
            result = subprocess.run(['psql', os.environ['SUPABASE_DB_URL'], '-X', '-q', '-v', 'ON_ERROR_STOP=1', '-c', cleanup], capture_output=True, text=True)
            if result.returncode:
                ROOT.joinpath('cleanup.sql').write_text(cleanup)
                print('Test fixture IDs saved for privileged cleanup; restricted connection cannot delete private PIN records.')


asyncio.run(main())
