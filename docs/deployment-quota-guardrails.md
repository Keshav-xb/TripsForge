# Deployment quota guardrails

## Current deployment policy

The Vercel project is configured to disable Preview deployments. Production deployments from the configured production branch remain enabled.

This is intentional: Vercel's Ignored Build Step can cancel a deployment after the deployment has already been created, and Vercel documents that canceled builds can still count toward deployment and concurrency limits. Do not rely on an ignored-build command as a daily deployment-quota bypass.

## Release workflow

1. Work on a feature branch; do not push every small fix directly to the production branch.
2. Group related changes into one reviewable batch. Several commits on the same feature branch are fine.
3. Open or update one pull request when the batch is ready.
4. GitHub Actions CI must pass typecheck, tests, and the Vercel frontend build before merge.
5. Merge the validated batch into the production branch once. Vercel then creates the production deployment.
6. Avoid repeated production redeploys for small changes. If a production fix is urgent, batch the smallest complete and tested fix, then deploy once.

## Preview policy

Preview deployments are currently disabled to protect the deployment quota. GitHub Actions provides the automated validation path for pull requests.

If a preview is genuinely needed for visual or runtime review, enable previews temporarily in Vercel project settings and prefer Vercel's **Only build previews for pull requests** Ignored Build Step preset. Disable previews again after review.

The PR-only preset can reduce unnecessary preview build work, but an Ignored Build Step may still create a canceled deployment. It should not be treated as a guaranteed way to avoid deployment-count limits.

## Before merging

- [ ] Pull request contains a coherent batch, not a stream of tiny production releases.
- [ ] CI typecheck, tests, and production build pass.
- [ ] Review the changed files and confirm no secrets or unrelated changes are included.
- [ ] Merge once, then inspect the resulting production deployment.
- [ ] If Vercel reports a rate limit despite low visible usage, capture the exact error code and timestamp and contact Vercel support rather than repeatedly retrying.
