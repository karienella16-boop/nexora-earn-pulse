"""Regression checks against the installed plan-image access policies.

Run with: python3 -m unittest discover -s tests -p 'plan_image_policy_test.py'
Requires the project's authenticated Lovable CLI environment.
"""
import json
import subprocess
import unittest


class PlanImagePolicyTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        result = subprocess.run(
            ["lovable", "supabase", "query", "select policyname, roles::text, qual from pg_policies where schemaname='storage' and tablename='objects' and cmd='SELECT' and qual like '%plan-images%'"],
            check=True, capture_output=True, text=True,
        )
        cls.policies = json.loads(result.stdout)

    def test_anonymous_roles_cannot_read_plan_images(self):
        self.assertGreater(len(self.policies), 0)
        for policy in self.policies:
            self.assertEqual(policy["roles"], "{authenticated}")

    def test_member_reads_require_active_account_and_available_linked_plan(self):
        policy = next(p for p in self.policies if p["policyname"] == "Active members read available plan images")
        rule = policy["qual"]
        self.assertIn("auth.uid() IS NOT NULL", rule)
        self.assertIn("is_account_active(auth.uid())", rule)
        self.assertIn("p.active", rule)
        self.assertIn("p.image_url = objects.name", rule)

    def test_admin_private_image_access_requires_server_checked_role(self):
        policy = next(p for p in self.policies if p["policyname"] == "Admins read plan images")
        self.assertIn("has_role(auth.uid(), 'admin'", policy["qual"])


if __name__ == "__main__":
    unittest.main()