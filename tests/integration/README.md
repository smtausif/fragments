# Local integration tests

Run from the repository root with Docker Desktop running, AWS CLI installed,
`npm ci` completed, and Hurl available through the existing npm dependency.
These commands use local emulators and synthetic credentials; no AWS account is needed.

```sh
export AWS_S3_BUCKET_NAME=fragments
export AWS_DYNAMODB_TABLE_NAME=fragments
export AWS_S3_ENDPOINT_URL=http://localhost:4566
export AWS_DYNAMODB_ENDPOINT_URL=http://localhost:8000

docker compose config --quiet
docker compose up -d dynamodb-local ministack
sh scripts/local-aws-setup.sh
docker compose up -d --build fragments
curl --fail --retry 20 --retry-connrefused --retry-delay 1 http://localhost:8080/
npm run test:integration
```

The setup script waits for both emulators, creates the configured bucket and
DynamoDB table if absent, and waits for the table. The default table is `fragments`,
with string partition key `ownerId` and string sort key `id`. Start the API after
setup completes. Its internal endpoints use Compose service names rather than localhost.
DynamoDB runs in memory; rerun setup after recreating that container.

The Docker build installs sharp's optional native packages and verifies that sharp
loads in the runtime image. This command repeats the native-library check:

```sh
docker compose exec -T fragments node -e "require('sharp'); console.log('sharp loads')"
```

Coverage added for Assignment 3:

- `lab-10-dynamodb.hurl`: JSON/Markdown creation, complete metadata, ID/expanded
  listings, deletion with 204, missing data/metadata, and the surviving fragment.
- `put-fragments.hurl`: complete replacement, UTF-8 byte size, preserved identity,
  changed update timestamp, mismatched type (400), and unsupported type (415).
- `text-conversions.hurl`: all required text/JSON/YAML conversion pairs using Accept.
- `image-conversions.hurl`: all 25 image conversion pairs using Accept, byte signatures,
  exact original bytes, and metadata preservation. Fixtures are valid 2x2 images.
- `accept-negotiation.hurl`: quality, specificity, order, wildcards, charset matching,
  zero-quality exclusions, 406 responses, and extension interaction.
- `auth-owner-isolation.hurl`: missing/invalid authentication on every operation,
  cross-user reads/updates/deletes/listings, and missing resources.

Tests capture their own IDs and use membership assertions, so existing fragments
and parallel Hurl files do not affect the results. New tests delete their fragments
after successful completion. The existing Lab 9 test also expects DELETE 204.
