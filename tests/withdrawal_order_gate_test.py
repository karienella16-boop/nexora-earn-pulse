"""Signed-in withdrawal gate regression using only disposable member records.
Run after lovable auth-session --json --create-test-user.
"""
import asyncio
import json
import os
import subprocess
import uuid
from pathlib import Path
from playwright.async_api import async_playwright
from lovable_playwright_defaults import signed_in_context


def sql(query, succeeds=True):
    result = subprocess.run(
        ["psql", os.environ["SUPABASE_DB_URL"], "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-c", query],
        capture_output=True, text=True,
    )
    assert (result.returncode == 0) == succeeds, result.stderr
    return (result.stdout if succeeds else result.stderr).strip()


async def main():
    session = json.loads(Path.home().joinpath(".cache/lovable-auth/session.json").read_text())
    # The caller supplies the disposable ID; never choose a real account from a list.
    user = str(uuid.UUID(os.environ["WITHDRAWAL_TEST_USER"]))
    purchase, order, role = (str(uuid.uuid4()) for _ in range(3))
    root = Path("/tmp/browser/withdrawal-order-gate")
    root.mkdir(parents=True, exist_ok=True)
    message = "Please place an order before you can access the withdrawal page."
    try:
        sql(f"insert into public.user_roles(id,user_id,role) values ('{role}','{user}','admin');")
        sql(f"insert into public.pin_purchases(id,user_id,package_name,amount,payment_method_id,receipt_path,reference) select '{purchase}','{user}','Test PIN',6200,id,'{user}/test-gate.png','TEST-{purchase}' from public.payment_methods limit 1;")
        sql(f"select public.review_pin_purchase('{purchase}','approved','','{user}');")
        sql(f"delete from public.user_roles where id='{role}';")
        pin = str(uuid.UUID(sql(f"select id from public.purchase_pins where purchase_id='{purchase}';")))
        balance = sql(f"select available_balance from public.wallets where user_id='{user}';")
        request = f"select public.request_pin_withdrawal('{user}','{pin}',20000,'Test Bank','Test Member','1234');"
        assert message in sql(request, False)
        assert sql(f"select available_balance from public.wallets where user_id='{user}';") == balance
        assert sql(f"select status from public.purchase_pins where id='{pin}';") == "active"
        async with async_playwright() as p:
            browser = await p.chromium.launch(headless=True)
            context = await signed_in_context(browser, viewport={"width": 393, "height": 596})
            page = await context.new_page()
            await page.goto("http://localhost:8080/dashboard", wait_until="domcontentloaded")
            await page.get_by_role("link", name="Withdraw", exact=True).first.click()
            await page.get_by_role("heading", name=message, exact=True).wait_for(timeout=30000)
            await page.screenshot(path=str(root / "locked.png"))
            sql(f"insert into public.payments(id,user_id,kind,amount,reward_amount,reference,status) values ('{order}','{user}','car_plan',15000,0,'TEST-{order}','pending');")
            for status in ["pending", "rejected"]:
                sql(f"update public.payments set status='{status}' where id='{order}';")
                assert message in sql(request, False)
            sql(f"update public.payments set status='approved',reviewed_at=now() where id='{order}';")
            await page.get_by_role("heading", name=message, exact=True).wait_for(state="hidden", timeout=20000)
            await page.locator('input').first.wait_for(timeout=20000)
            await page.screenshot(path=str(root / "unlocked.png"))
            # Exercise the real atomic withdrawal without leaving a debit or used PIN.
            saved = sql("begin; " + request + " rollback;")
            assert '"status": "pending"' in saved
            assert sql(f"select available_balance from public.wallets where user_id='{user}';") == balance
            assert sql(f"select status from public.purchase_pins where id='{pin}';") == "active"
            await browser.close()
        print("PASS: approved PIN alone locked; pending/rejected orders denied without debit; approved order automatically unlocked; atomic withdrawal succeeded and rolled back.")
    finally:
        sql(f"delete from public.user_roles where id='{role}'; delete from public.transactions where user_id='{user}' and metadata->>'pin_purchase_id'='{purchase}'; delete from public.purchase_pins where purchase_id='{purchase}'; delete from public.audit_logs where target='{purchase}'; delete from public.notifications where user_id='{user}'; delete from public.pin_purchases where id='{purchase}'; delete from public.payments where id='{order}';")


asyncio.run(main())