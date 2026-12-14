# Assignment 3: ECS Fargate deployment preparation

The Assignment 3 ECS walkthrough was not found in the local workspace. This
configuration follows the supplied infrastructure and the application's actual
configuration variables. No AWS resources have been queried or changed during preparation.

## Configuration

`task-definition.json` defines a Linux/X86_64 Fargate task with 256 CPU units,
512 MiB of memory, `awsvpc` networking, and container/host port 8080. Both IAM roles
reference `arn:aws:iam::542784561588:role/LabRole`. Containers obtain temporary
credentials through the ECS task role and the AWS SDK default credential chain.
No access keys, session tokens, local AWS endpoints, or `HTPASSWD_FILE` are set.

Production uses `AWS_COGNITO_POOL_ID` and `AWS_COGNITO_CLIENT_ID`; the existing
application verifies Cognito **ID tokens**. Storage uses `AWS_S3_BUCKET_NAME` and
`AWS_DYNAMODB_TABLE_NAME`. `API_URL` points to the supplied ALB, so POST Location
headers use its absolute URL. `NODE_ENV=production` and `FRAGMENTS_LOG_LEVEL=info`
keep the existing Pino output as structured JSON. The `awslogs` driver sends it to
`/ecs/fragments` in us-east-2, with stream prefix `ecs`.

The service defaults to `fragments-service` in cluster `fragments`, with one task,
the supplied target group and ECS security group, and all three supplied public
subnets. `assignPublicIp=ENABLED` gives tasks outbound access to ECR, CloudWatch,
Cognito, S3 and DynamoDB through the VPC internet gateway; no NAT gateway is created.
Public subnet routes and security-group egress must permit this traffic. Inbound
TCP/8080 should remain restricted to the ALB security group.

## Prerequisites to verify in AWS

- The cluster and existing ALB/target group must be ready. The ECS service-linked
  role must exist, as handled by `scripts/setup-ecs-network.sh`.
- LabRole must trust `ecs-tasks.amazonaws.com`. As execution role it needs ECR image
  pull and CloudWatch stream/write permissions; as task role it needs object
  Get/Put/Delete on `smtausif-fragments` and DynamoDB GetItem/PutItem/Query/DeleteItem
  on `fragments`. This preparation does not modify its trust policy or permissions.
- The deployment identity needs ECR image/manifest access, ECS describe/list/register/
  create/update permissions, CloudWatch log-group describe/create permissions,
  target-group describe permission, and `iam:PassRole` for LabRole. AWS Academy may
  restrict these; actual permissions remain unverified. Errors stop deployment.
- Install AWS CLI v2, jq and Docker CLI. The deployment script uses client-side
  `docker manifest inspect`; it does not build images or require a Docker daemon.
- An image must already exist in ECR and support `linux/amd64`. A Mac ARM64-only
  image will be rejected before log-group, task-definition or service changes.

Authentication failures and JWKS errors now use fixed event messages without
exception objects, tokens or raw user claims. The shared logger removes sensitive
credential fields and request headers, URLs, query/route parameters and bodies;
response headers are also omitted. Authentication success logs only a hashed identity.
Focused regression tests cover both Cognito and actual Pino HTTP output.

## Version-tag CD and GitHub secrets

The existing `cd.yml` runs on `v**` tags. Its `checks` job calls `ci.yml` through
`workflow_call`, running the same ESLint, Dockerfile lint, unit coverage and Compose/
Hurl integration jobs used on main. The Docker Hub job remains restricted to main
pushes. Tests receive no AWS repository secrets and use local emulators.

The CD `aws` job has `needs: checks`. A failed check prevents the entire job,
including ECR publishing and ECS deployment. It publishes a Linux/AMD64 image with
the version tag and `latest`, using a single-platform manifest compatible with
the existing deployment script. It then calls `scripts/deploy-ecs.sh` with that exact
version tag. Production jobs are serialized. No separate initial-image bootstrap
is needed: ECR publishing happens before the script's image preflight and initial
service creation.

