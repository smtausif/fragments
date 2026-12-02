# Fragments

Fragments is a back-end API built using Node.js and Express.

## Requirements

- Node.js 22 or later
- npm

## Install Dependencies

After cloning the repository, install the required dependencies:

```bash
npm install
```

## Run Lint

To check the source code for linting errors:

```bash
npm run lint
```

## Start the Server

To start the server normally:

```bash
npm start
```

The server will run at:

```text
http://localhost:8080
```

## Development Mode

To start the server in development mode with file watching and debug logging:

```bash
npm run dev
```

## Debug Mode

To start the server with the Node.js debugger enabled:

```bash
npm run debug
```

The debugger listens on port `9229`.

You can also use the **Debug via npm run debug** configuration in VS Code to start the server and debug the application using breakpoints.

## API

### Health Check

```text
GET /
```

Example:

```bash
curl localhost:8080
```

For formatted JSON output:

```bash
curl -s localhost:8080 | jq
```

## Lab 9 Activity 7 preparation

Real AWS testing is pending valid AWS credentials. The following steps are for
later execution; they do not form part of the local Compose setup.

1. Confirm the lab bucket name and its AWS region, and verify that the lab
   identity has `s3:PutObject`, `s3:GetObject`, and `s3:DeleteObject` access to
   objects in that bucket. These permissions have not yet been verified.
2. Copy `.env.example` to the ignored `.env` file and replace its bucket and
   region. Use the lab's valid credentials through the shell or an AWS profile.
   Temporary credentials require the matching `AWS_SESSION_TOKEN`.
3. Remove dummy `test` credentials and unset `AWS_S3_ENDPOINT_URL`,
   `AWS_ENDPOINT_URL`, and `AWS_ENDPOINT_URL_S3` in the shell and environment
   files. Check any selected AWS profile for endpoint overrides too.
4. Keep Compose stopped. Its configuration explicitly selects MiniStack and
   dummy credentials. When authorized to test AWS, run the API with `npm start`
   and run `npm run test:integration` in another terminal. The existing Hurl
   tests use Basic Auth against the API at `http://localhost:8080`; the API's
   data operations will use the configured real S3 bucket.

For the Lab 9 S3 workflow, keep the API process running throughout the test:
fragment metadata is intentionally held in memory until the DynamoDB lab.
Do not run `scripts/local-aws-setup.sh` for Activity 7; it provisions local
emulators only. Never commit `.env` or credentials.