Configure these repository secrets in GitHub Settings → Secrets and variables → Actions:

- `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY`: the existing deployment identity.
- `AWS_SESSION_TOKEN`: required with temporary AWS Academy credentials; it may be
  absent for an identity that does not use session credentials. Refresh the whole
  credential set together before release if the Academy session has expired.
- `DOCKERHUB_USERNAME` and `DOCKERHUB_TOKEN`: existing secrets for main CI publishing;
  tag CD does not publish to Docker Hub.

No Cognito secret or separate ECS secret is needed. The non-secret infrastructure
IDs and LabRole ARNs are already in the task definition and deployment script.

### Exact manual release sequence (not executed during preparation)

1. Review and commit the backend changes yourself, including `ecs/`,
   `scripts/deploy-ecs.sh`, both workflows and the logging regression tests.
   Push that reviewed commit to main and let main CI pass. Refresh the repository
   AWS secrets if necessary. Do not include frontend edits in that commit.
2. From that committed main revision, choose an unused version tag. For example:

   ```sh
   git switch main
   git pull --ff-only
   git tag v0.8.0
   git push origin v0.8.0
   ```

3. Watch the `cd` workflow in GitHub Actions: all four checks must succeed, then
   ECR publishing and ECS deployment run. The first release creates
   `fragments-service`; later releases reconcile it. The script also waits for
   service stability and rejects a rollback to an older revision.
4. After CD succeeds, check the public health response:

   ```sh
   curl --fail http://fragments-alb-397996514.us-east-2.elb.amazonaws.com/
   ```

   Review `/ecs/fragments` logs and exercise protected routes using a Cognito ID
   token. Do not put tokens or credentials into source files or shell tracing.

## Initial ECR image, only when authorized to publish

Run from the repository root with valid temporary AWS CLI credentials. These are
manual publishing commands; the deployment script does not run them or create Git tags.
Building/publishing requires a running Docker engine and Docker Buildx.

```sh
aws ecr get-login-password --region us-east-2 |
  docker login --username AWS --password-stdin 542784561588.dkr.ecr.us-east-2.amazonaws.com

docker buildx build --platform linux/amd64 --provenance=false \
  --tag 542784561588.dkr.ecr.us-east-2.amazonaws.com/fragments:assignment3 \
  --push .
```

An existing compatible image published by the current ECR workflow can also be used.
Use this publishing alternative only when intentionally deploying outside tag CD.

## Proposed deployment sequence

1. Confirm the prerequisites and publish or select an existing Linux/AMD64 image
   in ECR. The tag-CD sequence above performs publishing after tests automatically.
2. Run the prepared deployment script using that ECR image tag:

   ```sh
   bash scripts/deploy-ecs.sh assignment3
   ```

   With no argument it selects `latest`. If the service already has a different
   name, select it explicitly rather than creating a second service:

   ```sh
   ECS_SERVICE_NAME=existing-service-name bash scripts/deploy-ecs.sh assignment3
   ```

3. The script verifies account/cluster/target group, resolves the image's digest,
   checks CPU/OS compatibility, creates or reuses the CloudWatch log group, and
   registers or reuses an identical task definition pinned to that digest.
4. It creates or updates the named Fargate service with a 60-second ALB health-check
   grace period and a deployment circuit breaker. An unchanged rerun reuses both
   task revision and service configuration. It waits for stability, then confirms
   the intended revision completed rather than accepting a rollback as success.
5. Check `http://fragments-alb-397996514.us-east-2.elb.amazonaws.com/` and the
   `/ecs/fragments` logs. Exercise protected routes using a Cognito ID token.
   The local Hurl suite uses Basic Auth and is intended for Compose, not this service.

Temporary Docker login files and rendered task JSON are removed on exit. Existing
resources are retained on errors. The script creates no networking or IAM roles
and does not publish images, commit, push source, or create Git tags.
